import {serve} from "https://deno.land/std@0.224.0/http/server.ts";
import {createClient} from "https://esm.sh/@supabase/supabase-js@2";

const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
const roles=["REPORTER","EDITOR"];
const supabaseUrl=Deno.env.get("SUPABASE_URL")!;
const anonKey=Deno.env.get("SUPABASE_ANON_KEY")!;
const serviceRoleKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

serve(async req=>{
  if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
  if(req.method!=="POST")return json({error:"Use POST"},405);
  if(!supabaseUrl||!anonKey||!serviceRoleKey)return json({error:"Account service is not configured"},503);

  const authorization=req.headers.get("authorization");
  if(!authorization?.startsWith("Bearer "))return json({error:"Sign in as Super Admin to manage accounts"},401);

  const token=authorization.slice(7);
  const authClient=createClient(supabaseUrl,anonKey,{auth:{persistSession:false},global:{headers:{Authorization:`Bearer ${token}`}}});
  const {data:{user},error:authError}=await authClient.auth.getUser(token);
  if(authError||!user)return json({error:"Your session is invalid or expired. Sign in again."},401);

  const {data:actor,error:profileError}=await authClient.from("profiles").select("role,active").eq("id",user.id).maybeSingle();
  if(profileError){
    console.error("Could not verify caller profile:",profileError.message);
    return json({error:"Could not verify your admin role. Check that the latest database migration is applied and sign in again."},503);
  }
  if(actor?.role!=="SUPER_ADMIN"||!actor.active)return json({error:"Only an active Super Admin can manage accounts"},403);
  const admin=createClient(supabaseUrl,serviceRoleKey,{auth:{persistSession:false,autoRefreshToken:false}});

  let body:Record<string,unknown>;
  try{body=await req.json()}catch{return json({error:"Request body must be valid JSON"},400)}

  if(body.action==="list"){
    const {data,error}=await authClient.from("profiles").select("id,email,display_name,role,active,created_at").order("created_at",{ascending:false});
    if(error){
      console.error("Could not load accounts:",error.message);
      return json({error:"Could not load accounts: "+error.message},500);
    }
    return json({accounts:data});
  }

  if(body.action==="create"){
    const email=typeof body.email==="string"?body.email.trim().toLowerCase():"";
    const password=typeof body.password==="string"?body.password:"";
    const name=typeof body.name==="string"?body.name.trim():"";
    const role=body.role;
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)return json({error:"Enter a valid email address"},400);
    if(password.length<8||password.length>128)return json({error:"Password must be 8–128 characters"},400);
    if(name.length>100)return json({error:"Name must be 100 characters or fewer"},400);
    if(typeof role!=="string"||!roles.includes(role))return json({error:"Choose Reporter or Editor"},400);

    const {data,error}=await admin.auth.admin.createUser({
      email,
      password,
      email_confirm:true,
      user_metadata:name?{name}:{}
    });
    if(error)return json({error:error.message},400);
    if(!data.user)return json({error:"The account was created without a user record"},500);

    const {data:profile,error:roleError}=await authClient.from("profiles").update({email,role,active:true}).eq("id",data.user.id).select("id").maybeSingle();
    if(roleError||!profile){
      console.error("Could not assign new account role:",roleError?.message||"The profile row was not found");
      const {error:cleanupError}=await admin.auth.admin.deleteUser(data.user.id);
      if(cleanupError)return json({error:"Role assignment failed and account cleanup also failed. A default Reporter account may remain; delete it from Supabase Auth immediately."},500);
      return json({error:"Account setup failed while assigning its role: "+(roleError?.message||"profile not found")+". No account was kept."},500);
    }
    return json({account:{id:data.user.id,email,display_name:name||email,role,active:true}},201);
  }

  if(body.action==="update"){
    const id=typeof body.id==="string"?body.id:"";
    const role=body.role;
    const active=body.active;
    if(!id)return json({error:"Account ID is required"},400);
    if(id===user.id)return json({error:"You cannot change your own role or deactivate your own account"},400);
    if(typeof role!=="string"||!roles.includes(role)||typeof active!=="boolean")return json({error:"Choose Reporter or Editor and an active status"},400);
    const {data:target,error:targetError}=await authClient.from("profiles").select("role").eq("id",id).maybeSingle();
    if(targetError)return json({error:"Could not verify the selected account"},500);
    if(!target)return json({error:"Account not found"},404);
    if(target.role==="SUPER_ADMIN")return json({error:"Super Admin accounts cannot be changed here"},403);
    const {error}=await authClient.from("profiles").update({role,active}).eq("id",id);
    if(error)return json({error:"Could not update the account"},500);
    return json({updated:true});
  }

  if(body.action==="delete"){
    const id=typeof body.id==="string"?body.id:"";
    if(!id)return json({error:"Account ID is required"},400);
    if(id===user.id)return json({error:"You cannot delete your own account"},400);
    const {data:target,error:targetError}=await authClient.from("profiles").select("role").eq("id",id).maybeSingle();
    if(targetError)return json({error:"Could not verify the selected account"},500);
    if(!target)return json({error:"Account not found"},404);
    if(target.role==="SUPER_ADMIN")return json({error:"Super Admin accounts cannot be deleted here"},403);
    const {error}=await admin.auth.admin.deleteUser(id);
    if(error)return json({error:"Could not delete the account: "+error.message},500);
    return json({deleted:true});
  }

  return json({error:"Unknown account action"},400);
});
