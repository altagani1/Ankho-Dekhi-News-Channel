// Edge Function: YouTube metadata + playlist import. Secret YOUTUBE_API_KEY lives only here (supabase secrets set YOUTUBE_API_KEY=...).
// JWT verification is on by default: only signed-in users can call it. Disable public sign-ups in Auth settings.
import {serve} from "https://deno.land/std@0.224.0/http/server.ts";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type"};
const json=(b:unknown,s=200)=>new Response(JSON.stringify(b),{status:s,headers:{...cors,"Content-Type":"application/json"}});
const key=Deno.env.get("YOUTUBE_API_KEY");
serve(async req=>{
  if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
  const authorization=req.headers.get("authorization"),apiKey=req.headers.get("apikey"),supabaseUrl=Deno.env.get("SUPABASE_URL");
  if(!authorization?.startsWith("Bearer ")||!apiKey)return json({error:"Authentication required",code:"unauthorized"},401);
  if(!supabaseUrl)return json({error:"Authentication service is not configured",code:"auth_unavailable"},503);
  const session=await fetch(supabaseUrl+"/auth/v1/user",{headers:{authorization,apikey:apiKey}});
  if(session.status===401||session.status===403)return json({error:"Authentication required",code:"unauthorized"},401);
  if(!session.ok)return json({error:"Could not verify the session",code:"auth_unavailable"},503);
  const {videoId,playlistId}=await req.json().catch(()=>({}));
  if(videoId){
    if(!/^[\w-]{11}$/.test(videoId))return json({error:"Invalid video ID",code:"invalid"},400);
    const o=await fetch("https://www.youtube.com/oembed?format=json&url="+encodeURIComponent("https://www.youtube.com/watch?v="+videoId));
    if(o.status===401||o.status===403)return json({error:"private",code:"private"},200);
    if(o.status===404)return json({error:"missing",code:"missing"},200);
    if(!o.ok)return json({error:"YouTube error",code:"http"},200);
    const d=await o.json();const out:Record<string,unknown>={title:d.title,channelTitle:d.author_name,thumbnailUrl:d.thumbnail_url};
    if(key){const r=await fetch(`https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails&id=${videoId}&key=${key}`);
      if(r.ok){const j=await r.json(),it=j.items?.[0];if(it){out.description=it.snippet.description;out.duration=it.contentDetails.duration;out.publishedAt=it.snippet.publishedAt}}
      else if(r.status===403)out.quota="YouTube API quota or key problem; description not fetched."}
    return json(out);
  }
  if(playlistId){
    if(!/^[\w-]+$/.test(playlistId))return json({error:"Invalid playlist ID",code:"invalid"},400);
    if(!key)return json({error:"YOUTUBE_API_KEY is not set on the server",code:"nokey"},501);
    const items:unknown[]=[];let page="";
    for(let i=0;i<10;i++){
      const r=await fetch(`https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,status&maxResults=50&playlistId=${playlistId}&key=${key}`+(page?`&pageToken=${page}`:""));
      if(!r.ok)return json({error:r.status===404?"Playlist not found or private":"YouTube API error "+r.status,code:r.status===404?"missing":"http"},200);
      const j=await r.json();
      for(const it of j.items??[]){const s=it.snippet;if(!s?.resourceId?.videoId||s.title==="Private video"||s.title==="Deleted video")continue;
        items.push({videoId:s.resourceId.videoId,title:s.title,description:s.description,channelTitle:s.videoOwnerChannelTitle,position:s.position,thumbnailUrl:s.thumbnails?.high?.url??s.thumbnails?.default?.url})}
      if(!j.nextPageToken)break;page=j.nextPageToken;
    }
    return json({items});
  }
  return json({error:"Send videoId or playlistId",code:"invalid"},400);
});
