const menuButton = document.querySelector('.menu-toggle');
const nav = document.querySelector('.nav-links');

menuButton?.addEventListener('click', () => {
  const isOpen = nav.classList.toggle('open');
  menuButton.setAttribute('aria-expanded', String(isOpen));
  menuButton.setAttribute('aria-label', isOpen ? 'Close navigation' : 'Open navigation');
});

nav?.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
  nav.classList.remove('open');
  menuButton?.setAttribute('aria-expanded', 'false');
}));

const year = document.querySelector('#year');
if (year) year.textContent = new Date().getFullYear();

// Reveal sections as they enter the viewport.
const revealItems = document.querySelectorAll('.reveal, .hero-copy');
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  revealItems.forEach(item => observer.observe(item));
} else {
  revealItems.forEach(item => item.classList.add('visible'));
}

// Give the avatar a gentle 3D parallax response on desktop.
const stage = document.querySelector('#portraitStage');
const avatar = document.querySelector('.avatar-main');
if (stage && avatar && window.matchMedia('(pointer:fine)').matches) {
  stage.addEventListener('pointermove', event => {
    const rect = stage.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    avatar.style.transform = `translate3d(${x * 18}px, ${y * 12}px, 45px) rotateY(${x * 8}deg) rotateX(${-y * 5}deg)`;
  });
  stage.addEventListener('pointerleave', () => {
    avatar.style.transform = 'translateZ(45px)';
  });
}

// Keep the active navigation marker in sync with the visible section.
const sections = [...document.querySelectorAll('main section[id]')];
if ('IntersectionObserver' in window) {
  const navObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        nav?.querySelectorAll('a').forEach(a => a.classList.toggle('active', a.getAttribute('href') === `#${entry.target.id}`));
      }
    });
  }, { rootMargin: '-35% 0px -55% 0px' });
  sections.forEach(section => navObserver.observe(section));
}


