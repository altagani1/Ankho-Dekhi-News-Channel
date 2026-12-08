/* Public news: article page, latest list, breaking ticker. Body HTML is sanitised again before rendering. */
const renderPublicNews=()=>{
const AD=window.AD;if(!AD)return;
const h=(t,a={},...c)=>{const e=document.createElement(t);for(const[k,v]of Object.entries(a)){if(k==='class')e.className=v;else if(v!==false&&v!=null)e.setAttribute(k,v===true?'':v)}e.append(...c.flat().filter(x=>x!=null&&x!==false));return e};
const url=n=>'article.html?s='+encodeURIComponent(n.slug);
const date=n=>n.publishedAt?new Date(n.publishedAt).toLocaleDateString('hi-IN',{day:'numeric',month:'long',year:'numeric'}):'';
const card=n=>h('a',{class:'vcard',href:url(n)},n.heroImage?h('div',{class:'vthumb'},h('img',{src:n.heroImage,alt:'',loading:'lazy'})):null,h('div',{class:'vinfo'},h('small',{},n.category+(n.breaking?' · BREAKING':'')),h('h3',{},n.title),n.excerpt?h('p',{},n.excerpt):null,h('em',{},date(n))));
const source=Array.isArray(AD.publicCache?.news)?AD.publicCache.news:AD.news.list();
const live=(source||[]).filter(AD.isLive).sort((a,b)=>(b.publishedAt||'').localeCompare(a.publishedAt||'')),root=document.getElementById('nroot');
if(root&&root.dataset.npage==='list'){
  const category=root.dataset.category;
  const stories=category?live.filter(n=>n.category===category):live;
  root.replaceChildren(stories.length?h('div',{class:'vgrid'},stories.map(card)):h('p',{class:'vempty'},category?'इस सेक्शन में अभी कोई प्रकाशित खबर नहीं है।':'अभी कोई प्रकाशित खबर नहीं है।'));
}
for(const feed of document.querySelectorAll('[data-news-feed]')){
  const count=Number(feed.dataset.limit)||3;
  const stories=live.slice(0,count);
  if(feed.dataset.newsFeed==='headlines'){
    feed.replaceChildren(...(stories.length?stories.map((n,i)=>h('a',{class:'headline',href:url(n)},h('b',{},String(i+1).padStart(2,'0')),h('span',{},h('small',{},n.category),h('strong',{},n.title),n.excerpt?h('em',{},n.excerpt):null))):[h('p',{class:'vempty'},'अभी कोई खबर प्रकाशित नहीं है।')]));
  }else{
    feed.replaceChildren(...(stories.length?stories.map(card):[h('p',{class:'vempty'},'अभी कोई खबर प्रकाशित नहीं है।')]));
  }
}
if(root&&root.dataset.npage==='article'){
  const n=live.find(x=>x.slug===new URLSearchParams(location.search).get('s'));
  if(!n)root.replaceChildren(h('p',{class:'vempty'},'This article was not found or is not published.'));
  else{document.title=(n.seoTitle||n.title)+' | Ankho Dekhi';
    const meta=(k,v,p)=>{if(!v)return;const attr=p?'property':'name',selector='meta['+attr+'="'+k+'"]',m=document.head.querySelector(selector)||document.createElement('meta');m.setAttribute(attr,k);m.content=v;if(!m.isConnected)document.head.append(m)};
    meta('description',n.metaDescription||n.excerpt);meta('og:title',n.seoTitle||n.title,1);meta('og:description',n.metaDescription||n.excerpt,1);if(/^https:/.test(n.heroImage||''))meta('og:image',n.heroImage,1);
    const body=h('div',{class:'abody'});body.innerHTML=AD.sanitize(n.body);body.querySelectorAll('img').forEach(image=>{image.loading='lazy';image.decoding='async'});const sh=encodeURIComponent(location.href);
    root.replaceChildren(h('article',{class:'article'},h('small',{class:'acat'},n.category),h('h1',{},n.title),h('p',{class:'ameta'},[n.author,date(n)].filter(Boolean).join(' · ')),
      n.heroImage?h('img',{class:'ahero',src:n.heroImage,alt:'',fetchpriority:'high',decoding:'async'}):null,body,
      n.tags&&n.tags.length?h('p',{class:'ameta'},n.tags.map(t=>'#'+t).join('  ')):null,
      h('div',{class:'wshare'},h('span',{},'Share:'),h('a',{href:'https://www.facebook.com/sharer/sharer.php?u='+sh,target:'_blank',rel:'noopener'},'Facebook'),h('a',{href:'https://twitter.com/intent/tweet?url='+sh+'&text='+encodeURIComponent(n.title),target:'_blank',rel:'noopener'},'X / Twitter'),h('a',{href:'https://wa.me/?text='+encodeURIComponent(n.title+' '+location.href),target:'_blank',rel:'noopener'},'WhatsApp'))))}
}
const tk=document.querySelector('.ticker>div'),br=live.filter(n=>n.breaking).slice(0,5);
if(tk)tk.replaceChildren(...(br.length?br.flatMap((n,i)=>[i?' • ':null,h('a',{href:url(n)},n.title)].filter(Boolean)):[document.createTextNode('अभी कोई ब्रेकिंग खबर नहीं है।')]));
};
if(window.AD&&(window.AD.mode!=='supabase'||window.AD.publicCache?.news?.length))renderPublicNews();
const newsReady=window.AD&&(window.AD.newsReady||window.AD.ready);
Promise.resolve(newsReady).then(renderPublicNews);
