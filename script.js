const menuButton=document.querySelector('.menu-toggle');
const nav=document.querySelector('.nav-links');
menuButton?.addEventListener('click',()=>{const open=nav.classList.toggle('open');menuButton.setAttribute('aria-expanded',String(open));});
nav?.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>{nav.classList.remove('open');menuButton?.setAttribute('aria-expanded','false');}));
document.querySelector('#year').textContent=new Date().getFullYear();
const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('visible');observer.unobserve(entry.target);}}),{threshold:.12});
document.querySelectorAll('.hero-copy,.section').forEach(el=>{el.classList.add('reveal');observer.observe(el);});
const art=document.querySelector('#heroArt');
if(art && matchMedia('(pointer:fine)').matches){art.addEventListener('pointermove',e=>{const r=art.getBoundingClientRect();const x=(e.clientX-r.left)/r.width-.5;const y=(e.clientY-r.top)/r.height-.5;const avatar=art.querySelector('.avatar');avatar.style.transform=`translate3d(${x*10}px,${y*8}px,60px) rotateY(${x*4}deg) rotateX(${-y*3}deg)`;});art.addEventListener('pointerleave',()=>{art.querySelector('.avatar').style.transform='translateZ(60px)';});}
