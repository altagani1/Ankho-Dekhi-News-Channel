/* Public video pages: All videos, Series, Series detail, Watch. Reads AD.* (local prototype adapter). Playback = official YouTube embed only. */
const renderPublicVideos=()=>{
const AD=window.AD,root=document.getElementById('vroot');
if(!AD||!root)return;
const page=root.dataset.vpage,q=new URLSearchParams(location.search);
const h=(t,a={},...c)=>{const e=document.createElement(t);for(const[k,v]of Object.entries(a)){if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else if(k==='class')e.className=v;else if(v!==false&&v!=null)e.setAttribute(k,v===true?'':v)}e.append(...c.flat().filter(x=>x!=null&&x!==false));return e};
const thumb=v=>v.thumbnailUrl||'https://i.ytimg.com/vi/'+v.youtubeVideoId+'/hqdefault.jpg';
const watchUrl=v=>'watch.html?v='+encodeURIComponent(v.id);
const vcard=(v,tag)=>h('a',{class:'vcard',href:watchUrl(v)},h('div',{class:'vthumb'},h('img',{src:thumb(v),alt:'',loading:'lazy'}),h('span',{'aria-hidden':'true'},'▶')),h('div',{class:'vinfo'},h('small',{},tag||v.category||''),h('h3',{},v.title)));
const videoRow=v=>h('a',{class:'video-row',href:watchUrl(v)},
  h('div',{class:'video-row-thumb'},h('img',{src:thumb(v),alt:'',loading:'lazy',decoding:'async'}),h('span',{'aria-hidden':'true'},'▶')),
  h('div',{class:'video-row-info'},h('small',{},v.category||'वीडियो न्यूज़'),h('h2',{},v.title),
    v.description?h('p',{},v.description):null,
    h('time',{},v.publishedAt?new Date(v.publishedAt).toLocaleDateString('hi-IN',{day:'numeric',month:'long',year:'numeric'}):'Ankho Dekhi')));
const scard=s=>{const last=s.eps[s.eps.length-1];return h('a',{class:'vcard',href:'series.html?s='+encodeURIComponent(s.slug)},
  h('div',{class:'vthumb'},h('img',{src:s.poster||thumb(s.eps[0]),alt:'',loading:'lazy'}),h('span',{'aria-hidden':'true'},'▶')),
  h('div',{class:'vinfo'},h('small',{},(s.category||'')+' · '+s.eps.length+' episode'+(s.eps.length>1?'s':'')),h('h3',{},s.title),s.description?h('p',{},s.description):null,h('em',{},'Latest: Ep '+(last.episodeNumber||s.eps.length)+' – '+last.title)))};
const msg=t=>root.replaceChildren(h('p',{class:'vempty'},t));
const section=(title,grid)=>h('section',{class:'vsec'},h('div',{class:'secttitle'},h('h2',{},title)),grid);

if(page==='home'){
  const source=Array.isArray(AD.publicCache?.videos)?AD.publicCache.videos:AD.videos.list();
  const vs=(source||[]).filter(v=>AD.isLive(v)&&v.showOnHomepage!==false).sort((a,b)=>(b.publishedAt||'').localeCompare(a.publishedAt||''));
  root.replaceChildren(vs.length?h('div',{class:'vgrid home-video-grid'},vs.map(v=>vcard(v))):h('p',{class:'vempty'},'अभी कोई वीडियो प्रकाशित नहीं है।'));
}
if(page==='videos'){
  const source=Array.isArray(AD.publicCache?.videos)?AD.publicCache.videos:AD.videos.list();
  const ss=AD.publicSeries(),vs=(source||[]).filter(AD.isLive).sort((a,b)=>(b.publishedAt||'').localeCompare(a.publishedAt||''));
  const sections=[section('सभी वीडियो',vs.length?h('div',{class:'video-list'},vs.map(videoRow)):h('p',{class:'vempty'},'अभी कोई वीडियो प्रकाशित नहीं है।')),
    ss.length?section('Video series',h('div',{class:'vgrid'},ss.map(scard))):null].filter(Boolean);
  root.replaceChildren(...(sections.length?sections:[h('p',{class:'vempty'},'अभी कोई वीडियो या सीरीज़ प्रकाशित नहीं है।')]));
}
if(page==='series'){
  const ss=AD.publicSeries(),s=ss.find(x=>x.slug===q.get('s'));
  if(q.get('s')&&!s)msg('This series was not found or is not published.');
  else if(s){document.title=s.title+' | Ankho Dekhi';
    root.replaceChildren(h('div',{class:'inner-head'},h('div',{},h('label',{},s.category||'SERIES'),h('h1',{},s.title),s.description?h('p',{},s.description):null),h('a',{class:'back',href:'series.html'},'← All series')),
      h('div',{class:'vgrid'},s.eps.map((v,i)=>vcard(v,'Episode '+(v.episodeNumber||i+1)))));}
  else root.replaceChildren(h('div',{class:'inner-head'},h('div',{},h('label',{},'VIDEO SERIES'),h('h1',{},'वीडियो सीरीज़'),h('p',{},'Episodes in order, like a TV show.')),h('a',{class:'back',href:'videos.html'},'← All videos')),
    ss.length?h('div',{class:'vgrid'},ss.map(scard)):h('p',{class:'vempty'},'No series have been published yet.'));
}
if(page==='watch'){
  const v=AD.videos.get(q.get('v'));
  if(!v||!AD.isLive(v))msg('This video was not found or is not published.');
  else{
    document.title=v.title+' | Ankho Dekhi';
    const s=v.seriesId?AD.publicSeries().find(x=>x.id===v.seriesId):null,eps=s?s.eps:[],i=eps.findIndex(e=>e.id===v.id),prev=eps[i-1],next=eps[i+1];
    const auto=q.get('auto')==='1',web=/^https?:$/.test(location.protocol);
    const player=h('div',{class:'player'});
    const autoBox=h('input',{type:'checkbox',id:'autoNext',checked:sessionStorage.getItem('ad.auto')==='1'||auto});
    autoBox.addEventListener('change',()=>sessionStorage.setItem('ad.auto',autoBox.checked?'1':'0'));
    const nb=(e,t)=>e?h('a',{class:'redbtn',href:watchUrl(e)},t):h('span',{class:'vbtn-off','aria-disabled':'true'},t);
    const share=encodeURIComponent(location.href);
    const side=s?h('aside',{class:'vlist'},h('h2',{},s.title),h('ol',{},eps.map((e,n)=>h('li',{class:e.id===v.id?'now':''},h('a',{href:watchUrl(e),'aria-current':e.id===v.id?'true':null},h('b',{},'Ep '+(e.episodeNumber||n+1)),h('span',{},e.title)))))):null;
    const activate=()=>{
      const src='https://www.youtube-nocookie.com/embed/'+v.youtubeVideoId+'?enablejsapi=1&rel=0&playsinline=1'+(auto?'&autoplay=1':'')+(web?'&origin='+encodeURIComponent(location.origin):'');
      player.replaceChildren(h('iframe',{id:'ytframe',src,title:v.title,allow:'accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen',allowfullscreen:true,referrerpolicy:'strict-origin-when-cross-origin'}));
      if(!next)return;
      const init=()=>{try{if(document.getElementById('ytframe'))new YT.Player('ytframe',{events:{onStateChange:e=>{if(e.data===0&&autoBox.checked)location.href=watchUrl(next)+'&auto=1'}}})}catch(x){}};
      if(window.YT&&YT.Player)init();
      else{
        const apiUrl='https://www.youtube.com/iframe_api',existing=document.querySelector('script[src="'+apiUrl+'"]');
        const previous=window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady=()=>{if(previous)previous();init()};
        if(!existing)document.head.append(h('script',{src:apiUrl,async:true}));
      }
    };
    if(auto)activate();
    else player.append(h('button',{class:'player-poster',type:'button','aria-label':'Play '+v.title,onclick:activate},
      h('img',{src:thumb(v),alt:'',fetchpriority:'high',decoding:'async'}),h('span',{'aria-hidden':'true'},'▶')));
    root.replaceChildren(h('div',{class:'watch'},h('div',{class:'wmain'},player,
      h('small',{},s?s.title+' · Episode '+(v.episodeNumber||i+1):(v.category||'')),h('h1',{},v.title),
      s?h('div',{class:'wnav'},nb(prev,'‹ Previous episode'),nb(next,'Next episode ›'),next?h('label',{class:'autonext'},autoBox,' Play next episode automatically'):null):null,
      v.description?h('p',{class:'wdesc'},v.description):null,
      h('div',{class:'wshare'},h('span',{},'Share:'),h('a',{href:'https://www.facebook.com/sharer/sharer.php?u='+share,target:'_blank',rel:'noopener'},'Facebook'),h('a',{href:'https://twitter.com/intent/tweet?url='+share+'&text='+encodeURIComponent(v.title),target:'_blank',rel:'noopener'},'X / Twitter'),h('a',{href:v.youtubeUrl,target:'_blank',rel:'noopener'},'Open on YouTube'))),side));
  }
}
};
const pageRoot=document.getElementById('vroot');
if(pageRoot?.dataset.vpage==='home'||pageRoot?.dataset.vpage==='videos'){
  if(pageRoot.dataset.vpage==='videos'&&window.AD?.mode==='supabase'&&!window.AD.publicCache?.videos?.length){
    const loading=document.createElement('p');loading.className='vempty';loading.textContent='वीडियो लोड हो रहे हैं…';pageRoot.replaceChildren(loading);
  }
  if(window.AD&&(window.AD.mode!=='supabase'||window.AD.publicCache?.videos?.length))renderPublicVideos();
  Promise.resolve(window.AD&&(window.AD.videosReady||window.AD.ready)).then(renderPublicVideos);
  if(pageRoot.dataset.vpage==='videos')Promise.resolve(window.AD&&window.AD.ready).then(renderPublicVideos);
}else Promise.resolve(window.AD&&window.AD.ready).then(renderPublicVideos);
