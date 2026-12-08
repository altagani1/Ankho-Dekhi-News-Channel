/* Ankho Dekhi shared data layer.
   LOCAL PROTOTYPE ADAPTER: persists to this browser's localStorage only.
   Replace the `repo()` factory with an HTTP adapter (see docs/api-and-schema.md) when the backend exists;
   UI code only talks to AD.team / AD.videos / AD.series / AD.cats. */
(()=>{
const NS='ad.';
const read=(k,d)=>{try{const v=localStorage.getItem(NS+k);return v?JSON.parse(v):d}catch(e){return d}};
const write=(k,v)=>{try{localStorage.setItem(NS+k,JSON.stringify(v));return true}catch(e){return false}};
const uid=p=>p+'_'+Math.random().toString(36).slice(2,10);
const slugify=s=>((s||'').toLowerCase().trim().replace(/[^\p{L}\p{M}\p{N}]+/gu,'-').replace(/^-+|-+$/g,''))||uid('s');
const VID=/^[\w-]{11}$/;

function parseYouTube(raw){
  let s=(raw||'').trim();
  if(!s)return{error:'Paste a YouTube URL.'};
  if(!/^https?:\/\//i.test(s))s='https://'+s;
  let u;try{u=new URL(s)}catch(e){return{error:'This is not a valid URL.'}}
  const host=u.hostname.replace(/^(www|m|music)\./,'');
  const list=u.searchParams.get('list')||'';
  let id='';
  if(host==='youtu.be'){id=u.pathname.slice(1).split('/')[0]}
  else if(host==='youtube.com'||host==='youtube-nocookie.com'){
    const p=u.pathname.split('/').filter(Boolean);
    if(p[0]==='watch')id=u.searchParams.get('v')||'';
    else if(['shorts','embed','live','v'].includes(p[0]))id=p[1]||'';
    else if(p[0]==='playlist'){
      if(!list)return{error:'Playlist ID is missing from this URL.'};
      return{type:'playlist',listId:list,canonical:'https://www.youtube.com/playlist?list='+list};
    }else if(p[0]&&(p[0][0]==='@'||['channel','c','user'].includes(p[0])))
      return{type:'channel',error:'Channel links need the YouTube Data API on a backend. Paste a single video or playlist URL.'};
  }else return{error:'This is not a YouTube URL.'};
  if(!VID.test(id))return{error:'No valid 11-character video ID found in this URL.'};
  return{type:'video',id,listId:list,isShort:u.pathname.startsWith('/shorts/'),
    canonical:'https://www.youtube.com/watch?v='+id,thumb:'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg'};
}

async function fetchOEmbed(canonical){
  const ctrl=new AbortController(),t=setTimeout(()=>ctrl.abort(),8000);
  try{
    const r=await fetch('https://www.youtube.com/oembed?format=json&url='+encodeURIComponent(canonical),{signal:ctrl.signal});
    if(r.status===401||r.status===403)throw Object.assign(new Error('private'),{code:'private'});
    if(r.status===404)throw Object.assign(new Error('missing'),{code:'missing'});
    if(!r.ok)throw Object.assign(new Error('http'),{code:'http'});
    const d=await r.json();
    return{title:d.title,channelTitle:d.author_name,thumbnailUrl:d.thumbnail_url};
  }catch(e){throw e.code?e:Object.assign(new Error('network'),{code:'network'})}
  finally{clearTimeout(t)}
}

const repo=(key,seed)=>({
  list:()=>read(key,seed?seed():[]),
  saveAll:a=>write(key,a),
  async saveAllAsync(a){if(!write(key,a))throw new Error('Could not save data in this browser.');return true},
  get(id){return this.list().find(x=>x.id===id)},
  upsert(o){const a=this.list(),i=a.findIndex(x=>x.id===o.id);i<0?a.push(o):a[i]=o;return write(key,a)},
  async upsertPersisted(o){if(!write(key,[...this.list().filter(x=>x.id!==o.id),o]))throw new Error('Could not save data in this browser.');return true},
  remove(id){return write(key,this.list().filter(x=>x.id!==id))},
  async removeAsync(id){if(!write(key,this.list().filter(x=>x.id!==id)))throw new Error('Could not save data in this browser.');return true}
});

const DEFAULT_CATS=['Breaking News','Political News','Ground Report','Exclusive Interview','Special Investigation','Bihar News','Seemanchal News','National News','International News','Entertainment','Ankho Dekhi Special'];
const team=repo('team',()=>[]),videos=repo('videos'),series=repo('series'),news=repo('news');
const homepage={slides:repo('homepage.slides'),sections:repo('homepage.sections')},settings=repo('settings');
const cats={list:()=>read('cats',DEFAULT_CATS),add(n){const a=this.list();if(!a.includes(n))a.push(n);return write('cats',a)}};
const byPos=(a,b)=>(a.position-b.position)||((a.episodeNumber||0)-(b.episodeNumber||0));
const episodes=(sid,onlyPublished)=>window.AD.videos.list().filter(v=>v.seriesId===sid&&(!onlyPublished||isLive(v))).sort(byPos);
const isLive=v=>v.status==='published'&&(!v.publishedAt||new Date(v.publishedAt)<=new Date());


const SKIP=new Set(['SCRIPT','STYLE','IFRAME','OBJECT','EMBED','FORM','INPUT','LINK','META','SVG','MATH']);
const OK={P:[],H2:[],H3:[],B:[],STRONG:[],I:[],EM:[],UL:[],OL:[],LI:[],BLOCKQUOTE:[],BR:[],A:['href'],IMG:['src','alt']};
function sanitize(html){
  const doc=new DOMParser().parseFromString('<body>'+(html||''),'text/html');
  const walk=n=>{for(const c of [...n.childNodes]){
    if(c.nodeType===3)continue;if(c.nodeType!==1){c.remove();continue}
    if(SKIP.has(c.tagName)){c.remove();continue}
    if(c.tagName==='DIV'){const p=doc.createElement('p');p.append(...c.childNodes);c.replaceWith(p);walk(p);continue}
    walk(c);const ok=OK[c.tagName];
    if(!ok){c.replaceWith(...c.childNodes);continue}
    for(const a of [...c.attributes])if(!ok.includes(a.name))c.removeAttribute(a.name);
    if(c.tagName==='A'){const hr=c.getAttribute('href')||'';if(!/^(https?:|mailto:)/i.test(hr))c.removeAttribute('href');else{c.setAttribute('rel','noopener nofollow');c.setAttribute('target','_blank')}}
    if(c.tagName==='IMG'&&!/^(https:|data:image\/(png|jpe?g|webp|gif);base64,)/i.test(c.getAttribute('src')||''))c.remove();
  }};
  walk(doc.body);return doc.body.innerHTML}
const NEWS_CATS=['बिहार','देश','दुनिया','राजनीति','बिज़नेस','खेल','मनोरंजन','सीमांचल'];
const liveNews=()=>window.AD.news.list().filter(isLive).sort((a,b)=>(b.publishedAt||'').localeCompare(a.publishedAt||''));

window.AD={sanitize,NEWS_CATS,news,liveNews,read,write,uid,slugify,parseYouTube,fetchOEmbed,team,videos,series,cats,episodes,isLive,homepage,settings,
  hasTeam:()=>localStorage.getItem(NS+'team')!==null,
  teamPublic(){ if(!this.hasTeam())return null;
    return team.list().filter(m=>m.active).sort((x,y)=>(+!!y.is_owner)-(+!!x.is_owner)||((+x.position||0)-(+y.position||0)))},
  publicSeries(){return window.AD.series.list().filter(s=>s.status==='published').map(s=>({...s,eps:episodes(s.id,true)})).filter(s=>s.eps.length).sort(byPos)}};
})();
