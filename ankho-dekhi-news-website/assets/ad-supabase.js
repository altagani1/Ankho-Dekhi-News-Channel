/* Supabase adapter. When AD_CONFIG is filled it replaces the localStorage repositories with Supabase tables,
   keeping the same synchronous API the UI uses (rows are cached in memory, writes sync to Supabase). */
(()=>{
const AD=window.AD,C=window.AD_CONFIG;if(!AD)return;AD.mode='local';
if(!C||!C.url||!C.anonKey){AD.ready=Promise.resolve();return}
const readPublicCache=kind=>{try{const value=localStorage.getItem('ad.public.'+kind);if(!value)return[];const data=JSON.parse(value);if(Array.isArray(data))return data.filter(AD.isLive);console.warn('Ignoring invalid public '+kind+' cache.')}catch(e){console.warn('Could not read public '+kind+' cache:',e)}return[]};
const readTeamCache=()=>{try{const value=localStorage.getItem('ad.public.team');if(!value)return[];const data=JSON.parse(value);if(Array.isArray(data))return data.filter(member=>member&&typeof member==='object');console.warn('Ignoring invalid public team cache.')}catch(e){console.warn('Could not read public team cache:',e)}return[]};
const T={team:'team_members',videos:'videos',series:'series',news:'news_articles'},cache={team:readTeamCache(),videos:readPublicCache('videos'),series:[],news:readPublicCache('news')},extra={slides:[],sections:[],settings:[]},publicCache={team:cache.team,news:cache.news,videos:cache.videos};let cats=[];
const readiness={};
for(const kind of ['news','videos']){let resolve;const promise=new Promise(r=>{resolve=r});readiness[kind]={promise,resolve};AD[kind+'Ready']=promise}
AD.publicCache=publicCache;
const fail=e=>{console.error(e);AD.onError&&AD.onError('Server error: '+(e.message||e))};
const lib=()=>new Promise((res,rej)=>{if(window.supabase)return res();const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js';s.onload=res;s.onerror=()=>rej(new Error('Could not load the Supabase library'));document.head.append(s)});
const load=async()=>{
  await Promise.all(Object.entries(T).map(async([k,table])=>{
    try{
      const {data,error}=await AD.sb.from(table).select('data');if(error)throw error;
      cache[k]=data.map(r=>r.data);
      if(k==='team'){
        publicCache.team=cache.team.filter(member=>member&&member.active);
        try{localStorage.setItem('ad.public.team',JSON.stringify(publicCache.team))}catch(e){console.warn('Could not cache public team data:',e)}
      }
      if(k==='news'||k==='videos'){
        publicCache[k]=cache[k].filter(AD.isLive);
        try{localStorage.setItem('ad.public.'+k,JSON.stringify(publicCache[k]))}catch(e){console.warn('Could not cache public '+k+' data:',e)}
      }
    }
    catch(e){fail(new Error('Could not load '+table+': '+(e.message||e)+' (did you run the SQL migrations?)'))}
    finally{if(readiness[k])readiness[k].resolve()}
  }));
  const c=await AD.sb.from('categories').select('name').order('name');if(!c.error&&c.data.length)cats=c.data.map(r=>r.name);
  const extras=[
    ['slides','homepage_slides',r=>({...r,newsId:r.news_id})],
    ['sections','homepage_sections',r=>({id:r.key,key:r.key,visible:r.visible,position:r.position})],
    ['settings','site_settings',r=>({id:r.key,key:r.key,value:r.value})]
  ];
  await Promise.all(extras.map(async([kind,table,decode])=>{
    const {data,error}=await AD.sb.from(table).select('*');
    if(error){fail(new Error('Could not load '+table+': '+error.message));return}
    extra[kind]=data.map(decode)
  }));
};
const entityRepo=(kind,table,key,toRow)=>({
  list:()=>extra[kind].slice(),
  get(id){return extra[kind].find(x=>x.id===id)},
  upsert(o){const i=extra[kind].findIndex(x=>x.id===o.id);i<0?extra[kind].push(o):extra[kind][i]=o;AD.sb.from(table).upsert(toRow(o)).then(({error})=>error&&fail(error));return true},
  async upsertPersisted(o){
    const {data,error}=await AD.sb.from(table).upsert(toRow(o)).select('*').single();
    if(error)throw error;
    const saved=kind==='settings'?{id:data.key,key:data.key,value:data.value}:o;
    const i=extra[kind].findIndex(x=>x.id===saved.id);
    if(i<0)extra[kind].push(saved);else extra[kind][i]=saved;
    return true;
  },
  remove(id){extra[kind]=extra[kind].filter(x=>x.id!==id);AD.sb.from(table).delete().eq(key,id).then(({error})=>error&&fail(error));return true},
  async removePersisted(id){
    const item=extra[kind].find(x=>x.id===id);
    if(!item)return{recordDeleted:false,imageDeleted:false};
    let imagePath='';
    if(kind==='slides'&&item.image){
      try{
        const url=new URL(item.image),project=new URL(C.url),prefix='/storage/v1/object/public/media/';
        if(url.origin===project.origin&&url.pathname.startsWith(prefix)){
          const path=decodeURIComponent(url.pathname.slice(prefix.length)),parts=path.split('/');
          if(parts[0]==='homepage'&&parts.every(part=>part&&part!=='.'&&part!=='..'))imagePath=path;
        }
      }catch(e){throw new Error('Could not validate the uploaded slide image URL.')}
    }
    const {error}=await AD.sb.from(table).delete().eq(key,id);
    if(error)throw error;
    extra[kind]=extra[kind].filter(x=>x.id!==id);
    if(imagePath){
      const {error:storageError}=await AD.sb.storage.from('media').remove([imagePath]);
      if(storageError)throw new Error('Slide record deleted, but its uploaded image could not be deleted from Supabase Storage: '+storageError.message);
    }
    return{recordDeleted:true,imageDeleted:!!imagePath};
  },
  saveAll(a){const old=new Map(extra[kind].map(x=>[x.id,JSON.stringify(x)])),ids=new Set(a.map(x=>x.id));const ch=a.filter(x=>old.get(x.id)!==JSON.stringify(x)).map(toRow),gone=[...old.keys()].filter(i=>!ids.has(i));extra[kind]=a;
    if(ch.length)AD.sb.from(table).upsert(ch).then(({error})=>error&&fail(error));
    if(gone.length)AD.sb.from(table).delete().in(key,gone).then(({error})=>error&&fail(error));return true}});
const repo=k=>({
  list:()=>cache[k].map(x=>k==='team'?{...x}:x),
  get(id){const item=cache[k].find(x=>x.id===id);return k==='team'&&item?{...item}:item},
  upsert(o){const i=cache[k].findIndex(x=>x.id===o.id);i<0?cache[k].push(o):cache[k][i]=o;AD.sb.from(T[k]).upsert({id:o.id,data:o}).then(({error})=>error&&fail(error));return true},
  remove(id){cache[k]=cache[k].filter(x=>x.id!==id);AD.sb.from(T[k]).delete().eq('id',id).then(({error})=>error&&fail(error));return true},
  async saveAllAsync(a){
    const old=new Map(cache[k].map(x=>[x.id,JSON.stringify(x)])),ids=new Set(a.map(x=>x.id));
    const ch=a.filter(x=>old.get(x.id)!==JSON.stringify(x)).map(x=>({id:x.id,data:x}));
    const gone=[...old.keys()].filter(id=>!ids.has(id));
    if(ch.length){const {error}=await AD.sb.from(T[k]).upsert(ch);if(error)throw error}
    if(gone.length){const {error}=await AD.sb.from(T[k]).delete().in('id',gone);if(error)throw error}
    cache[k]=a.map(x=>k==='team'?{...x}:x);
    return true;
  },
  async removeAsync(id){
    const {error}=await AD.sb.from(T[k]).delete().eq('id',id);
    if(error)throw error;
    cache[k]=cache[k].filter(x=>x.id!==id);
    return true;
  },
  saveAll(a){const old=new Map(cache[k].map(x=>[x.id,JSON.stringify(x)])),ids=new Set(a.map(x=>x.id));
    const ch=a.filter(x=>old.get(x.id)!==JSON.stringify(x)).map(x=>({id:x.id,data:x})),gone=[...old.keys()].filter(i=>!ids.has(i));    cache[k]=a.map(x=>k==='team'?{...x}:x);
    if(ch.length)AD.sb.from(T[k]).upsert(ch).then(({error})=>error&&fail(error));
    if(gone.length)AD.sb.from(T[k]).delete().in('id',gone).then(({error})=>error&&fail(error));return true}});
AD.ready=(async()=>{
  AD.mode='supabase';
  await lib();AD.sb=window.supabase.createClient(C.url,C.anonKey);
  Object.assign(AD,{mode:'supabase',team:repo('team'),videos:repo('videos'),series:repo('series'),news:repo('news'),
    homepage:{
      slides:entityRepo('slides','homepage_slides','id',o=>({id:o.id,title:o.title,link:o.link,image:o.image,news_id:o.newsId||null,position:o.position,enabled:o.enabled})),
      sections:entityRepo('sections','homepage_sections','key',o=>({key:o.key||o.id,visible:o.visible,position:o.position}))
    },
    settings:entityRepo('settings','site_settings','key',o=>({key:o.key||o.id,value:o.value})),
    cats:{list:()=>cats.length?cats:AD.cats.list(),add(n){if(!cats.includes(n))cats.push(n);AD.sb.from('categories').upsert({name:n}).then(({error})=>error&&fail(error));return true}},
    hasTeam:()=>cache.team.length>0,
    teamPublic(){return cache.team.length?cache.team.filter(m=>m.active).sort((x,y)=>(+!!y.is_owner)-(+!!x.is_owner)||((+x.position||0)-(+y.position||0))):null},
    reload:load,
    async fetchOEmbed(canonical){const id=AD.parseYouTube(canonical).id;
      const {data,error}=await AD.sb.functions.invoke('youtube-metadata',{body:{videoId:id}});
      if(error)throw Object.assign(new Error('network'),{code:'network'});if(data.code)throw Object.assign(new Error(data.error),{code:data.code});return data},
    async playlistItems(listId){const {data,error}=await AD.sb.functions.invoke('youtube-metadata',{body:{playlistId:listId}});
      if(error)throw new Error('Could not reach the server function.');if(data.error)throw new Error(data.error);return data.items}});
  try{await load()}catch(e){fail(e)}
})().catch(e=>{AD.mode='local';fail(e);Object.values(readiness).forEach(item=>item.resolve())});
})();