// V4 — Real Three.js holographic Earth. If WebGL/CDN is unavailable,
// the existing animated holographic rings remain as a graceful fallback.
(() => {
  const canvas = document.querySelector('#earthCanvas');
  const host = document.querySelector('#threeGlobeWrap');
  if (!canvas || !host || !window.THREE) {
    if (host) host.classList.add('globe-fallback');
    return;
  }

  let renderer, scene, camera, earth, frameId;
  let pointerDown = false, lastX = 0, lastY = 0;
  let targetRotY = 0, targetRotX = 0;
  const THREE = window.THREE;

  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
    camera.position.z = 4.5;

    const ambient = new THREE.AmbientLight(0x8acfff, 1.25);
    scene.add(ambient);
    const keyLight = new THREE.PointLight(0x9cddff, 2.8, 12);
    keyLight.position.set(2.8, 2.2, 3.5);
    scene.add(keyLight);
    const rimLight = new THREE.PointLight(0x167dff, 2.2, 10);
    rimLight.position.set(-3, -1, -2);
    scene.add(rimLight);

    const group = new THREE.Group();
    scene.add(group);

    // Procedural map texture: ocean + stylized continent silhouettes.
    const mapCanvas = document.createElement('canvas');
    mapCanvas.width = 1024; mapCanvas.height = 512;
    const ctx = mapCanvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#174f79'); grad.addColorStop(.5, '#0b3158'); grad.addColorStop(1, '#06172d');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 1024, 512);
    ctx.fillStyle = '#80d9ff';
    const continents = [
      [[95,105],[145,70],[205,82],[232,125],[210,165],[180,178],[160,230],[126,213],[112,165]],
      [[205,245],[240,270],[254,330],[230,395],[208,365],[190,300]],
      [[425,95],[475,68],[530,82],[555,125],[535,164],[492,160],[470,205],[440,172]],
      [[485,225],[540,202],[600,224],[635,280],[612,330],[570,365],[535,340],[515,290]],
      [[665,100],[705,75],[750,92],[765,125],[738,150],[695,145]],
      [[780,265],[835,240],[885,270],[900,320],[860,350],[820,325]]
    ];
    continents.forEach(poly => {
      ctx.beginPath(); poly.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));
      ctx.closePath(); ctx.fill();
    });
    ctx.globalAlpha = .22; ctx.strokeStyle = '#b9edff'; ctx.lineWidth = 1;
    for(let x=0;x<=1024;x+=64){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,512);ctx.stroke();}
    for(let y=0;y<=512;y+=64){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(1024,y);ctx.stroke();}
    ctx.globalAlpha = 1;

    const texture = new THREE.CanvasTexture(mapCanvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sphereGeo = new THREE.SphereGeometry(1, 96, 64);
    const sphereMat = new THREE.MeshPhongMaterial({
      map: texture, color: 0x9bdfff, shininess: 48,
      specular: new THREE.Color(0x8ddcff), emissive: new THREE.Color(0x062746), emissiveIntensity: .55
    });
    earth = new THREE.Mesh(sphereGeo, sphereMat);
    group.add(earth);

    const wire = new THREE.Mesh(
      new THREE.SphereGeometry(1.012, 36, 24),
      new THREE.MeshBasicMaterial({ color: 0x70d7ff, wireframe: true, transparent: true, opacity: .13 })
    );
    group.add(wire);

    const atmosphere = new THREE.Mesh(
      new THREE.SphereGeometry(1.075, 64, 48),
      new THREE.MeshBasicMaterial({ color: 0x48bfff, transparent: true, opacity: .085, side: THREE.BackSide })
    );
    group.add(atmosphere);

    const starGeo = new THREE.BufferGeometry();
    const starPositions = [];
    for(let i=0;i<650;i++){
      const radius = 1.7 + Math.random()*1.8;
      const theta = Math.random()*Math.PI*2;
      const phi = Math.acos(2*Math.random()-1);
      starPositions.push(radius*Math.sin(phi)*Math.cos(theta), radius*Math.cos(phi), radius*Math.sin(phi)*Math.sin(theta));
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPositions,3));
    const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({color:0x9bdfff,size:.012,transparent:true,opacity:.7}));
    scene.add(stars);

    const ringMaterial = new THREE.MeshBasicMaterial({color:0x6bcfff,transparent:true,opacity:.48,side:THREE.DoubleSide});
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.32,.003,8,180),ringMaterial);
    ring.rotation.x = Math.PI*.38; ring.rotation.y = -.25; group.add(ring);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.42,.002,8,180),new THREE.MeshBasicMaterial({color:0x398eff,transparent:true,opacity:.35,side:THREE.DoubleSide}));
    ring2.rotation.x = Math.PI*.62; ring2.rotation.y = .45; group.add(ring2);

    const resize = () => {
      const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w/h;
      camera.updateProjectionMatrix();
    };
    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);

    canvas.addEventListener('pointerdown', e => {
      pointerDown = true; lastX = e.clientX; lastY = e.clientY;
      canvas.setPointerCapture?.(e.pointerId);
    });
    canvas.addEventListener('pointermove', e => {
      if(!pointerDown) return;
      const dx = e.clientX-lastX, dy = e.clientY-lastY;
      targetRotY += dx*.008; targetRotX += dy*.006;
      targetRotX = Math.max(-.8, Math.min(.8,targetRotX));
      lastX=e.clientX; lastY=e.clientY;
    });
    const stopDrag = () => { pointerDown=false; };
    canvas.addEventListener('pointerup',stopDrag);
    canvas.addEventListener('pointercancel',stopDrag);
    canvas.addEventListener('lostpointercapture',stopDrag);

    const clock = new THREE.Clock();
    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      if(!pointerDown) targetRotY += .0018;
      group.rotation.y += (targetRotY-group.rotation.y)*.045;
      group.rotation.x += (targetRotX-group.rotation.x)*.045;
      stars.rotation.y = t*.012;
      ring.rotation.z = t*.08;
      ring2.rotation.z = -t*.055;
      renderer.render(scene,camera);
    };
    animate();

    window.addEventListener('beforeunload', () => {
      cancelAnimationFrame(frameId); resizeObserver.disconnect();
      renderer.dispose(); texture.dispose(); sphereGeo.dispose(); sphereMat.dispose();
    }, { once: true });
  } catch (err) {
    console.warn('3D globe initialization failed; retaining CSS hologram fallback.', err);
    canvas.style.display = 'none';
    host.classList.add('globe-fallback');
  }
})();


