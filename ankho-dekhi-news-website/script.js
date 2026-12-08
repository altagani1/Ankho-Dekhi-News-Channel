(()=>{
 const now=new Date();
 const date=document.getElementById('date'); if(date) date.textContent=now.toLocaleDateString('hi-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
 const year=document.getElementById('year'); if(year) year.textContent=now.getFullYear();
 const hamb=document.getElementById('hamb'), nav=document.getElementById('nav'); if(hamb&&nav) hamb.addEventListener('click',()=>{const open=nav.classList.toggle('open');hamb.setAttribute('aria-expanded',String(open));});
 const searchBtn=document.getElementById('searchBtn'),headerSearch=document.querySelector('#search input');
 const openSearch=()=>{const q=headerSearch?.value.trim();location.href='search.html'+(q?'?q='+encodeURIComponent(q):'')};
 if(searchBtn)searchBtn.addEventListener('click',openSearch);
 if(headerSearch)headerSearch.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();openSearch()}});
 const loadScript=src=>new Promise((resolve,reject)=>{
   const script=document.createElement('script');script.src=src;script.onload=resolve;script.onerror=()=>reject(new Error('Could not load '+src));document.head.append(script);
 });
 const ensureDataLayer=()=>{
   if(window.AD)return Promise.resolve(window.AD.ready);
   return loadScript('assets/ad-data.js').then(()=>loadScript('assets/ad-config.js')).then(()=>loadScript('assets/ad-supabase.js')).then(()=>window.AD.ready);
 };
 const applySocialLinks=()=>{
   const setting=window.AD?.settings?.get('social_links');if(!Array.isArray(setting?.value))return;
   const icons={youtube:'youtube',facebook:'facebook',x:'x',twitter:'x',instagram:'instagram',tiktok:'tiktok',whatsapp:'whatsapp',telegram:'telegram',linkedin:'linkedin'};
   const domains={youtube:['youtube.com','youtu.be'],facebook:['facebook.com','fb.com'],x:['x.com','twitter.com'],instagram:['instagram.com'],tiktok:['tiktok.com'],whatsapp:['whatsapp.com','wa.me'],telegram:['telegram.org','t.me'],linkedin:['linkedin.com','lnkd.in']};
   document.querySelectorAll('.social-links').forEach(box=>{
     box.replaceChildren(...setting.value.flatMap(item=>{
       if(!item||typeof item.platform!=='string'||typeof item.url!=='string')return[];
       let url;try{url=new URL(item.url)}catch{return[]}
       if(url.protocol!=='https:')return[];
       const label=item.platform.trim(),title=typeof item.title==='string'&&item.title.trim()?item.title.trim():label;
       if(!label)return[];
       const key=label.toLowerCase().replace(/[^a-z]/g,'');
       const host=url.hostname.toLowerCase();
       const icon=icons[key]||Object.keys(icons).filter(name=>name.length>1).find(name=>key.includes(name))||
         Object.keys(domains).find(name=>domains[name].some(domain=>host===domain||host.endsWith('.'+domain)));
       const link=document.createElement('a');link.className='social-link '+(icon?'social-'+icon:'social-custom');link.href=url.href;link.target='_blank';link.rel='noopener noreferrer';
       const mark=document.createElement('span');mark.className='social-icon';
       if(icon){const image=document.createElement('img');image.src='assets/social-icons/'+icon+'.svg';image.alt='';image.onerror=()=>{mark.textContent=label.slice(0,1).toUpperCase()};mark.append(image)}
       else{mark.textContent='↗';mark.setAttribute('aria-hidden','true')}
       const copy=document.createElement('span');copy.className='social-copy';
       const platform=document.createElement('small');platform.textContent=label;
       const heading=document.createElement('strong');heading.textContent=title;
       const arrow=document.createElement('span');arrow.className='social-arrow';arrow.textContent='↗';arrow.setAttribute('aria-hidden','true');
       copy.append(platform,heading);link.append(mark,copy,arrow);return[link];
     }));
   });
 };
 ensureDataLayer().then(()=>{
   applySocialLinks();
   if(document.querySelector('.search-page'))return loadScript('assets/ad-search.js');
 }).catch(error=>console.error('Could not load website settings or search:',error));

 const initHomepage=()=>{
   const home=document.getElementById('home'),sections=window.AD?.homepage?.sections.list()||[];
   if(home&&sections.length){
     const config=new Map(sections.map(s=>[s.key,s]));
     const nodes=[...home.querySelectorAll(':scope > [data-home-section]')].map((node,index)=>({node,index,item:config.get(node.dataset.homeSection)}));
     nodes.forEach(({node,item})=>{if(item)node.hidden=!item.visible});
     nodes.sort((a,b)=>(a.item?.position??a.index+1)-(b.item?.position??b.index+1)||a.index-b.index);
     nodes.forEach(({node})=>home.append(node));
   }
   const slider=document.querySelector('[data-slider]');
   if(!slider)return;
   const configured=window.AD?.homepage?.slides.list().filter(s=>s.enabled).sort((a,b)=>a.position-b.position)||[];
   if(configured.length){
     const track=slider.querySelector('.banner-slides'),dotBox=slider.querySelector('.banner-dots');
     track.replaceChildren(...     configured.map((item,index)=>{
       const link=document.createElement('a');link.className='banner-slide';
       const href=item.link||'latest.html';
       if(/^(https?:\/\/|\/|[a-z0-9_-]+\.html(?:[?#]|$))/i.test(href))link.href=href;else link.href='latest.html';
       link.setAttribute('aria-label',item.title||'विशेष खबर');
       const image=document.createElement('img');image.src=item.image;image.alt=item.title||'Ankho Dekhi विशेष खबर';image.decoding='async';if(index===0)image.fetchPriority='high';else image.loading='lazy';link.append(image);return link;
     }));
     dotBox.replaceChildren(...configured.map((_,i)=>{const dot=document.createElement('button');dot.type='button';dot.setAttribute('aria-label','स्लाइड '+(i+1));return dot}));
   }
   const slides=[...slider.querySelectorAll('.banner-slide')],dots=[...slider.querySelectorAll('.banner-dots button')];
   if(!slides.length)return;
   const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
   let active=0,timer=null;
   const show=index=>{
     active=(index+slides.length)%slides.length;
     slides.forEach((slide,i)=>{slide.classList.toggle('is-active',i===active);slide.setAttribute('aria-hidden',String(i!==active));});
     dots.forEach((dot,i)=>{dot.classList.toggle('is-active',i===active);dot.setAttribute('aria-current',i===active?'true':'false');});
   };
   const stop=()=>{if(timer){clearInterval(timer);timer=null;}};
   const start=()=>{if(!reduced&&slides.length>1){stop();timer=setInterval(()=>show(active+1),5000);}};
   slider.querySelector('.prev').addEventListener('click',()=>{show(active-1);start();});
   slider.querySelector('.next').addEventListener('click',()=>{show(active+1);start();});
   dots.forEach((dot,i)=>dot.addEventListener('click',()=>{show(i);start();}));
   slider.addEventListener('mouseenter',stop);slider.addEventListener('mouseleave',start);
   slider.addEventListener('focusin',stop);slider.addEventListener('focusout',start);
   document.addEventListener('visibilitychange',()=>document.hidden?stop():start());
   show(0);start();
 };
 Promise.resolve(window.AD&&AD.ready).then(initHomepage);

 const buildTeamCard=(member,home=false)=>{
   const article=document.createElement('article');
   article.className=home?'team-person-card':'team-card';
   const photo=document.createElement('img');
   photo.src=member.photo||'assets/ankho-dekhi-logo.jpg';
   photo.alt=member.name||'Ankho Dekhi team member';
   photo.loading='lazy';photo.decoding='async';
   if(home){
     const info=document.createElement('div');info.className='team-person-info';
     const role=document.createElement('span');role.textContent=member.role||'TEAM MEMBER';
     const name=document.createElement('h3');name.textContent=member.name||'Team member';
     const bio=document.createElement('p');bio.textContent=member.bio||'';
     info.append(role,name,bio);article.append(photo,info);
   }else{
     const photoWrap=document.createElement('div');photoWrap.className='team-photo';photoWrap.append(photo);
     const info=document.createElement('div');info.className='team-info';
     const role=document.createElement('small');role.textContent=member.role||'TEAM MEMBER';
     const name=document.createElement('h2');name.textContent=member.name||'Team member';
     info.append(role,name);
     if(member.bio){const bio=document.createElement('p');bio.textContent=member.bio;info.append(bio)}
     article.append(photoWrap,info);
   }
   return article;
 };
 const loadTeam=async()=>{
   try{
     const response=await fetch('data/team.json',{cache:'no-store'});
     if(!response.ok)throw new Error('Team data unavailable');
     const data=await response.json();
     const managed=window.AD&&AD.teamPublic();
     const members=managed||(Array.isArray(data.team)?data.team:[]);
     const homeTrack=document.getElementById('homeTeamTrack');
     const homeMembers=members.filter(member=>!member.is_owner);
     if(homeTrack&&(homeMembers.length||managed)){homeTrack.replaceChildren(...homeMembers.map(member=>buildTeamCard(member,true)));}
     const owner=members.find(member=>member.is_owner);
     if(owner){
       const ownerPhoto=document.getElementById('homeOwnerPhoto');
       const ownerName=document.getElementById('homeOwnerName');
       const ownerRole=document.getElementById('homeOwnerRole');
       if(ownerPhoto){ownerPhoto.src=owner.photo||'assets/channel-portrait.jpg';ownerPhoto.alt=owner.name||'Ankho Dekhi founder';ownerPhoto.loading='lazy';ownerPhoto.decoding='async'}
       if(ownerName)ownerName.textContent=owner.name||'Er. Quosar Alam';
       if(ownerRole)ownerRole.textContent=owner.role||'Founder / Owner — Ankho Dekhi';
     }
     const directory=document.getElementById('teamGrid');
     if(directory&&(members.length||managed)){directory.replaceChildren(...members.map(member=>buildTeamCard(member,false)));}
   }catch(error){
     const managed=window.AD&&AD.teamPublic();
     if(managed){const t=document.getElementById('homeTeamTrack'),d=document.getElementById('teamGrid');if(t)t.replaceChildren(...managed.filter(m=>!m.is_owner).map(m=>buildTeamCard(m,true)));if(d)d.replaceChildren(...managed.map(m=>buildTeamCard(m,false)));}
   }/* Otherwise keep the built-in cards as a graceful offline fallback. */
   initTeamCarousel();
 };
 const initTeamCarousel=()=>{
   const teamCarousel=document.querySelector('[data-team-carousel]');
   if(!teamCarousel)return;
   const track=teamCarousel.querySelector('.team-track');
   const cards=[...track.querySelectorAll('.team-person-card')];
   const dotsWrap=document.getElementById('homeTeamDots');
   const prev=teamCarousel.querySelector('.team-prev');
   const next=teamCarousel.querySelector('.team-next');
   if(!cards.length)return;
   if(dotsWrap){
     dotsWrap.replaceChildren(...cards.map((card,i)=>{
       const dot=document.createElement('button');dot.type='button';dot.setAttribute('aria-label',`टीम सदस्य ${i+1}`);return dot;
     }));
   }
   const dots=[...(dotsWrap?dotsWrap.querySelectorAll('button'):[])];
   const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
   let current=0,timer=null;
   const maxIndex=()=>Math.max(0,cards.length-1);
   const update=()=>{
     current=Math.min(current,maxIndex());
     const first=cards[0];
     if(first){const gap=parseFloat(getComputedStyle(track).gap)||0;track.style.transform=`translateX(${-current*(first.getBoundingClientRect().width+gap)}px)`;}
     dots.forEach((dot,i)=>{dot.classList.toggle('is-active',i===current);dot.setAttribute('aria-current',i===current?'true':'false');});
     if(prev)prev.disabled=current===0;
     if(next)next.disabled=current>=maxIndex();
   };
   const stop=()=>{if(timer){clearInterval(timer);timer=null;}};
   const start=()=>{stop();if(!reduced&&maxIndex()>0)timer=setInterval(()=>{current=current>=maxIndex()?0:current+1;update();},4200);};
   prev?.addEventListener('click',()=>{current=current<=0?maxIndex():current-1;update();start();});
   next?.addEventListener('click',()=>{current=current>=maxIndex()?0:current+1;update();start();});
   dots.forEach((dot,i)=>dot.addEventListener('click',()=>{current=i;update();start();}));
   teamCarousel.addEventListener('mouseenter',stop);teamCarousel.addEventListener('mouseleave',start);
   teamCarousel.addEventListener('focusin',stop);teamCarousel.addEventListener('focusout',start);
   window.addEventListener('resize',()=>{update();start();});
   document.addEventListener('visibilitychange',()=>document.hidden?stop():start());
   update();start();
 };
 Promise.resolve(window.AD&&AD.ready).then(loadTeam);
})();
