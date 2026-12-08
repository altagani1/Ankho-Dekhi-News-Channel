/* Ankho Dekhi admin: LOCAL PROTOTYPE. UI talks only to AD.* repositories (assets/ad-data.js). */
(()=>{
const AD=window.AD,$=s=>document.querySelector(s);
const h=(t,a={},...c)=>{const e=document.createElement(t);for(const[k,v]of Object.entries(a)){if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else if(k==='class')e.className=v;else if(v!==false&&v!=null)e.setAttribute(k,v===true?'':v)}e.append(...c.flat().filter(x=>x!=null&&x!==false));return e};
const ROLES={SUPER_ADMIN:'Super Admin / CEO',EDITOR:'Editor',REPORTER:'Reporter'},SA='SUPER_ADMIN',ED='EDITOR',RP='REPORTER';
const NAV=[['overview','Overview',[SA,ED,RP]],['news','News',[SA,ED,RP]],['videos','Videos',[SA,ED,RP]],['series','Video series',[SA,ED]],['playlist','Playlist import',[SA,ED]],['homepage','Homepage',[SA,ED]],['settings','Website settings',[SA,ED]],['team','Our team',[SA]],['accounts','Accounts',[SA]],['backend','Needs backend',[SA,ED]]];
let role=sessionStorage.getItem('ad.role');
const toast=(m,bad)=>{const t=$('#toast');t.textContent=m;t.className='toast show'+(bad?' bad':'');clearTimeout(toast.t);toast.t=setTimeout(()=>t.className='toast',3500)};
const saved=ok=>ok?toast(AD.mode==='supabase'?'Saved.':'Saved in this browser (local prototype).'):toast('Could not save: browser storage is full or blocked.',true);
const photoSrc=p=>!p?'':/^(data:|https?:|\/)/.test(p)?p:'../'+p;
const initials=n=>(n||'?').split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase();
const pill=s=>h('span',{class:'pill '+(s==='published'?'pub':s==='draft'?'draft':'off')},s);
const fileToDataURL=(file,max=480)=>new Promise((res,rej)=>{
  if(!/^image\/(jpeg|png|webp)$/.test(file.type))return rej(new Error('Use a JPG, PNG or WebP image.'));
  if(file.size>8e6)return rej(new Error('Image is larger than 8 MB.'));
  const img=new Image(),u=URL.createObjectURL(file);
  img.onload=()=>{const s=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(u);res(c.toDataURL('image/jpeg',.82))};
  img.onerror=()=>rej(new Error('Could not read this image.'));img.src=u});
const field=(label,input,hint)=>h('div',{},h('label',{},label,input.id?null:null),input,hint?h('div',{class:'hint'},hint):null);
const lab=(id,text,input,hint)=>h('div',{},h('label',{for:id},text),input,hint?h('div',{class:'hint'},hint):null);
function sortable(ul,cb){let drag;
  ul.addEventListener('dragstart',e=>{drag=e.target.closest('li');drag&&drag.classList.add('drag')});
  ul.addEventListener('dragend',()=>{if(!drag)return;drag.classList.remove('drag');drag=null;cb([...ul.children].map(li=>li.dataset.id))});
  ul.addEventListener('dragover',e=>{e.preventDefault();const o=e.target.closest('li');if(!drag||!o||o===drag)return;const r=o.getBoundingClientRect();ul.insertBefore(drag,e.clientY>r.top+r.height/2?o.nextSibling:o)})}
const move=(ids,id,d)=>{const i=ids.indexOf(id),j=i+d;if(j<0||j>=ids.length)return ids;const a=[...ids];[a[i],a[j]]=[a[j],a[i]];return a};
const nav=to=>{location.hash='#/'+to};

/* ---------- Overview ---------- */
function overview(){
  const vs=AD.videos.list(),ss=AD.series.list(),tm=AD.team.list(),ns=AD.news.list();
  const k=(n,l)=>h('div',{class:'kpi'},h('b',{},String(n)),h('span',{},l));
  const na=l=>h('div',{class:'kpi na'},h('b',{},'Not connected'),h('span',{},l));
  const recent=[...vs].sort((a,b)=>(b.createdAt||'').localeCompare(a.createdAt||'')).slice(0,5);
  return h('div',{},h('div',{class:'head'},h('div',{},h('h1',{},'Overview'),h('p',{},AD.mode==='supabase'?'Counts below are read from the connected Supabase project.':'Counts below are read from this browser\'s local prototype data.'))),
    h('div',{class:'grid'},k(ns.filter(AD.isLive).length,'Published news'),k(ns.filter(x=>x.status==='submitted').length,'Pending approval'),k(vs.length,'Videos'),k(vs.filter(AD.isLive).length,'Published videos'),k(vs.filter(v=>v.status==='draft').length,'Video drafts'),k(ss.length,'Video series'),k(tm.filter(m=>m.active).length,'Active team members (if team opened in admin)')),
    h('div',{class:'grid'},na('Reporters'),na('Website views')),
    h('div',{class:'card'},h('h2',{},'Recent videos'),recent.length?h('ul',{},recent.map(v=>h('li',{},h('a',{href:'#/videos/edit/'+v.id},v.title||v.youtubeVideoId),' ',pill(v.status)))):h('p',{class:'empty'},'No videos yet. ',h('a',{href:'#/videos/new'},'Add the first video'))));
}

/* ---------- Team ---------- */
async function seedTeam(){
  if(AD.hasTeam())return;
  const r=await fetch('../data/team.json');if(!r.ok)throw new Error('Could not load the initial team list.');
  const d=await r.json();if(!Array.isArray(d.team))throw new Error('The initial team list is invalid.');
  await AD.team.saveAllAsync(d.team.map((m,i)=>({id:AD.uid('tm'),name:m.name,role:m.role,bio:m.bio||'',photo:m.photo||'',position:i+1,is_owner:!!m.is_owner,active:true})));
}
const orderedTeam=()=>AD.team.list().sort((a,b)=>(+!!b.is_owner)-(+!!a.is_owner)||((+a.position||0)-(+b.position||0)));
const saveTeamOrder=async ids=>{
  const all=AD.team.list(),byId=new Map(all.map(m=>[m.id,m]));
  const owner=all.find(m=>m.is_owner);
  if(owner)owner.position=0;
  const seen=new Set(owner?[owner.id]:[]);
  let position=1;
  ids.forEach(id=>{
    const m=byId.get(id);
    if(!m||m.is_owner||seen.has(id))return;
    m.position=position++;
    seen.add(id);
  });
  all.forEach(m=>{
    if(!m.is_owner&&!seen.has(m.id))m.position=position++;
  });
  await AD.team.saveAllAsync(all);
  saved(true);
};
const setTeamPosition=async(id,desired)=>{
  const all=AD.team.list(),member=all.find(m=>m.id===id);
  if(!member||member.is_owner)return;
  const members=orderedTeam().filter(m=>!m.is_owner&&m.id!==id);
  const target=Math.max(1,Math.min(members.length+1,Math.round(+desired||1)));
  members.splice(target-1,0,member);
  await saveTeamOrder([...(all.filter(m=>m.is_owner).map(m=>m.id)),...members.map(m=>m.id)]);
};
async function team(){
  await AD.ready;await seedTeam();const root=h('div');let editing=null;
  const all=AD.team.list();
  const ordered=orderedTeam();
  const byId=new Map(all.map(m=>[m.id,m]));
  let position=1,needsNormalization=false;
  ordered.forEach(item=>{
    const m=byId.get(item.id);
    if(!m)return;
    const expected=m.is_owner?0:position++;
    if((+m.position||0)!==expected){m.position=expected;needsNormalization=true}
  });
  if(needsNormalization)await AD.team.saveAllAsync(all);
  const saveError=e=>toast('Could not save team changes: '+(e.message||e),true);
  const draw=()=>{
    const list=orderedTeam(),ids=list.map(m=>m.id);
    const ul=h('ul',{class:'sort'},list.map(m=>h('li',{draggable:!m.is_owner,'data-id':m.id},
      h('span',{class:'grip','aria-hidden':'true'},'⠿'),
      m.photo?h('img',{class:'avatar',src:photoSrc(m.photo),alt:''}):h('span',{class:'avatar','aria-hidden':'true'},initials(m.name)),
      h('div',{class:'grow'},h('b',{},m.name),h('div',{class:'hint'},m.role+(m.is_owner?' (owner, pinned first)':''))),
      pill(m.active?'published':'off'),
      h('input',{class:'num',type:'number',min:1,value:m.is_owner?1:(m.position||1),'aria-label':'Position of '+m.name,disabled:m.is_owner,onchange:async e=>{try{await setTeamPosition(m.id,e.target.value);draw()}catch(error){saveError(error);draw()}}}),
      h('button',{class:'btn sm','aria-label':'Move up',disabled:m.is_owner,onclick:async()=>{try{await saveTeamOrder(move(ids,m.id,-1));draw()}catch(e){saveError(e)}}},'↑'),
      h('button',{class:'btn sm','aria-label':'Move down',disabled:m.is_owner,onclick:async()=>{try{await saveTeamOrder(move(ids,m.id,1));draw()}catch(e){saveError(e)}}},'↓'),
      h('button',{class:'btn sm',onclick:()=>{editing=m;draw();scrollTo(0,0)}},'Edit'),
      h('button',{class:'btn sm',onclick:async()=>{try{const records=AD.team.list();const x=records.find(y=>y.id===m.id);x.active=!x.active;await AD.team.saveAllAsync(records);saved(true);draw()}catch(e){saveError(e)}}},m.active?'Deactivate':'Reactivate'),
      h('button',{class:'btn sm danger',onclick:async()=>{if(!confirm('Delete '+m.name+' permanently? This cannot be undone.'))return;try{await AD.team.removeAsync(m.id);saved(true);draw()}catch(e){saveError(e)}}},'Delete'))));
    sortable(ul,async newIds=>{try{await saveTeamOrder(newIds);draw()}catch(e){saveError(e);draw()}});
    root.replaceChildren(...[h('div',{class:'head'},h('div',{},h('h1',{},'Our team'),h('p',{},'Owner is pinned first; others follow position order. Drag rows, use arrows, or type a position.')),
      editing?null:h('button',{class:'btn red',onclick:()=>{editing={};draw()}},'Add member')),
      editing?teamForm(editing,()=>{editing=null;draw()}):null,
      list.length?ul:h('p',{class:'empty card'},'No team members yet. Use "Add member".'),
      h('p',{class:'hint'},'The public Home and Our Team pages read this list in this browser. Visitors on other devices will only see it once the backend API serves the same data.')].filter(Boolean));
  };
  draw();return root;
}
function teamForm(m,done){
  const isNew=!m.id;let photo=m.photo||'';
  const name=h('input',{id:'tn',value:m.name||'',maxlength:80,required:true}),role_=h('input',{id:'tr',value:m.role||'',maxlength:120,required:true}),bio=h('textarea',{id:'tb',maxlength:800},m.bio||'');
  const act=h('input',{id:'ta',type:'checkbox',checked:m.active!==false,style:'width:auto;min-height:0'}),own=h('input',{id:'to',type:'checkbox',checked:!!m.is_owner,style:'width:auto;min-height:0',disabled:role!==SA});
  const pv=h('img',{class:'avatar',alt:'',src:photoSrc(photo),hidden:!photo}),err=h('div',{class:'err',role:'alert'});
  const file=h('input',{id:'tp',type:'file',accept:'image/jpeg,image/png,image/webp',onchange:async e=>{const f=e.target.files[0];if(!f)return;try{photo=await fileToDataURL(f);pv.src=photo;pv.hidden=false;err.textContent=''}catch(x){err.textContent=x.message}}});
  return h('form',{class:'card',novalidate:true,onsubmit:async e=>{e.preventDefault();
    if(!name.value.trim()||!role_.value.trim()){err.textContent='Name and designation are required.';return}
    let all=AD.team.list();const rec={id:m.id||AD.uid('tm'),name:name.value.trim(),role:role_.value.trim(),bio:bio.value.trim(),photo,position:m.position||all.filter(x=>!x.is_owner).length+1,is_owner:own.checked,active:act.checked};
    if(rec.is_owner)all=all.map(x=>({...x,is_owner:false}));
    const i=all.findIndex(x=>x.id===rec.id);i<0?all.push(rec):all[i]=rec;
    try{await AD.team.saveAllAsync(all);saved(true);done()}catch(x){err.textContent='Could not save team changes: '+(x.message||x)}
  }},
    h('h2',{},isNew?'Add team member':'Edit '+m.name),
    h('div',{class:'row'},lab('tn','Name',name),lab('tr','Designation',role_)),
    lab('tb','Biography',bio),lab('tp','Profile photo (JPG, PNG or WebP)',file,'Stored in this browser, resized to 480 px. No photo shows an initials placeholder.'),pv,
    h('label',{},act,' Active (shown on the public site)'),h('label',{},own,' Owner (pinned first)'+(role===SA?'':' — Super Admin only')),err,
    h('div',{class:'ops',style:'margin-top:12px'},h('button',{class:'btn red',type:'submit'},isNew?'Add member':'Save changes'),h('button',{class:'btn',type:'button',onclick:done},'Cancel')));
}

/* ---------- Videos ---------- */
function videos(q){
  const vs=AD.videos.list().filter(v=>role!==RP||(v.createdBy===RP&&v.status==='draft')).filter(v=>!q||(v.title+' '+(v.tags||[]).join(' ')).toLowerCase().includes(q.toLowerCase()));
  const sname=id=>(AD.series.get(id)||{}).title||'None';
  const homepageToggle=v=>h('input',{type:'checkbox',checked:v.showOnHomepage!==false,'aria-label':'Show '+(v.title||v.youtubeVideoId)+' on homepage',onchange:async e=>{
    const checkbox=e.target,all=AD.videos.list(),index=all.findIndex(item=>item.id===v.id);
    if(index<0)return;
    all[index]={...all[index],showOnHomepage:checkbox.checked};
    checkbox.disabled=true;
    try{await AD.videos.saveAllAsync(all);saved(true)}
    catch(error){toast('Could not save homepage video selection: '+(error.message||error),true);render()}
    finally{checkbox.disabled=false}
  }});
  const canManageHomepageVideos=role===SA||role===ED;
  const tbl=h('div',{class:'tw'},h('table',{},h('thead',{},h('tr',{},['Video','Series','Category','Status',...(canManageHomepageVideos?['Homepage']:[]),''].map(t=>h('th',{},t)))),
    h('tbody',{},vs.map(v=>h('tr',{},h('td',{},h('div',{class:'ops'},h('img',{class:'th',src:v.thumbnailUrl,alt:''}),h('span',{class:'t'},v.title||'(no title)'))),h('td',{},sname(v.seriesId)+(v.seriesId&&v.episodeNumber?' · Ep '+v.episodeNumber:'')),h('td',{},v.category||''),h('td',{},pill(v.status)),
      canManageHomepageVideos?h('td',{},homepageToggle(v)):null,
      h('td',{},h('div',{class:'ops'},h('a',{class:'btn sm',href:'#/videos/edit/'+v.id},'Edit'),h('button',{class:'btn sm danger',onclick:()=>{if(confirm('Delete this video entry? It stays on YouTube.')){saved(AD.videos.remove(v.id));render()}}},'Delete'))))))));
  return h('div',{},h('div',{class:'head'},h('div',{},h('h1',{},'Videos'),h('p',{},'Videos stay on YouTube and play through the official embed.')),h('a',{class:'btn red',href:'#/videos/new'},'Add video')),
    vs.length?tbl:h('p',{class:'empty card'},q?'No videos match "'+q+'".':'No videos yet. Use "Add video" and paste a YouTube link.'));
}
function videoForm(id){
  const ex=id&&AD.videos.get(id);if(id&&!ex)return h('p',{class:'empty card'},'Video not found. ',h('a',{href:'#/videos'},'Back to videos'));
  const v=ex?{...ex}:{id:AD.uid('vid'),youtubeVideoId:'',youtubeUrl:'',title:'',description:'',thumbnailUrl:'',channelTitle:'',category:AD.cats.list()[0],seriesId:'',episodeNumber:'',tags:[],status:'draft',publishedAt:'',createdBy:role,createdAt:new Date().toISOString()};
  const url=h('input',{id:'vu',type:'url',value:v.youtubeUrl,placeholder:'https://www.youtube.com/watch?v=…',autocomplete:'off'}),msg=h('div',{class:'hint',role:'status'}),
    img=h('img',{alt:'Thumbnail preview',src:v.thumbnailUrl,hidden:!v.thumbnailUrl,onerror:()=>{img.hidden=true;msg.textContent='Thumbnail could not load: the video may be private or deleted. Upload a custom thumbnail below.'}}),
    title=h('input',{id:'vt',value:v.title,maxlength:200}),desc=h('textarea',{id:'vd'},v.description),
    cat=h('select',{id:'vc'}),ser=h('select',{id:'vs'}),ep=h('input',{id:'ve',type:'number',min:1,value:v.episodeNumber||''}),tags=h('input',{id:'vg',value:(v.tags||[]).join(', ')}),
    pubAt=h('input',{id:'vp',type:'datetime-local',value:v.publishedAt?v.publishedAt.slice(0,16):''}),stat=h('select',{id:'vx'}),err=h('div',{class:'err',role:'alert'}),
    fetchBtn=h('button',{class:'btn',type:'button'},'Fetch details'),newCat=h('input',{id:'vnc',placeholder:'New category name',maxlength:60});
  const fillCats=()=>{cat.replaceChildren(...AD.cats.list().map(c=>h('option',{value:c,selected:c===v.category},c)))};fillCats();
  ser.replaceChildren(h('option',{value:''},'No series'),...AD.series.list().map(s=>h('option',{value:s.id,selected:s.id===v.seriesId},s.title)));
  [['draft','Draft'],...(role===RP?[]:[['published','Published']])].forEach(([k,t])=>stat.append(h('option',{value:k,selected:k===v.status},t)));
  const ytId=()=>v.youtubeVideoId;
  fetchBtn.onclick=async()=>{
    err.textContent='';const p=AD.parseYouTube(url.value);
    if(p.error){msg.textContent='';err.textContent=p.error;return}
    if(p.type==='playlist'){err.textContent='This is a playlist URL. Use "Playlist import" in the menu.';return}
    v.youtubeVideoId=p.id;v.youtubeUrl=p.canonical;
    if(AD.videos.list().some(x=>x.youtubeVideoId===p.id&&x.id!==v.id)){err.textContent='This video is already in your library.';return}
    if(!v.thumbnailUrl||v.thumbnailUrl.startsWith('https://i.ytimg.com'))v.thumbnailUrl=p.thumb;img.src=v.thumbnailUrl;img.hidden=false;
    fetchBtn.disabled=true;msg.textContent='Fetching details from YouTube…';
    try{const d=await AD.fetchOEmbed(p.canonical);if(d.title&&!title.value.trim())title.value=d.title;if(d.description&&!desc.value.trim())desc.value=d.description;v.channelTitle=d.channelTitle||'';
      msg.textContent='Fetched title and channel'+(v.channelTitle?' ('+v.channelTitle+')':'')+'. '+(d.description?'Description fetched.':'No description was returned: type one.')+(d.quota?' '+d.quota:'')}
    catch(e){msg.textContent={private:'This video is private or embedding is restricted.',missing:'Video not found: it may be deleted or unavailable.',network:'Could not reach YouTube from this browser (offline or blocked).',http:'YouTube returned an error.'}[e.code]+' Enter the title manually; the thumbnail may still load.'}
    finally{fetchBtn.disabled=false}};
  const up=h('input',{id:'vth',type:'file',accept:'image/jpeg,image/png,image/webp',onchange:async e=>{const f=e.target.files[0];if(!f)return;try{v.thumbnailUrl=await fileToDataURL(f,800);img.src=v.thumbnailUrl;img.hidden=false;err.textContent=''}catch(x){err.textContent=x.message}}});
  return h('form',{novalidate:true,onsubmit:e=>{e.preventDefault();err.textContent='';
    const p=AD.parseYouTube(url.value);if(p.error||p.type!=='video'){err.textContent=p.error||'Enter a single video URL.';return}
    if(AD.videos.list().some(x=>x.youtubeVideoId===p.id&&x.id!==v.id)){err.textContent='This video is already in your library.';return}
    if(!title.value.trim()){err.textContent='Title is required. Fetch it or type it.';return}
    const prevSeries=ex&&ex.seriesId;Object.assign(v,{youtubeVideoId:p.id,youtubeUrl:p.canonical,title:title.value.trim(),description:desc.value.trim(),category:cat.value,seriesId:ser.value,tags:tags.value.split(',').map(t=>t.trim()).filter(Boolean),status:stat.value,publishedAt:pubAt.value?new Date(pubAt.value).toISOString():(stat.value==='published'?new Date().toISOString():''),thumbnailUrl:v.thumbnailUrl||p.thumb});
    if(v.status==='published'&&role===RP)v.status='draft';
    if(v.seriesId){const eps=AD.episodes(v.seriesId).filter(x=>x.id!==v.id);const mx=Math.max(0,...eps.map(x=>x.episodeNumber||0)),mp=Math.max(0,...eps.map(x=>x.position||0));
      v.episodeNumber=+ep.value||(v.seriesId===prevSeries&&v.episodeNumber)||mx+1;v.position=v.seriesId===prevSeries?v.position:mp+1}else{v.episodeNumber='';v.position=0}
    v.updatedAt=new Date().toISOString();const ok=AD.videos.upsert(v);saved(ok);if(ok)nav('videos')}},
    h('div',{class:'head'},h('div',{},h('h1',{},ex?'Edit video':'Add video'),h('p',{},'Paste a YouTube link (watch, youtu.be or Shorts). The video is never uploaded here.')),h('a',{class:'btn',href:'#/videos'},'Back')),
    h('div',{class:'card'},lab('vu','YouTube URL',url),h('div',{class:'ops',style:'margin-top:8px'},fetchBtn),msg,err,h('div',{class:'prev'},img)),
    h('div',{class:'card'},lab('vt','Title',title),lab('vd','Description',desc),
      h('div',{class:'row'},lab('vc','Category',cat),lab('vnc','Add a category',h('div',{class:'ops'},newCat,h('button',{class:'btn',type:'button',onclick:()=>{const n=newCat.value.trim();if(!n){toast('Type a category name first.',true);return}AD.cats.add(n);v.category=n;fillCats();newCat.value=''}},'Add')))),
      h('div',{class:'row'},lab('vs','Series',ser),lab('ve','Episode number',ep,'Leave empty to number automatically.')),
      lab('vg','Tags (comma separated)',tags),lab('vth','Custom thumbnail (optional)',up,'Normal YouTube videos use YouTube\'s own thumbnail.'),
      h('div',{class:'row'},lab('vp','Publish date',pubAt),lab('vx','Status',stat,role===RP?'Reporters save drafts; an Editor publishes.':'')),
      h('div',{class:'ops',style:'margin-top:14px'},h('button',{class:'btn red',type:'submit'},'Save video'),h('a',{class:'btn',href:'#/videos'},'Cancel'))));
}

/* ---------- Series ---------- */
function seriesList(){
  const ss=AD.series.list();
  const del=s=>{if(confirm('Delete series "'+s.title+'"? Its videos stay in the library without a series.')){AD.videos.saveAll(AD.videos.list().map(v=>v.seriesId===s.id?{...v,seriesId:'',episodeNumber:'',position:0}:v));saved(AD.series.remove(s.id));render()}};
  const toggle=s=>{s.status=s.status==='published'?'draft':'published';saved(AD.series.upsert(s));render()};
  const rows=ss.map(s=>h('tr',{},
    h('td',{},h('span',{class:'t'},s.title)),h('td',{},String(AD.episodes(s.id).length)),h('td',{},pill(s.status)),
    h('td',{},h('div',{class:'ops'},
      h('a',{class:'btn sm',href:'#/series/edit/'+s.id},'Edit episodes'),
      h('button',{class:'btn sm',onclick:()=>toggle(s)},s.status==='published'?'Unpublish':'Publish'),
      h('button',{class:'btn sm danger',onclick:()=>del(s)},'Delete')))));
  const table=h('div',{class:'tw'},h('table',{},h('thead',{},h('tr',{},['Series','Episodes','Status',''].map(t=>h('th',{},t)))),h('tbody',{},rows)));
  return h('div',{},
    h('div',{class:'head'},h('div',{},h('h1',{},'Video series'),h('p',{},'Group videos into ordered episodes, like a TV show.')),h('a',{class:'btn red',href:'#/series/new'},'New series')),
    ss.length?table:h('p',{class:'empty card'},'No series yet. Create one, then add episodes.'));
}
function seriesForm(id){
  const ex=id&&AD.series.get(id);if(id&&!ex)return h('p',{class:'empty card'},'Series not found. ',h('a',{href:'#/series'},'Back'));
  const s=ex?{...ex}:{id:AD.uid('ser'),title:'',slug:'',description:'',poster:'',category:AD.cats.list()[0],status:'draft',position:AD.series.list().length+1,createdAt:new Date().toISOString()};
  const title=h('input',{id:'st',value:s.title,maxlength:120}),slug=h('input',{id:'ss',value:s.slug}),desc=h('textarea',{id:'sd'},s.description),
    cat=h('select',{id:'sc'},AD.cats.list().map(c=>h('option',{value:c,selected:c===s.category},c))),stat=h('select',{id:'sx'},['draft','published'].map(k=>h('option',{value:k,selected:k===s.status},k))),
    pv=h('img',{alt:'Poster preview',style:'width:200px;max-width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:6px',src:s.poster,hidden:!s.poster}),err=h('div',{class:'err',role:'alert'});
  const poster=h('input',{id:'sp',type:'file',accept:'image/jpeg,image/png,image/webp',onchange:async e=>{const f=e.target.files[0];if(!f)return;try{s.poster=await fileToDataURL(f,800);pv.src=s.poster;pv.hidden=false;err.textContent=''}catch(x){err.textContent=x.message}}});
  const form=h('form',{class:'card',novalidate:true,onsubmit:e=>{e.preventDefault();
    if(!title.value.trim()){err.textContent='Series title is required.';return}
    const sl=AD.slugify(slug.value||title.value);if(AD.series.list().some(x=>x.slug===sl&&x.id!==s.id)){err.textContent='Another series already uses this slug.';return}
    Object.assign(s,{title:title.value.trim(),slug:sl,description:desc.value.trim(),category:cat.value,status:stat.value,updatedAt:new Date().toISOString()});
    const ok=AD.series.upsert(s);saved(ok);if(ok)nav('series/edit/'+s.id)}},
    h('h2',{},'Series details'),lab('st','Title',title),lab('ss','Slug (URL name)',slug,'Leave empty to generate from the title.'),lab('sd','Description',desc),
    h('div',{class:'row'},lab('sc','Category',cat),lab('sx','Status',stat)),lab('sp','Poster image',poster,'If empty, the first episode\'s thumbnail is used.'),pv,err,
    h('div',{class:'ops',style:'margin-top:12px'},h('button',{class:'btn red',type:'submit'},'Save series'),h('a',{class:'btn',href:'#/series'},'Back')));
  return h('div',{},h('div',{class:'head'},h('div',{},h('h1',{},ex?s.title:'New series'))),form,ex?episodesCard(s):h('p',{class:'hint'},'Save the series to start adding episodes.'));
}
function episodesCard(s){
  const box=h('div',{class:'card'});
  const draw=()=>{
    const eps=AD.episodes(s.id),ids=eps.map(e=>e.id);
    const reorder=newIds=>{const all=AD.videos.list();newIds.forEach((i,n)=>{all.find(v=>v.id===i).position=n+1});saved(AD.videos.saveAll(all));draw()};
    const patch=(id,fn)=>{const all=AD.videos.list();fn(all.find(v=>v.id===id));saved(AD.videos.saveAll(all));draw()};
    const ul=h('ul',{class:'sort'},eps.map(e=>h('li',{draggable:true,'data-id':e.id},h('span',{class:'grip','aria-hidden':'true'},'⠿'),h('img',{class:'avatar',style:'border-radius:4px;width:64px;height:36px',src:e.thumbnailUrl,alt:''}),
      h('div',{class:'grow'},h('b',{},e.title)),
      h('input',{class:'num',type:'number',min:1,value:e.episodeNumber||'','aria-label':'Episode number for '+e.title,onchange:ev=>patch(e.id,v=>{v.episodeNumber=+ev.target.value||v.episodeNumber})}),pill(e.status),
      h('button',{class:'btn sm','aria-label':'Move up',onclick:()=>reorder(move(ids,e.id,-1))},'↑'),h('button',{class:'btn sm','aria-label':'Move down',onclick:()=>reorder(move(ids,e.id,1))},'↓'),
      h('button',{class:'btn sm',onclick:()=>patch(e.id,v=>{v.status=v.status==='published'?'draft':'published';if(v.status==='published'&&!v.publishedAt)v.publishedAt=new Date().toISOString()})},e.status==='published'?'Unpublish':'Publish'),
      h('button',{class:'btn sm danger',onclick:()=>{if(confirm('Remove this episode from the series? The video stays in the library.'))patch(e.id,v=>{v.seriesId='';v.episodeNumber='';v.position=0})}},'Remove'))));
    sortable(ul,reorder);
    const free=AD.videos.list().filter(v=>!v.seriesId),sel=h('select',{id:'addEp','aria-label':'Video to add'},free.map(v=>h('option',{value:v.id},v.title)));
    box.replaceChildren(h('h2',{},'Episodes ('+eps.length+')'),eps.length?ul:h('p',{class:'empty'},'No episodes yet.'),
      eps.length?h('div',{class:'ops'},h('button',{class:'btn sm',onclick:()=>{const all=AD.videos.list();eps.forEach((e,i)=>{all.find(v=>v.id===e.id).episodeNumber=i+1});saved(AD.videos.saveAll(all));draw()}},'Renumber episodes to match order')):null,
      h('div',{class:'ops',style:'margin-top:12px'},free.length?[sel,h('button',{class:'btn',onclick:()=>patch(sel.value,v=>{v.seriesId=s.id;v.episodeNumber=Math.max(0,...eps.map(x=>x.episodeNumber||0))+1;v.position=Math.max(0,...eps.map(x=>x.position||0))+1})},'Add episode')]:h('span',{class:'hint'},'No unassigned videos. '),h('a',{class:'btn',href:'#/videos/new'},'Add a new video')));
  };draw();return box;
}

/* ---------- Playlist ---------- */
function playlist(){
  const inp=h('input',{id:'pl',type:'url',placeholder:'https://www.youtube.com/playlist?list=…'}),out=h('div',{role:'status'});
  const live=AD.mode==='supabase',btn=h('button',{class:'btn',type:'button'},live?'Load playlist':'Check URL');
  btn.onclick=async()=>{const p=AD.parseYouTube(inp.value);
    if(p.error)return out.replaceChildren(h('div',{class:'err'},p.error));
    if(p.type!=='playlist')return out.replaceChildren(h('div',{class:'err'},'This is a single video. Use Videos → Add video.'));
    if(!live)return out.replaceChildren(h('div',{class:'warn'},'Valid playlist ID: '+p.listId+'. Import needs Supabase connected (see docs/SUPABASE-SETUP.md). Nothing was fetched or saved.'));
    btn.disabled=true;out.replaceChildren(h('p',{},'Loading playlist…'));
    try{const items=await AD.playlistItems(p.listId),have=new Set(AD.videos.list().map(v=>v.youtubeVideoId));
      if(!items.length)return out.replaceChildren(h('div',{class:'err'},'No public videos found in this playlist.'));
      const boxes=items.map(it=>h('input',{type:'checkbox',checked:!have.has(it.videoId),disabled:have.has(it.videoId),style:'width:auto;min-height:0','aria-label':it.title}));
      const ser=h('select',{id:'plS'},h('option',{value:''},'No series'),...AD.series.list().map(s=>h('option',{value:s.id},s.title))),nn=h('input',{id:'plN',placeholder:'…or new series name'});
      out.replaceChildren(h('h2',{},items.length+' videos found (already imported ones are disabled)'),
        h('ul',{class:'sort'},items.map((it,n)=>h('li',{},boxes[n],h('img',{class:'avatar',style:'border-radius:4px;width:64px;height:36px',src:it.thumbnailUrl||'',alt:''}),h('div',{class:'grow'},it.title),have.has(it.videoId)?pill('imported'):null))),
        h('div',{class:'row'},lab('plS','Add to series',ser),lab('plN','New series',nn)),
        h('button',{class:'btn red',style:'margin-top:12px',onclick:()=>{
          const pick=items.filter((it,n)=>boxes[n].checked);if(!pick.length)return toast('Select at least one video.',true);
          let sid=ser.value;if(nn.value.trim()){const s={id:AD.uid('ser'),title:nn.value.trim(),slug:AD.slugify(nn.value),description:'',poster:'',category:AD.cats.list()[0],status:'draft',position:AD.series.list().length+1,createdAt:new Date().toISOString()};AD.series.upsert(s);sid=s.id}
          const eps=sid?AD.episodes(sid):[];let n=Math.max(0,...eps.map(e=>e.episodeNumber||0)),ps=Math.max(0,...eps.map(e=>e.position||0));
          const add=pick.map(it=>({id:AD.uid('vid'),youtubeVideoId:it.videoId,youtubeUrl:'https://www.youtube.com/watch?v='+it.videoId,title:it.title,description:it.description||'',thumbnailUrl:it.thumbnailUrl||'https://i.ytimg.com/vi/'+it.videoId+'/hqdefault.jpg',channelTitle:it.channelTitle||'',category:AD.cats.list()[0],seriesId:sid,episodeNumber:sid?++n:'',position:sid?++ps:0,tags:[],status:'draft',publishedAt:'',createdBy:role,createdAt:new Date().toISOString()}));
          saved(AD.videos.saveAll([...AD.videos.list(),...add]));nav(sid?'series/edit/'+sid:'videos')}},'Import selected as drafts'))
    }catch(e){out.replaceChildren(h('div',{class:'err'},e.message))}finally{btn.disabled=false}};
  return h('div',{},h('div',{class:'head'},h('div',{},h('h1',{},'Playlist import'),h('p',{},live?'Order is preserved and duplicates are blocked. Imports arrive as drafts.':'Playlist contents need the YouTube Data API through Supabase.'))),
    h('div',{class:'card'},lab('pl','Playlist URL',inp),h('div',{class:'ops',style:'margin-top:8px'},btn),out));
}

/* ---------- News CMS ---------- */
const NSTAT={draft:'Draft',submitted:'Submit for review',published:'Published',rejected:'Rejected',unpublished:'Unpublished'};
function newsList(q){
  const all=AD.news.list().filter(n=>role!==RP||n.createdBy===RP).filter(n=>!q||(n.title||'').toLowerCase().includes(q.toLowerCase())).sort((a,b)=>(b.updatedAt||'').localeCompare(a.updatedAt||''));
  const setStatus=(n,s)=>{n.status=s;if(s==='published'&&!n.publishedAt)n.publishedAt=new Date().toISOString();n.updatedAt=new Date().toISOString();saved(AD.news.upsert(n));render()};
  const flags=n=>[n.breaking&&'Breaking',n.featured&&'Featured',n.trending&&'Trending'].filter(Boolean).join(', ');
  const rows=all.map(n=>h('tr',{},h('td',{},h('span',{class:'t'},n.title)),h('td',{},n.category||''),h('td',{},pill(n.status==='submitted'?'draft':n.status),n.status==='submitted'?' awaiting review':''),h('td',{},flags(n)),
    h('td',{},h('div',{class:'ops'},h('a',{class:'btn sm',href:'#/news/edit/'+n.id},'Edit'),
      role!==RP&&n.status==='submitted'?[h('button',{class:'btn sm',onclick:()=>setStatus(n,'published')},'Approve & publish'),h('button',{class:'btn sm',onclick:()=>setStatus(n,'rejected')},'Reject')]:null,
      role!==RP&&n.status==='published'?h('button',{class:'btn sm',onclick:()=>setStatus(n,'unpublished')},'Unpublish'):null,
      h('button',{class:'btn sm danger',onclick:()=>{if(confirm('Delete this article permanently?')){saved(AD.news.remove(n.id));render()}}},'Delete')))));
  return h('div',{},h('div',{class:'head'},h('div',{},h('h1',{},'News'),h('p',{},role===RP?'Write drafts and submit them for editor review. You cannot publish.':'Review submissions, publish, schedule and unpublish.')),h('a',{class:'btn red',href:'#/news/new'},'Write article')),
    all.length?h('div',{class:'tw'},h('table',{},h('thead',{},h('tr',{},['Headline','Category','Status','Flags',''].map(t=>h('th',{},t)))),h('tbody',{},rows))):h('p',{class:'empty card'},q?'No articles match.':'No articles yet. Use "Write article".'));
}
function newsForm(id){
  const ex=id&&AD.news.get(id);if(id&&!ex)return h('p',{class:'empty card'},'Article not found. ',h('a',{href:'#/news'},'Back'));
  const n=ex?{...ex}:{id:AD.uid('news'),title:'',slug:'',excerpt:'',body:'',category:AD.NEWS_CATS[0],tags:[],author:'',heroImage:'',breaking:false,featured:false,trending:false,status:'draft',publishedAt:'',seoTitle:'',metaDescription:'',createdBy:role,createdAt:new Date().toISOString()};
  const title=h('input',{id:'nt',value:n.title,maxlength:200}),slug=h('input',{id:'nsl',value:n.slug}),exc=h('textarea',{id:'nx',style:'min-height:60px'},n.excerpt),
    cat=h('select',{id:'nc'},AD.NEWS_CATS.map(c=>h('option',{value:c,selected:c===n.category},c))),tags=h('input',{id:'ng',value:(n.tags||[]).join(', ')}),au=h('input',{id:'na',value:n.author}),
    stat=h('select',{id:'ns'},Object.entries(NSTAT).filter(([k])=>role!==RP?k!=='submitted'||true:['draft','submitted'].includes(k)).map(([k,t])=>h('option',{value:k,selected:k===n.status},t))),
    pub=h('input',{id:'np',type:'datetime-local',value:n.publishedAt?n.publishedAt.slice(0,16):''}),seoT=h('input',{id:'nst',value:n.seoTitle,maxlength:70}),seoD=h('textarea',{id:'nsd',maxlength:170,style:'min-height:60px'},n.metaDescription),
    pv=h('img',{alt:'Hero preview',style:'width:220px;max-width:100%;border-radius:6px',src:n.heroImage,hidden:!n.heroImage}),err=h('div',{class:'err',role:'alert'}),
    ed=h('div',{id:'nb',contenteditable:'true',role:'textbox','aria-multiline':'true','aria-label':'Article body',style:'min-height:240px;border:1px solid #cfd6e2;border-radius:0 0 6px 6px;padding:12px;background:#fff;overflow-wrap:anywhere'});
  ed.innerHTML=AD.sanitize(n.body);
  const ck=(id,l,v)=>{const i=h('input',{id,type:'checkbox',checked:!!v,disabled:role===RP,style:'width:auto;min-height:0'});return[h('label',{for:id},i,' '+l),i]};
  const [bl,bi]=ck('nbr','Breaking news',n.breaking),[fl,fi]=ck('nfe','Featured',n.featured),[tl,ti]=ck('ntr','Trending',n.trending);
  const cmd=(t,c,v)=>h('button',{class:'btn sm',type:'button','aria-label':t,onmousedown:e=>e.preventDefault(),onclick:()=>{ed.focus();document.execCommand(c,false,v)}},t);
  const img=h('input',{type:'file',accept:'image/jpeg,image/png,image/webp',hidden:true,onchange:async e=>{const f=e.target.files[0];if(!f)return;try{const u=await fileToDataURL(f,900);ed.focus();document.execCommand('insertImage',false,u)}catch(x){err.textContent=x.message}e.target.value=''}});
  const bar=h('div',{class:'ops',style:'padding:6px;border:1px solid #cfd6e2;border-bottom:0;border-radius:6px 6px 0 0;background:#f3f5f8'},cmd('H2','formatBlock','H2'),cmd('¶','formatBlock','P'),cmd('B','bold'),cmd('I','italic'),cmd('• List','insertUnorderedList'),cmd('1. List','insertOrderedList'),cmd('Quote','formatBlock','BLOCKQUOTE'),
    h('button',{class:'btn sm',type:'button',onmousedown:e=>e.preventDefault(),onclick:()=>{const u=prompt('Link URL (https://…)');if(u&&/^(https?:|mailto:)/i.test(u)){ed.focus();document.execCommand('createLink',false,u)}else if(u)toast('Links must start with https://',true)}},'Link'),
    h('button',{class:'btn sm',type:'button',onmousedown:e=>e.preventDefault(),onclick:()=>img.click()},'Image'),img);
  const hero=h('input',{id:'nh',type:'file',accept:'image/jpeg,image/png,image/webp',onchange:async e=>{const f=e.target.files[0];if(!f)return;try{n.heroImage=await fileToDataURL(f,1000);pv.src=n.heroImage;pv.hidden=false;err.textContent=''}catch(x){err.textContent=x.message}}});
  return h('form',{novalidate:true,onsubmit:e=>{e.preventDefault();err.textContent='';
    const body=AD.sanitize(ed.innerHTML);
    if(!title.value.trim()){err.textContent='Headline is required.';return}
    if(!ed.textContent.trim()&&!ed.querySelector('img')){err.textContent='Article body is empty.';return}
    const sl=AD.slugify(slug.value||title.value);if(AD.news.list().some(x=>x.slug===sl&&x.id!==n.id)){err.textContent='Another article uses this slug. Change it.';return}
    let st=stat.value;if(role===RP&&!['draft','submitted'].includes(st))st='draft';
    Object.assign(n,{title:title.value.trim(),slug:sl,excerpt:exc.value.trim(),body,category:cat.value,tags:tags.value.split(',').map(t=>t.trim()).filter(Boolean),author:au.value.trim(),breaking:bi.checked,featured:fi.checked,trending:ti.checked,status:st,seoTitle:seoT.value.trim(),metaDescription:seoD.value.trim(),updatedAt:new Date().toISOString(),
      publishedAt:pub.value?new Date(pub.value).toISOString():(st==='published'?(n.publishedAt||new Date().toISOString()):n.publishedAt)});
    const ok=AD.news.upsert(n);saved(ok);if(ok)nav('news')}},
    h('div',{class:'head'},h('div',{},h('h1',{},ex?'Edit article':'Write article')),h('a',{class:'btn',href:'#/news'},'Back')),
    h('div',{class:'card'},lab('nt','Headline',title),lab('nsl','Slug (URL name)',slug,'Leave empty to generate from the headline.'),lab('nx','Short summary',exc),h('label',{},'Article body'),bar,ed,
      h('div',{class:'row'},lab('nc','Category',cat),lab('na','Author / reporter name',au)),lab('ng','Tags (comma separated)',tags),lab('nh','Hero / social sharing image',hero,'Also used as the sharing image.'),pv,
      h('div',{class:'ops',style:'margin-top:10px'},bl,fl,tl),role===RP?h('p',{class:'hint'},'Only editors can mark breaking, featured or trending.'):null),
    h('div',{class:'card'},h('h2',{},'Publishing and SEO'),h('div',{class:'row'},lab('ns','Status',stat,role===RP?'Choose "Submit for review" when ready.':'A future publish date schedules the article.'),lab('np','Publish date',pub)),lab('nst','SEO title',seoT),lab('nsd','Meta description',seoD),err,
      h('div',{class:'ops',style:'margin-top:12px'},h('button',{class:'btn red',type:'submit'},'Save article'),h('a',{class:'btn',href:'#/news'},'Cancel'))));
}

/* ---------- Homepage manager ---------- */
const HOME_SECTIONS=[['ticker','Breaking ticker'],['slider','Featured slides'],['headlines','Top headlines'],['latest','Latest news'],['videos','Videos'],['categories','Categories'],['team','Team']];
function homepage(){
  const root=h('div');let editing=null;
  const defaults=HOME_SECTIONS.map(([key],position)=>({id:key,key,visible:true,position:position+1}));
  const ensureSections=()=>{let list=AD.homepage.sections.list();if(!list.length){AD.homepage.sections.saveAll(defaults);list=defaults}return list.sort((a,b)=>a.position-b.position)};
  const saveSections=ids=>{const all=ensureSections();ids.forEach((id,i)=>{const s=all.find(x=>x.id===id);if(s)s.position=i+1});saved(AD.homepage.sections.saveAll(all))};
  const draw=()=>{
    const slides=AD.homepage.slides.list().sort((a,b)=>a.position-b.position),sections=ensureSections();
    const sectionList=h('ul',{class:'sort'},sections.map((s,i)=>h('li',{draggable:true,'data-id':s.id},
      h('span',{class:'grip','aria-hidden':'true'},'⠿'),h('div',{class:'grow'},HOME_SECTIONS.find(x=>x[0]===s.key)?.[1]||s.key),
      h('button',{class:'btn sm','aria-label':'Move up',onclick:()=>{saveSections(move(sections.map(x=>x.id),s.id,-1));draw()}},'↑'),
      h('button',{class:'btn sm','aria-label':'Move down',onclick:()=>{saveSections(move(sections.map(x=>x.id),s.id,1));draw()}},'↓'),
      h('label',{},h('input',{type:'checkbox',checked:s.visible,style:'width:auto;min-height:0',onchange:e=>{const all=AD.homepage.sections.list();all.find(x=>x.id===s.id).visible=e.target.checked;saved(AD.homepage.sections.saveAll(all));draw()}}),' Visible'))));
    sortable(sectionList,saveSections);
    const liveNews=AD.liveNews();
    const ticker=h('div',{class:'card'},h('h2',{},'Breaking ticker'),h('p',{class:'hint'},'Select published stories to show in the homepage ticker.'),
      liveNews.length?liveNews.map(n=>h('label',{},h('input',{type:'checkbox',checked:!!n.breaking,style:'width:auto;min-height:0',onchange:e=>{const item={...n,breaking:e.target.checked,updatedAt:new Date().toISOString()};saved(AD.news.upsert(item));draw()}}),' '+n.title)):h('p',{class:'empty'},'No published stories to add to the ticker.'));
    const slideList=h('ul',{class:'sort'},slides.map((s,i)=>h('li',{draggable:true,'data-id':s.id},
      h('span',{class:'grip','aria-hidden':'true'},'⠿'),h('img',{class:'avatar',style:'width:72px;height:42px;border-radius:4px',src:s.image,alt:''}),
      h('div',{class:'grow'},h('b',{},s.title),h('div',{class:'hint'},s.link)),
      h('button',{class:'btn sm','aria-label':'Move up',onclick:()=>{const ids=slides.map(x=>x.id);const next=move(ids,s.id,-1);next.forEach((id,n)=>{slides.find(x=>x.id===id).position=n+1});saved(AD.homepage.slides.saveAll(slides));draw()}},'↑'),
      h('button',{class:'btn sm','aria-label':'Move down',onclick:()=>{const ids=slides.map(x=>x.id);const next=move(ids,s.id,1);next.forEach((id,n)=>{slides.find(x=>x.id===id).position=n+1});saved(AD.homepage.slides.saveAll(slides));draw()}},'↓'),
      h('label',{},h('input',{type:'checkbox',checked:s.enabled,style:'width:auto;min-height:0',onchange:e=>{const all=AD.homepage.slides.list();all.find(x=>x.id===s.id).enabled=e.target.checked;saved(AD.homepage.slides.saveAll(all));draw()}}),' Enabled'),
      h('button',{class:'btn sm',onclick:()=>{editing=s;draw()}},'Edit'),
      h('button',{class:'btn sm danger',onclick:async()=>{
        if(!confirm('Remove this homepage slide?'))return;
        try{
          if(AD.mode==='supabase'){
            const result=await AD.homepage.slides.removePersisted(s.id);
            toast(result.imageDeleted?'Slide and uploaded image deleted from Supabase.':'Slide deleted from Supabase.');
          }else if(!AD.homepage.slides.remove(s.id))throw new Error('Could not remove the slide from this browser.');
          else toast('Slide removed from this browser.');
          draw();
        }catch(e){toast('Delete failed: '+(e.message||e),true);draw()}
      }},'Remove'))));
    sortable(slideList,ids=>{ids.forEach((id,i)=>{slides.find(s=>s.id===id).position=i+1});saved(AD.homepage.slides.saveAll(slides));draw()});
    root.replaceChildren(
      h('div',{class:'head'},h('div',{},h('h1',{},'Homepage manager'),h('p',{},'Manage the ticker, slides and visible section order. If no slides are enabled, the existing image slides remain as fallback.'))),
      h('div',{class:'card'},h('h2',{},'Section order and visibility'),sectionList),
      ticker,
      h('div',{class:'card'},h('div',{class:'head'},h('div',{},h('h2',{},'Featured slides'),h('p',{},'Choose a published article or upload a slide image.')),editing?null:h('button',{class:'btn red',onclick:()=>{editing={};draw()}},'Add slide')),
        editing?slideForm(editing,()=>{editing=null;draw()}):null,
        slides.length?slideList:h('p',{class:'empty'},'No managed slides. The original image slides are currently shown.')));
  };
  draw();return root;
}
function slideForm(slide,done){
  const isNew=!slide.id;let image=slide.image||'';
  const title=h('input',{id:'hpt',value:slide.title||'',maxlength:120,required:true});
  const link=h('input',{id:'hpl',type:'url',value:slide.link||'',placeholder:'latest.html'});
  const article=h('select',{id:'hpn'},h('option',{value:''},'Choose published article'),...AD.liveNews().map(n=>h('option',{value:n.id,selected:n.id===slide.newsId},n.title)));
  const preview=h('img',{alt:'Slide preview',src:image,hidden:!image});
  const error=h('div',{class:'err',role:'alert'});
  const file=h('input',{id:'hpi',type:'file',accept:'image/jpeg,image/png,image/webp',onchange:async e=>{
    const f=e.target.files[0];if(!f)return;
    try{
      if(AD.mode==='supabase'){
        if(f.size>5*1024*1024)throw new Error('Image is larger than 5 MB.');
        if(!/^image\/(jpeg|png|webp)$/.test(f.type))throw new Error('Use a JPG, PNG or WebP image.');
        const compressed=await fileToDataURL(f,1400),blob=await(await fetch(compressed)).blob();
        const path='homepage/'+AD.uid('slide')+'.jpg';
        const {data, error:uploadError}=await AD.sb.storage.from('media').upload(path,blob,{contentType:'image/jpeg',upsert:false});
        if(uploadError)throw uploadError;
        image=AD.sb.storage.from('media').getPublicUrl(data.path).data.publicUrl;
      }else image=await fileToDataURL(f,1400);
      preview.src=image;preview.hidden=false;error.textContent='';
    }catch(x){error.textContent=x.message||'Image upload failed.'}
  }});
  article.addEventListener('change',()=>{
    const n=AD.liveNews().find(x=>x.id===article.value);if(!n)return;
    title.value=n.title;link.value='article.html?s='+encodeURIComponent(n.slug);slide.newsId=n.id;
    if(n.heroImage){image=n.heroImage;preview.src=image;preview.hidden=false}
  });
  return h('form',{class:'card',novalidate:true,onsubmit:e=>{
    e.preventDefault();error.textContent='';
    if(!title.value.trim()){error.textContent='Slide title is required.';return}
    if(!image){error.textContent='Choose a published article with an image or upload an image.';return}
    const target=link.value.trim()||'latest.html';
    if(!/^(https?:\/\/|\/|[a-z0-9_-]+\.html(?:[?#]|$))/i.test(target)){error.textContent='Use a site page or an http(s) URL.';return}
    const all=AD.homepage.slides.list(),record={id:slide.id||AD.uid('slide'),title:title.value.trim(),link:target,image,newsId:article.value||slide.newsId||'',position:slide.position||all.length+1,enabled:slide.enabled!==false};
    const i=all.findIndex(x=>x.id===record.id);i<0?all.push(record):all[i]=record;
    saved(AD.homepage.slides.saveAll(all));done()
  }},
    h('h2',{},isNew?'Add homepage slide':'Edit homepage slide'),
    lab('hpn','Use a published article',article),
    h('div',{class:'row'},lab('hpt','Slide title',title),lab('hpl','Link',link)),
    lab('hpi','Upload image (JPG, PNG or WebP)',file,AD.mode==='supabase'?'Saved to the Supabase media bucket. Maximum 5 MB.':'Saved in this browser in local mode.'),
    h('div',{class:'prev'},preview),error,
    h('div',{class:'ops'},h('button',{class:'btn red',type:'submit'},'Save slide'),h('button',{class:'btn',type:'button',onclick:done},'Cancel')));
}

/* ---------- Website settings ---------- */
function settingsPage(){
  const platforms=['YouTube','Facebook','X','Instagram','TikTok','WhatsApp','Telegram','LinkedIn'];
  const current=AD.settings.get('social_links'),links=Array.isArray(current?.value)?current.value.map(x=>({...x,title:x.title||x.platform||''})):[
    {platform:'Facebook',title:'Ankho Dekhi',url:'https://www.facebook.com/AnkhoDekh02'},
    {platform:'YouTube',title:'Ankho Dekhi',url:'https://youtube.com/@ankhodekhi'},
    {platform:'X',title:'Ankho Dekhi',url:'https://x.com/AnkhoDekhi'}
  ];
  const rows=h('div');
  const draw=()=>{
    rows.replaceChildren(...links.map((item,i)=>{
      const url=lab('social-url-'+i,'Profile URL',h('input',{type:'url',value:item.url||'',required:true,placeholder:'https://…','aria-label':'Social profile URL',oninput:e=>item.url=e.target.value}));
      const customPlatform=!platforms.includes(item.platform);
      const platformSelect=h('select',{value:customPlatform?'Other':item.platform,onchange:e=>{item.platform=e.target.value==='Other'?'':e.target.value;draw()}},
        ...platforms.map(name=>h('option',{value:name,selected:item.platform===name},name)),
        h('option',{value:'Other',selected:customPlatform},'Other'));
      const platform=customPlatform
        ?h('div',{},lab('social-platform-'+i,'Platform',platformSelect),lab('social-platform-other-'+i,'Platform name',h('input',{value:item.platform||'',maxlength:40,required:true,placeholder:'Enter platform name','aria-label':'Custom social platform name',oninput:e=>item.platform=e.target.value})))
        :lab('social-platform-'+i,'Platform',platformSelect);
      const title=lab('social-title-'+i,'Display title',h('input',{value:item.title||item.platform||'',maxlength:60,required:true,placeholder:'Ankho Dekhi Bihar','aria-label':'Social display title',oninput:e=>item.title=e.target.value}));
      const remove=h('button',{class:'btn sm danger',type:'button',onclick:()=>{links.splice(i,1);draw()}},'Remove');
      return h('div',{class:'social-setting-row card'},
        h('div',{class:'social-url-row'},url,remove),
        h('div',{class:'row'},platform,title));
    }));
  };
  draw();
  const error=h('div',{class:'err',role:'alert'});
  const saveButton=h('button',{class:'btn red',type:'submit',style:'margin-top:12px'},'Save social links');
  return h('form',{onsubmit:async e=>{
    e.preventDefault();error.textContent='';
    const cleaned=links.map(x=>({platform:(x.platform||'').trim(),title:(x.title||'').trim(),url:(x.url||'').trim()}));
    for(const item of cleaned){
      let u;try{u=new URL(item.url)}catch{error.textContent='Enter a valid social profile URL.';return}
      if(!item.platform){error.textContent='Choose a platform for each link.';return}
      if(!item.title){error.textContent='Enter a display title for each link.';return}
      if(u.protocol!=='https:'){error.textContent='Each social profile URL must start with https://.';return}
    }
    try{
      saveButton.disabled=true;saveButton.textContent='Saving…';
      await AD.settings.upsertPersisted({id:'social_links',key:'social_links',value:cleaned});
      saved(true);
    }catch(saveError){error.textContent='Could not save social links: '+(saveError.message||saveError)}
    finally{saveButton.disabled=false;saveButton.textContent='Save social links'}
  }},
    h('div',{class:'head'},h('div',{},h('h1',{},'Website settings'),h('p',{},'Manage each social profile’s URL, platform and title shown on the website.'))),
    h('div',{class:'card'},h('h2',{},'Social links'),rows,
      h('div',{class:'ops'},h('button',{class:'btn',type:'button',onclick:()=>{links.push({platform:'',title:'',url:''});draw()}},'Add social link')),
      error,saveButton));
}
async function accountsPage(){
  if(AD.mode!=='supabase')return h('p',{class:'warn card'},'Account management is available only when this admin is connected to Supabase.');
  const root=h('div'),error=h('div',{class:'err',role:'alert'}),message=h('p',{class:'hint',role:'status'});
  const name=h('input',{id:'accountName',maxlength:100,autocomplete:'name'}),email=h('input',{id:'accountEmail',type:'email',required:true,autocomplete:'username'}),password=h('input',{id:'accountPassword',type:'password',required:true,minlength:8,maxlength:128,autocomplete:'new-password'}),roleSelect=h('select',{id:'accountRole'},h('option',{value:'REPORTER'},'Reporter'),h('option',{value:'EDITOR'},'Editor'));
  const rows=h('div',{class:'tw'});
  const call=async payload=>{
    const {data,error:invokeError}=await AD.sb.functions.invoke('manage-users',{body:payload});
    if(invokeError){
      let detail=invokeError.message;
      try{const response=invokeError.context;if(response){const body=await response.json();detail=body.error||detail}}catch{}
      throw new Error(detail)
    }
    if(data?.error)throw new Error(data.error);
    return data
  };
  const load=async()=>{
    rows.replaceChildren(h('p',{class:'empty'},'Loading accounts…'));
    try{
      const [{accounts=[]},{data:{user}}]=await Promise.all([call({action:'list'}),AD.sb.auth.getUser()]);
      const table=h('table',{},h('thead',{},h('tr',{},['Account','Role','Status',''].map(label=>h('th',{},label)))),
        h('tbody',{},accounts.map(account=>{
          const protectedAccount=account.role==='SUPER_ADMIN'||account.id===user?.id;
          const accountRole=h('select',{disabled:protectedAccount},...['REPORTER','EDITOR'].map(value=>h('option',{value,selected:account.role===value},value==='REPORTER'?'Reporter':'Editor')));
          const active=h('input',{type:'checkbox',checked:account.active,disabled:protectedAccount,style:'width:auto;min-height:0','aria-label':'Account active'});
          return h('tr',{},h('td',{},h('b',{},account.display_name||account.email||'Account'),h('div',{class:'hint'},account.email||'')),
            h('td',{},account.role==='SUPER_ADMIN'?'Super Admin':accountRole),
            h('td',{},protectedAccount?'Protected':h('label',{},active,' Active')),
            h('td',{},protectedAccount?null:h('div',{class:'ops'},
              h('button',{class:'btn sm',onclick:async event=>{
                const button=event.currentTarget;button.disabled=true;error.textContent='';message.textContent='';
                try{await call({action:'update',id:account.id,role:accountRole.value,active:active.checked});message.textContent='Account updated.';await load()}
                catch(e){error.textContent=e.message;button.disabled=false}
              }},'Save changes'),
              h('button',{class:'btn sm danger',onclick:async event=>{
                if(!confirm(`Delete the ${account.role==='REPORTER'?'Reporter':'Editor'} account ${account.email}? This permanently removes the account and cannot be undone.`))return;
                const button=event.currentTarget;button.disabled=true;error.textContent='';message.textContent='';
                try{await call({action:'delete',id:account.id});message.textContent='Account deleted.';await load()}
                catch(e){error.textContent=e.message;button.disabled=false}
              }},'Delete account'))));
        })));
      rows.replaceChildren(accounts.length?table:h('p',{class:'empty'},'No accounts found.'));
    }catch(e){rows.replaceChildren();error.textContent=e.message}
  };
  const form=h('form',{class:'card',onsubmit:async event=>{
    event.preventDefault();error.textContent='';message.textContent='';
    const button=form.querySelector('button[type="submit"]');button.disabled=true;
    try{
      await call({action:'create',name:name.value,email:email.value,password:password.value,role:roleSelect.value});
      message.textContent='Account created. Share the email and password with the user securely.';
      form.reset();await load()
    }catch(e){error.textContent=e.message}
    finally{button.disabled=false}
  }},h('h2',{},'Create an account'),h('p',{class:'hint'},'Email is the login username. Set a password of at least 8 characters. Reporter sign-in uses the same email and password; 2-step verification is not required.'),
    h('div',{class:'row'},lab('accountName','Name (optional)',name),lab('accountEmail','Email / username',email)),
    h('div',{class:'row'},lab('accountPassword','Password',password),lab('accountRole','Role',roleSelect)),
    error,h('button',{class:'btn red',type:'submit'},'Create account'));
  root.append(h('div',{class:'head'},h('div',{},h('h1',{},'Accounts'),h('p',{},'Create Editor and Reporter accounts and manage their roles.')),),form,message,h('div',{class:'head'},h('h2',{},'Existing accounts'),h('button',{class:'btn',type:'button',onclick:load},'Refresh')),rows);
  await load();
  return root
}
/* ---------- Backend page ---------- */
function backend(){
  const rows=[['Sign-in, password reset, 2FA, sessions, login history','Supabase MFA, session management and authentication event storage'],['Reporter workflows','Reporter-specific submissions and review notifications'],['Media library','Search, rename, alt text, folders and safe delete-unused workflow'],['Comments moderation','Comment table, rate-limited public Edge Function and moderation queue'],['SEO, sitemap, robots.txt','Crawler-visible article metadata and generated SEO endpoints'],['Analytics and website views','Privacy-safe page-view Edge Function and real-data reports'],['Branding and website content settings','Logo, name, tagline, contact, legal pages, footer and copyright editing'],['Audit log, backups, restore','Admin audit-log viewer and host-specific backup/restore guidance'],['YouTube playlist import and description fetch','Server with YOUTUBE_API_KEY (YouTube Data API v3)']];
  return h('div',{},h('div',{class:'head'},h('div',{},h('h1',{},'Needs backend'),h('p',{},'These features are not fully implemented yet. This list distinguishes incomplete work from working admin screens.'))),
    h('div',{class:'tw card'},h('table',{},h('thead',{},h('tr',{},h('th',{},'Module'),h('th',{},'Requires'))),h('tbody',{},rows.map(r=>h('tr',{},h('td',{},r[0]),h('td',{},r[1])))))),
    h('p',{class:'hint'},'Implemented separately: homepage manager and social profile links. Full branding/content settings are still outstanding. Playlist import requires YOUTUBE_API_KEY. See docs/api-and-schema.md.'));
}
function search(q){
  const m=t=>(t||'').toLowerCase().includes(q.toLowerCase());
  const vs=AD.videos.list().filter(v=>m(v.title)),ss=AD.series.list().filter(s=>m(s.title)),tm=AD.team.list().filter(x=>m(x.name));
  const sec=(t,items)=>items.length?h('div',{class:'card'},h('h2',{},t),h('ul',{},items)):null;
  return h('div',{},h('div',{class:'head'},h('h1',{},'Search: '+q)),sec('Videos',vs.map(v=>h('li',{},h('a',{href:'#/videos/edit/'+v.id},v.title)))),sec('Series',ss.map(s=>h('li',{},h('a',{href:'#/series/edit/'+s.id},s.title)))),sec('Team',tm.map(x=>h('li',{},h('a',{href:'#/team'},x.name)))),
    vs.length+ss.length+tm.length?null:h('p',{class:'empty card'},'No results.'));
}

/* ---------- Router ---------- */
async function render(){
  if(!role)return;const [,path='overview',a,b]=location.hash.split('?')[0].split('/');const q=new URLSearchParams(location.hash.split('?')[1]||'').get('q')||'';
  const allowed=(NAV.find(n=>n[0]===path)||NAV[0])[2].includes(role)||path==='search';
  document.querySelectorAll('#menu a').forEach(l=>l.classList.toggle('on',l.dataset.k===path));
  const view=$('#view');let el;
  try{
    if(!allowed)el=h('p',{class:'empty card'},'This section is not available for the '+ROLES[role]+' role. (Preview only: the server must enforce this once it exists.)');
    else if(path==='search')el=search(q);
    else if(path==='news')el=a==='new'?newsForm():a==='edit'?newsForm(b):newsList(q);
    else if(path==='videos')el=a==='new'?videoForm():a==='edit'?videoForm(b):videos(q);
    else if(path==='series')el=a==='new'?seriesForm():a==='edit'?seriesForm(b):seriesList();
    else if(path==='team')el=await team();
    else if(path==='homepage')el=homepage();
    else if(path==='settings')el=settingsPage();
    else if(path==='accounts')el=await accountsPage();
    else if(path==='playlist')el=playlist();else if(path==='backend')el=backend();else el=overview();
  }catch(e){el=h('p',{class:'err card'},'Something went wrong loading this page: '+e.message)}
  view.replaceChildren(el);$('#side').classList.remove('open');
}
function enter(){
  $('#login').hidden=true;$('#app').hidden=false;$('#roleTag').textContent=ROLES[role];
  $('#menu').replaceChildren(...NAV.filter(n=>n[2].includes(role)).map(n=>h('a',{href:'#/'+n[0],'data-k':n[0]},n[1])));render();
}
const sb=()=>AD.mode==='supabase';
async function useSession(){
  const {data:{user}}=await AD.sb.auth.getUser();if(!user)return false;
  const {data:p}=await AD.sb.from('profiles').select('role,active').eq('id',user.id).maybeSingle();
  if(!p||!p.active||!ROLES[p.role]){await AD.sb.auth.signOut();$('#loginErr').textContent='This account has no admin access yet. Ask the Super Admin to assign a role.';return false}
  role=p.role;await AD.reload();enter();return true}
$('#loginForm').addEventListener('submit',async e=>{e.preventDefault();$('#loginErr').textContent='';
  if(sb()){const {error}=await AD.sb.auth.signInWithPassword({email:$('#em').value.trim(),password:$('#pw').value});
    if(error){$('#loginErr').textContent='Sign-in failed: '+error.message;return}
    $('#pw').value='';if(!location.hash)location.hash='#/overview';await useSession();return}
  role=$('#roleSel').value;sessionStorage.setItem('ad.role',role);if(!location.hash)location.hash='#/overview';enter()});
$('#forgot').addEventListener('click',async()=>{const em=$('#em').value.trim();if(!em){$('#loginErr').textContent='Enter your email first.';return}
  const {error}=await AD.sb.auth.resetPasswordForEmail(em,{redirectTo:location.origin+location.pathname});$('#loginErr').textContent=error?error.message:'If this email has an account, a reset link was sent.'});
$('#logout').addEventListener('click',async()=>{if(sb())await AD.sb.auth.signOut();sessionStorage.removeItem('ad.role');role=null;$('#app').hidden=true;$('#login').hidden=false});
$('#menuBtn').addEventListener('click',()=>$('#side').classList.toggle('open'));
$('#gsearch').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.value.trim())location.hash='#/search?q='+encodeURIComponent(e.target.value.trim())});
window.addEventListener('hashchange',render);
AD.onError=m=>toast(m,true);
AD.ready.then(async()=>{
  if(sb()){role=null;$('#rolePick').hidden=true;$('#localWarn').hidden=true;$('#cred').hidden=false;$('#banner').textContent='Connected to Supabase. Changes are saved to your project database.';
    AD.sb.auth.onAuthStateChange(async(ev)=>{if(ev==='PASSWORD_RECOVERY'){const np=prompt('Enter a new password (min 8 characters)');if(np&&np.length>=8){const {error}=await AD.sb.auth.updateUser({password:np});toast(error?error.message:'Password updated.',!!error)}}});
    if(!(await useSession()))$('#login').hidden=false;return}
  role?enter():$('#login').hidden=false});
})();