// V5 — subtle ambient starfield across the whole experience.
(() => {
  const canvas = document.querySelector('#starfield');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let width = 0, height = 0, stars = [], raf = 0;
  const countFor = w => Math.min(190, Math.max(75, Math.floor(w / 7)));

  function resize(){
    const dpr = Math.min(window.devicePixelRatio || 1, 1.7);
    width = window.innerWidth; height = window.innerHeight;
    canvas.width = Math.floor(width*dpr);
    canvas.height = Math.floor(height*dpr);
    canvas.style.width = width+'px'; canvas.style.height = height+'px';
    ctx.setTransform(dpr,0,0,dpr,0,0);
    stars = Array.from({length:countFor(width)},()=>({
      x:Math.random()*width,y:Math.random()*height,
      r:Math.random()*1.15+.25,
      a:Math.random()*.55+.18,
      phase:Math.random()*Math.PI*2,
      speed:Math.random()*.012+.003,
      drift:(Math.random()-.5)*.08
    }));
    draw(0);
  }
  function draw(time){
    ctx.clearRect(0,0,width,height);
    for(const s of stars){
      const twinkle = reduceMotion ? .85 : .55 + .45*Math.sin(time*s.speed+s.phase);
      const alpha = s.a*twinkle;
      ctx.beginPath();
      ctx.fillStyle=`rgba(170,220,255,${alpha})`;
      ctx.shadowBlur=s.r>1?10:5;
      ctx.shadowColor='rgba(85,180,255,.7)';
      ctx.arc(s.x,s.y,s.r,0,Math.PI*2);
      ctx.fill();
      if(!reduceMotion){s.y-=.025;s.x+=s.drift;if(s.y< -3)s.y=height+3;if(s.x< -3)s.x=width+3;if(s.x>width+3)s.x=-3;}
    }
    ctx.shadowBlur=0;
    if(!reduceMotion) raf=requestAnimationFrame(draw);
  }
  resize();
  window.addEventListener('resize',()=>{cancelAnimationFrame(raf);resize();if(!reduceMotion)raf=requestAnimationFrame(draw);},{passive:true});
  if(!reduceMotion) raf=requestAnimationFrame(draw);
})();


/* V6 ULTRA MAX — live HUD, scroll telemetry and subtle parallax. */
(() => {
  const progress = document.querySelector('#v6-progress');
  const clock = document.querySelector('#v6-clock');
  const cursor = document.querySelector('#v6-cursor');
  const finePointer = window.matchMedia('(pointer:fine)').matches;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const updateClock = () => {
    if (!clock) return;
    clock.textContent = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit',
      second: '2-digit', hour12: false
    }).format(new Date());
  };
  updateClock();
  window.setInterval(updateClock, 1000);

  const updateProgress = () => {
    if (!progress) return;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const amount = max > 0 ? (window.scrollY / max) * 100 : 0;
    progress.style.width = `${Math.min(100, Math.max(0, amount))}%`;
  };
  updateProgress();
  window.addEventListener('scroll', updateProgress, { passive: true });
  window.addEventListener('resize', updateProgress, { passive: true });

  if (finePointer && cursor && !reduceMotion) {
    window.addEventListener('pointermove', event => {
      cursor.style.left = `${event.clientX}px`;
      cursor.style.top = `${event.clientY}px`;
    }, { passive: true });
    document.querySelectorAll('a,button,.skill-card,.project-row').forEach(el => {
      el.addEventListener('pointerenter', () => {
        cursor.style.width = '34px'; cursor.style.height = '34px';
        cursor.style.borderColor = '#b7f4ff';
      });
      el.addEventListener('pointerleave', () => {
        cursor.style.width = '18px'; cursor.style.height = '18px';
        cursor.style.borderColor = '#8deaff99';
      });
    });
  }

  const world = document.querySelector('.holo-world');
  const crosshair = document.querySelector('.v6-crosshair');
  if (world && crosshair && finePointer && !reduceMotion) {
    world.addEventListener('pointermove', event => {
      const rect = world.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - .5;
      const y = (event.clientY - rect.top) / rect.height - .5;
      crosshair.style.transform =
        `translate(calc(-50% + ${x * 12}px), calc(-50% + ${y * 10}px)) rotate(${x * 8}deg)`;
    });
    world.addEventListener('pointerleave', () => {
      crosshair.style.transform = 'translate(-50%,-50%) rotate(-20deg)';
    });
  }
})();
