(()=>{
const panel=document.querySelector('.search-page');
if(!panel)return;
const input=panel.querySelector('input[type="search"]');
if(!input)return;
const make=(tag,attrs={},...children)=>{
  const el=document.createElement(tag);
  for(const [key,value] of Object.entries(attrs)){
    if(key==='class')el.className=value;
    else if(key.startsWith('on'))el.addEventListener(key.slice(2),value);
    else if(value!==false&&value!=null)el.setAttribute(key,value===true?'':value);
  }
  el.append(...children.flat().filter(Boolean));return el
};
input.id='siteSearchInput';input.name='q';input.setAttribute('aria-label','खबर या वीडियो खोजें');input.autocomplete='off';
const form=make('form',{class:'search-form',role:'search'});
input.parentNode.replaceChild(form,input);
form.append(input,make('button',{type:'submit','aria-label':'खोजें'},'खोजें'));
const status=make('p',{class:'search-status',role:'status','aria-live':'polite'});
const tools=make('div',{class:'search-tools','aria-label':'Search filters'});
const results=make('div',{class:'search-results','aria-live':'polite'});
panel.append(status,tools,results);
const filters=[['all','सभी'],['news','खबरें'],['video','वीडियो']];
let filter='all',sort='relevance',cached=[],request=0,timer;
const buttons=filters.map(([value,label])=>make('button',{type:'button',class:'search-filter'+(value===filter?' active':''),onclick:()=>{
  filter=value;buttons.forEach((button,index)=>button.classList.toggle('active',filters[index][0]===filter));draw()
}},label));
const sortBy=make('select',{'aria-label':'Search order'},make('option',{value:'relevance'},'सबसे प्रासंगिक'),make('option',{value:'latest'},'सबसे नई'));
sortBy.addEventListener('change',()=>{sort=sortBy.value;draw()});
tools.append(make('div',{class:'search-filter-list'},...buttons),sortBy);
const plain=text=>(text||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const date=value=>value?new Date(value).toLocaleDateString('hi-IN',{day:'numeric',month:'short',year:'numeric'}):'';
const localSearch=query=>{
  const words=query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const articles=window.AD.liveNews().map(item=>({
    kind:'news',id:item.id,title:item.title||'',summary:item.excerpt||'',image:item.heroImage||'',
    url:'article.html?s='+encodeURIComponent(item.slug||''),category:item.category||'',published_at:item.publishedAt||item.createdAt||'',
    text:[item.title,item.excerpt,item.body,item.category,...(item.tags||[])].map(plain).join(' ').toLocaleLowerCase()
  }));
  const videos=window.AD.videos.list().filter(window.AD.isLive).map(item=>({
    kind:'video',id:item.id,title:item.title||'',summary:item.description||'',image:item.thumbnailUrl||'https://i.ytimg.com/vi/'+item.youtubeVideoId+'/hqdefault.jpg',
    url:'watch.html?v='+encodeURIComponent(item.id),category:item.category||'',published_at:item.publishedAt||item.createdAt||'',
    text:[item.title,item.description,item.category,...(item.tags||[])].map(plain).join(' ').toLocaleLowerCase()
  }));
  return [...articles,...videos].flatMap(item=>{
    if(!words.every(word=>item.text.includes(word)))return[];
    const title=item.title.toLocaleLowerCase();
    item.rank=words.reduce((score,word)=>score+(title.includes(word)?3:0)+(item.text.includes(word)?1:0),0);
    return[item]
  })
};
function draw(){
  const found=cached.filter(item=>filter==='all'||item.kind===filter).sort((a,b)=>
    sort==='latest'?new Date(b.published_at||0)-new Date(a.published_at||0):(b.rank||0)-(a.rank||0));
  results.replaceChildren(...found.map(item=>{
    const thumb=make('div',{class:'search-result-thumb'});
    if(item.image){const img=make('img',{src:item.image,alt:'',loading:'lazy'});img.onerror=()=>img.remove();thumb.append(img)}
    if(item.kind==='video')thumb.append(make('span',{class:'search-play','aria-hidden':'true'},'▶'));
    const meta=[item.kind==='video'?'वीडियो':'खबर',item.category,date(item.published_at)].filter(Boolean).join(' · ');
    return make('a',{class:'search-result',href:item.url},thumb,make('div',{class:'search-result-copy'},
      make('small',{},meta),make('h2',{},item.title),item.summary?make('p',{},plain(item.summary).slice(0,240)):null))
  }));
  if(!found.length)status.textContent=cached.length?'इस फ़िल्टर में कोई नतीजा नहीं मिला।':'कोई नतीजा नहीं मिला। दूसरे शब्दों से खोजें।';
  else status.textContent=`${found.length} नतीजे`;
}
async function search(query){
  const current=++request;
  history.replaceState(null,'',location.pathname+(query?'?q='+encodeURIComponent(query):''));
  results.replaceChildren();cached=[];
  if(!query){status.textContent='खबर या वीडियो खोजने के लिए लिखना शुरू करें।';return}
  status.textContent='खोज रहे हैं…';
  try{
    await window.AD.ready;
    let rows;
    if(window.AD.mode==='supabase'){
      const {data,error}=await window.AD.sb.rpc('search_public_content',{search_query:query,result_kind:'all',max_results:100});
      if(error)throw error;
      rows=data||[];
    }else rows=localSearch(query);
    if(current!==request)return;
    cached=rows;draw()
  }catch(error){
    if(current!==request)return;
    status.textContent='खोज उपलब्ध नहीं है: '+(error.message||'कनेक्शन में समस्या हुई।');
    results.replaceChildren()
  }
}
form.addEventListener('submit',event=>{event.preventDefault();clearTimeout(timer);search(input.value.trim())});
input.addEventListener('input',()=>{
  clearTimeout(timer);
  const query=input.value.trim();
  timer=setTimeout(()=>search(query),220)
});
const initial=new URLSearchParams(location.search).get('q')||'';
input.value=initial;
window.AD?.ready?search(initial):Promise.resolve().then(()=>window.AD.ready).then(()=>search(initial)).catch(error=>{status.textContent='खोज शुरू नहीं हो सकी: '+error.message});
})();
