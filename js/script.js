(function(){
  var pro=document.getElementById('pro'),cr=document.getElementById('creative'),btn=document.getElementById('flip'),
      body=document.body,root=document.documentElement,busy=false,
      reduce=matchMedia('(prefers-reduced-motion: reduce)').matches,
      BG={pro:[5,9,20],cr:[4,16,22]},IM={},TX=null,GW=0,GH=0,W={},PI=Math.PI;

  /* ====== YOUR CERTIFICATE LINKS ======
     Paste each certificate's web address between the quotes.
     Leave '' empty if a certificate has no link: the plate will just flip.
     Right now they point to PDFs sitting in the same folder as index.html. */
    var CERT_LINKS={
    nptel:'NPTEL%20certificate.pdf',
    mongodb:'mongoDb.pdf',
    google:'googleAi.pdf',
    anthropic:'AI_fluency.pdf',
    internship:''   /* add later, e.g. 'internship-certificate.pdf' */
  };


  /* split text so the real page can dissolve in word by word */
  document.querySelectorAll('[data-split]').forEach(function(el){
    var txt=el.textContent.trim(),chars=el.dataset.split==='chars',parts=chars?txt.split(''):txt.split(/(\s+)/);
    el.setAttribute('aria-label',txt);
    el.innerHTML=parts.map(function(p){
      if(!p.trim())return '<span class="w" aria-hidden="true" style="--d:0"> </span>';
      return '<span class="w" aria-hidden="true" style="--d:'+Math.round(Math.random()*450)+'">'+p+'</span>';
    }).join('');
  });

  /* ================= 3D helpers ================= */
  function clamp(v,a,b){return Math.max(a,Math.min(b,v))}
  function tex(img){var t=new THREE.Texture(img);t.needsUpdate=true;return t}
  function label(w,h,draw){var c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);var t=new THREE.CanvasTexture(c);t.anisotropy=4;return t}
  function fit(x,txt,maxW,size,tpl){x.font=tpl.replace('#',size);while(x.measureText(txt).width>maxW&&size>12){size-=2;x.font=tpl.replace('#',size)}}
  function hex(n){return '#'+('000000'+n.toString(16)).slice(-6)}
  function glowTex(){
    var c=document.createElement('canvas');c.width=c.height=64;var x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.35,'rgba(255,255,255,.35)');g.addColorStop(1,'rgba(255,255,255,0)');
    x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);
  }
  function plane(w,h,map,extra){return new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial(Object.assign({map:map,transparent:true},extra||{})))}
  function blank(){return label(2,2,function(x){x.fillStyle='#0a1a40';x.fillRect(0,0,2,2)})}
  function frame(w,h,col){
    var a=w/2+.12,b=h/2+.12,l=.5,p=[];
    [[1,1],[-1,1],[1,-1],[-1,-1]].forEach(function(s){p.push(s[0]*a,s[1]*b,0,s[0]*(a-l),s[1]*b,0,s[0]*a,s[1]*b,0,s[0]*a,s[1]*(b-l),0)});
    var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(p),3));
    return new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:col}));
  }

  /* one 3D world: stations along a tunnel, a camera that flies through them, picking, dragging, hover */
  function mk(world,N){
    var S={world:world,N:N,p:0,t:0,mx:0,my:0,lx:0,ly:0,y0:0,lw:0,moved:0,time:0,items:[],anch:[],upd:[],grab:null,hover:null,GAP:16,
           stn:[].slice.call(world.querySelectorAll('.stn')),bgp:world.querySelector('.bgp'),fx:null};
    var r=S.r=new THREE.WebGLRenderer({canvas:world.querySelector('.gl'),antialias:true,alpha:true});
    r.setPixelRatio(Math.min(devicePixelRatio,2));
    S.sc=new THREE.Scene();S.cam=new THREE.PerspectiveCamera(50,1,.1,150);
    for(var i=0;i<N;i++){var a=new THREE.Group();a.position.z=-i*S.GAP;S.sc.add(a);S.anch.push(a)}
    function size(){r.setSize(innerWidth,innerHeight,false);S.cam.aspect=innerWidth/innerHeight;S.cam.updateProjectionMatrix();
      S.wide=innerWidth>900;S.ox=S.wide?2.7:0;S.oy=S.wide?0:1.7;S.k=S.wide?1:.7}
    size();addEventListener('resize',size);

    var nav=document.createElement('nav');nav.className='dots';nav.setAttribute('aria-label','Sections');
    for(i=0;i<N;i++){(function(i){var b=document.createElement('button');b.type='button';b.setAttribute('aria-label','Section '+(i+1));b.onclick=function(){S.go(i)};nav.appendChild(b)})(i)}
    world.appendChild(nav);S.dots=[].slice.call(nav.children);
    S.go=function(i){S.t=clamp(i,0,N-1)};

    S.item=function(st,g,meshes,o){
      var it=Object.assign({st:st,g:g,meshes:meshes,hov:0,h:false,kind:'rot'},o||{});
      meshes.forEach(function(m){m.userData.it=it});S.anch[st].add(g);S.items.push(it);return it;
    };
    var ray=new THREE.Raycaster(),v=new THREE.Vector2(),pl=new THREE.Plane(new THREE.Vector3(0,0,1),0),pt=new THREE.Vector3();
    function setRay(e){v.set(e.clientX/innerWidth*2-1,-(e.clientY/innerHeight*2-1));ray.setFromCamera(v,S.cam)}
    function pick(e){
      setRay(e);var ms=[];S.items.forEach(function(it){if(Math.abs(S.p-it.st)<.5)ms.push.apply(ms,it.meshes)});
      var h=ray.intersectObjects(ms,false)[0];return h?h.object.userData.it:null;
    }
    S.ptOn=function(e,zw){setRay(e);pl.constant=-zw;return ray.ray.intersectPlane(pl,pt)?pt.clone():null};
    var skip='a,button,.box';
    world.addEventListener('wheel',function(e){e.preventDefault();if(busy||Date.now()-S.lw<800||Math.abs(e.deltaY)<8)return;S.lw=Date.now();S.go(S.t+(e.deltaY>0?1:-1))},{passive:false});
    world.addEventListener('pointerdown',function(e){
      S.y0=e.clientY;S.moved=0;S.lx=e.clientX;S.ly=e.clientY;
      if(busy||e.target.closest(skip))return;
      var it=pick(e);if(it){S.grab=it;if(it.down)it.down(e,S)}
    });
    addEventListener('pointermove',function(e){
      S.mx=e.clientX/innerWidth*2-1;S.my=-(e.clientY/innerHeight*2-1);
      if(!world.classList.contains('active'))return;
      var dx=e.clientX-S.lx,dy=e.clientY-S.ly;S.lx=e.clientX;S.ly=e.clientY;
      if(S.grab){S.moved+=Math.abs(dx)+Math.abs(dy);if(S.grab.drag)S.grab.drag(dx,dy,e,S)}
      else if(!busy&&e.pointerType!=='touch'){
        var h=e.target.closest&&e.target.closest(skip)?null:pick(e);
        if(h!==S.hover){if(S.hover)S.hover.h=false;if(h)h.h=true;S.hover=h;world.style.cursor=h?(h.cur||'grab'):''}
      }
    });
    addEventListener('pointerup',function(e){
      if(!world.classList.contains('active'))return;
      var it=S.grab;S.grab=null;
      if(it){if(it.up)it.up(S);if(S.moved<5&&it.click)it.click(S);return}
      if(e.pointerType==='touch'&&Math.abs(e.clientY-S.y0)>60)S.go(S.t+(e.clientY<S.y0?1:-1));
    });
    addEventListener('keydown',function(e){
      if(!world.classList.contains('active')||busy)return;
      if(e.key==='ArrowDown'||e.key==='PageDown'){S.go(S.t+1);e.preventDefault()}
      else if(e.key==='ArrowUp'||e.key==='PageUp'){S.go(S.t-1);e.preventDefault()}
    });

    S.tick=function(dt){
      S.time+=dt;S.p+=(S.t-S.p)*Math.min(1,dt*3);
      var c=S.cam,z=9-S.p*S.GAP;c.position.set(S.mx*.7,S.my*.45,z);c.lookAt(S.mx*.5,S.my*.3,z-12);
      S.anch.forEach(function(a){a.position.x=S.ox;a.position.y=S.oy;a.scale.setScalar(S.k)});
      S.stn.forEach(function(el,i){var d=Math.abs(S.p-i);el.style.opacity=Math.max(0,1-d*2.4);el.classList.toggle('on',d<.45)});
      S.dots.forEach(function(b,i){b.classList.toggle('on',i===S.t)});
      S.items.forEach(function(it){it.hov+=((it.h?1:0)-it.hov)*Math.min(1,dt*8);if(it.upd)it.upd(dt,S.time)});
      S.upd.forEach(function(f){f(dt,S.time)});
      if(S.bgp)S.bgp.style.opacity=Math.max(0,1-S.p*1.5);
      S.r.render(S.sc,S.cam);
    };
    S.reset=function(){S.p=S.t=0;S.tick(0)};
    return S;
  }

  function dust(S,col,n,up){
    var p=new Float32Array(n*3),sd=new Float32Array(n),i;
    for(i=0;i<n;i++){p[i*3]=(Math.random()-.5)*28;p[i*3+1]=Math.random()*12-3.4;p[i*3+2]=10-Math.random()*(S.N*S.GAP+14);sd[i]=.4+Math.random()}
    var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));
    var m=new THREE.PointsMaterial({size:.09,map:glowTex(),color:col,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false});S.sc.add(new THREE.Points(g,m));
    S.upd.push(function(dt){for(var i=0;i<n;i++){p[i*3+1]+=dt*up*sd[i];if(p[i*3+1]>8.6)p[i*3+1]=-3.4}g.attributes.position.needsUpdate=true});
    return m;
  }
  function gates(S,sides,c1,c2){
    var gs=[];
    for(var i=0;i<S.N-1;i++){
      var a=new THREE.Mesh(new THREE.RingGeometry(5,5.18,sides,1),new THREE.MeshBasicMaterial({color:c1,side:THREE.DoubleSide})),
          b=new THREE.Mesh(new THREE.RingGeometry(4.1,4.2,sides,1),new THREE.MeshBasicMaterial({color:c2,side:THREE.DoubleSide}));
      a.position.z=b.position.z=-(i+.5)*S.GAP;S.sc.add(a,b);gs.push([a,b]);
    }
    S.upd.push(function(dt,t){gs.forEach(function(g,i){g[0].rotation.z=t*.25+i;g[1].rotation.z=-t*.4-i})});
    return gs;
  }
  var VERT='varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
  var NOISE='float h(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}'+
  'float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);'+
  'return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),'+
  'mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}'+
  'float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n3(p);p*=2.03;a*=.5;}return s;}';

  /* a picture you can grab and tilt; shared by both hero stations */
  function tiltable(S,it,g,tx,ty){
    it.drag=function(dx,dy){g.rotation.y+=dx*.01;g.rotation.x=clamp(g.rotation.x+dy*.008,-.6,.6)};
    var base=it.upd;
    it.upd=function(dt,t){
      if(S.grab!==it){g.rotation.y+=(S.mx*tx-g.rotation.y)*.05;g.rotation.x+=(-S.my*ty-g.rotation.x)*.05}
      g.position.y=Math.sin(t*1.2)*.08;if(base)base(dt,t);
    };
  }

  /* ================= SIDE 1: THE LAB ================= */
  function buildPro(S){
    var sc=S.sc;sc.fog=new THREE.Fog(0x050914,14,70);S.r.setClearColor(0x000000,0);
    sc.add(new THREE.AmbientLight(0x6f9cff,.9));
    var pl=new THREE.PointLight(0x7fb4ff,1.6,40);sc.add(pl);S.upd.push(function(){pl.position.set(0,3,S.cam.position.z+2)});
    var grid=new THREE.GridHelper(240,120,0x2f66ff,0x16306e);grid.position.set(0,-3.4,-40);grid.material.transparent=true;grid.material.opacity=.4;sc.add(grid);
    dust(S,0x8fb4ff,700,.25);gates(S,6,0x3d7bff,0x8fd0ff);
    var ph=IM.pro,photo=ph?tex(ph):blank();

    /* 1: student dossier card (real photo on it). Drag it, click to flip. */
    var front=label(1024,640,function(x,w,h){
      var gd=x.createLinearGradient(0,0,w,h);gd.addColorStop(0,'#0d2058');gd.addColorStop(1,'#050914');x.fillStyle=gd;x.fillRect(0,0,w,h);
      x.strokeStyle='#5b8cff';x.lineWidth=8;x.strokeRect(10,10,w-20,h-20);
      x.fillStyle='#8fb4ff';x.font='600 30px Karla, sans-serif';x.fillText('S T U D E N T   D O S S I E R',50,72);
      if(ph){x.save();x.beginPath();x.arc(190,330,128,0,7);x.clip();var sd=Math.min(ph.naturalWidth,ph.naturalHeight);
        x.drawImage(ph,(ph.naturalWidth-sd)/2,(ph.naturalHeight-sd)*.1,sd,sd,62,202,256,256);x.restore()}
      x.strokeStyle='#8fd0ff';x.lineWidth=4;x.beginPath();x.arc(190,330,132,0,7);x.stroke();
      x.fillStyle='#fff';x.font='400 96px Anton, Impact, sans-serif';x.fillText('GUGANESH K',360,290);
      x.fillStyle='#cfe0ff';x.font='600 36px Karla, sans-serif';x.fillText('B.Tech · Information Technology',360,355);
      x.font='400 32px Karla, sans-serif';x.fillText('Velammal Engineering College',360,408);x.fillText('2023 — 2027   ·   CGPA 7.1 / 10',360,455);
      for(var i=0;i<60;i++){x.fillStyle='rgba(143,180,255,'+(.3+Math.random()*.5)+')';x.fillRect(50+i*15,540,4+Math.random()*7,50)}
    });
    var back=label(1024,640,function(x,w,h){
      var gd=x.createLinearGradient(0,0,w,h);gd.addColorStop(0,'#1b1203');gd.addColorStop(1,'#050914');x.fillStyle=gd;x.fillRect(0,0,w,h);
      x.strokeStyle='#ffc857';x.lineWidth=8;x.strokeRect(10,10,w-20,h-20);x.textAlign='center';
      x.fillStyle='#ffc857';x.font='600 34px Karla, sans-serif';x.fillText('S T O R I E S  ·  C O M I C S  ·  A R C H I V E S',w/2,200);
      x.fillStyle='#fff';x.font='400 130px Anton, Impact, sans-serif';x.fillText('BUILDER',w/2,350);x.fillText('OF WORLDS',w/2,480);
    });
    var edge=new THREE.MeshStandardMaterial({color:0x0a1430,metalness:.7,roughness:.4});
    var card=new THREE.Mesh(new THREE.BoxGeometry(3.6,2.25,.06),[edge,edge,edge,edge,new THREE.MeshBasicMaterial({map:front}),new THREE.MeshBasicMaterial({map:back})]);
    var g1=new THREE.Group();g1.add(card,new THREE.LineSegments(new THREE.EdgesGeometry(card.geometry),new THREE.LineBasicMaterial({color:0x8fd0ff})));
    var i1=S.item(1,g1,[card],{ry:0});
    i1.drag=function(dx,dy){g1.rotation.y+=dx*.012;g1.rotation.x=clamp(g1.rotation.x+dy*.008,-.6,.6)};
    i1.up=function(){i1.ry=Math.round(g1.rotation.y/PI)*PI};
    i1.click=function(){i1.ry+=PI};
    i1.upd=function(dt,t){if(S.grab!==i1){g1.rotation.y+=(i1.ry-g1.rotation.y)*.08;g1.rotation.x+=(-S.my*.15-g1.rotation.x)*.05}g1.position.y=Math.sin(t*1.1)*.1};

    /* 2: skill modules you can grab and throw */
    var sk=[['Java',0],['Python',0],['HTML',1],['CSS',1],['VS Code',2],['GitHub',2],['Canva',2],['AI workflows',3],['Publishing',3]],
        cols=[0x39d0ff,0x5b8cff,0xffc857,0xc6a8ff],
        pos=[[-1.7,1.3,0],[0,1.5,.4],[1.7,1.2,-.2],[-1.9,-.1,.3],[-.2,0,-.5],[1.5,-.05,.5],[-1.4,-1.4,0],[.2,-1.5,.3],[1.8,-1.3,-.3]];
    sk.forEach(function(s,i){
      var col=cols[s[1]],lbl=label(256,256,function(x,w,h){
        x.fillStyle='#0a1430';x.fillRect(0,0,w,h);x.strokeStyle=hex(col);x.lineWidth=10;x.strokeRect(8,8,w-16,h-16);
        x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';
        var ws=s[0].length>8&&s[0].indexOf(' ')>0?s[0].split(' '):[s[0]];
        ws.forEach(function(t,j){fit(x,t,200,ws.length>1?52:64,'600 #px Karla, sans-serif');x.fillText(t,w/2,h/2+(j-(ws.length-1)/2)*60)});
      });
      var mat=new THREE.MeshStandardMaterial({map:lbl,emissive:col,emissiveIntensity:.15,roughness:.4,metalness:.3}),
          bx=new THREE.Mesh(new THREE.BoxGeometry(.95,.95,.95),mat),g=new THREE.Group();
      g.add(bx,new THREE.LineSegments(new THREE.EdgesGeometry(bx.geometry),new THREE.LineBasicMaterial({color:col})));
      g.position.set(pos[i][0]*1.05,pos[i][1]*1.05,pos[i][2]);
      var it=S.item(2,g,[bx],{kind:'move',home:g.position.clone(),v:new THREE.Vector3(),prev:g.position.clone(),dragging:false,pop:0});
      it.down=function(){it.dragging=true;it.v.set(0,0,0)};
      it.drag=function(dx,dy,e){var q=S.ptOn(e,S.anch[2].position.z);if(q){var l=S.anch[2].worldToLocal(q);
        l.x=clamp(l.x,-3.4,3.4);l.y=clamp(l.y,-2.8,2.8);l.z=it.home.z;g.position.lerp(l,.6)}};
      it.up=function(){it.dragging=false};
      it.click=function(){it.pop=1};
      it.upd=function(dt,t){
        if(it.dragging)it.v.copy(g.position).sub(it.prev).divideScalar(Math.max(dt,.001)).clampLength(0,14);
        else{it.v.addScaledVector(it.home.clone().sub(g.position),18*dt);it.v.multiplyScalar(Math.pow(.04,dt));g.position.addScaledVector(it.v,dt)}
        it.prev.copy(g.position);it.pop*=.9;g.scale.setScalar(1+it.hov*.14+it.pop*.3);
        mat.emissiveIntensity=.15+it.hov*.6+it.pop*.8;g.rotation.y+=dt*.35;g.rotation.x=Math.sin(t*.8+i)*.12;
      };
    });

    /* 3: certification plates that flip to "verified" */
    var cert=[['NPTEL','Cloud Computing',CERT_LINKS.nptel],['MongoDB','MongoDB Basics for students',CERT_LINKS.mongodb],['Google','Google AI Essentials',CERT_LINKS.google],['Anthropic','AI Fluency: Framework & Foundation',CERT_LINKS.anthropic],['Apollo Computer Education','Internship: Python & AI',CERT_LINKS.internship]];
    cert.forEach(function(c,i){
      var f=label(1024,256,function(x,w,h){
        var gd=x.createLinearGradient(0,0,w,0);gd.addColorStop(0,'#0c1c4a');gd.addColorStop(1,'#050914');x.fillStyle=gd;x.fillRect(0,0,w,h);
        x.strokeStyle='#5b8cff';x.lineWidth=6;x.strokeRect(6,6,w-12,h-12);x.textBaseline='middle';
        x.fillStyle='#8fb4ff';x.font='600 34px Karla, sans-serif';x.fillText(c[0].toUpperCase(),48,70);
        x.fillStyle='#fff';fit(x,c[1],w-96,70,'400 #px Anton, Impact, sans-serif');x.fillText(c[1],48,160);
      }),b=label(1024,256,function(x,w,h){
        x.fillStyle='#1b1203';x.fillRect(0,0,w,h);x.strokeStyle='#ffc857';x.lineWidth=6;x.strokeRect(6,6,w-12,h-12);
        x.textAlign='center';x.textBaseline='middle';x.fillStyle='#ffc857';x.font='400 90px Anton, Impact, sans-serif';x.fillText(c[2]?'✓ VERIFIED':'COMING SOON',w/2,c[2]?96:h/2);
        if(c[2]){x.fillStyle='#fff';x.font='600 40px Karla, sans-serif';x.fillText('CLICK TO VIEW CERTIFICATE  ▸',w/2,190)}
      });
      var e=new THREE.MeshStandardMaterial({color:0x0a1430,metalness:.7,roughness:.4}),
          m=new THREE.Mesh(new THREE.BoxGeometry(3.4,.85,.06),[e,e,e,e,new THREE.MeshBasicMaterial({map:f}),new THREE.MeshBasicMaterial({map:b})]),
          g=new THREE.Group();g.add(m,new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry),new THREE.LineBasicMaterial({color:0x5b8cff})));
      g.position.y=1.9-i*.95;
      var it=S.item(3,g,[m],{kind:'click',cur:'pointer',ang:0,lock:false});
      it.click=function(){if(c[2]&&(!touchOnly||it.lock)){window.open(c[2],'_blank','noopener');return}it.lock=!it.lock};
      it.upd=function(dt){it.ang+=(((it.h||it.lock)?PI:0)-it.ang)*.12;g.rotation.y=it.ang;g.position.z=it.hov*.35};
    });

        /* 4: projects as floating windows. Click one to open the live site. */
      /* 4: projects as floating windows. Click one to open the live site. */
    var proj=[
      ['Earth in Real Time','Internship  ·  Python  ·  Flask  ·  APIs','https://earth-in-real-time-1.onrender.com/',0x6ee7a8],
      ['ZENON FICTIONAL UNIVERSE','Web publishing  ·  GitHub Pages  ·  SEO','https://iamguganesh.github.io/ZENON-website/',0xc6a8ff],
      ['ZENON Comic Platform','Firebase Auth  ·  Razorpay  ·  GitHub Pages','https://iamguganesh.github.io/ZENON-ARCHIVE-COMICS/',0xffc857],
      ['Gaming Universe','Game portal  ·  2D & 3D games  ·  SEO','https://iamguganesh.github.io/gaming-portal/',0x39d0ff],
      ['This Portfolio','Three.js  ·  WebGL  ·  JavaScript','',0x5b8cff]
    ];

    proj.forEach(function(p,i){
      var f=label(1024,320,function(x,w,h){
        var gd=x.createLinearGradient(0,0,w,0);gd.addColorStop(0,'#0c1c4a');gd.addColorStop(1,'#050914');x.fillStyle=gd;x.fillRect(0,0,w,h);
        x.strokeStyle=hex(p[3]);x.lineWidth=6;x.strokeRect(6,6,w-12,h-12);
        x.fillStyle=hex(p[3]);[0,1,2].forEach(function(d){x.beginPath();x.arc(48+d*34,48,10,0,7);x.fill()});
        x.textBaseline='middle';x.fillStyle='#fff';fit(x,p[0],w-96,84,'400 #px Anton, Impact, sans-serif');x.fillText(p[0],48,150);
        x.fillStyle='#8fb4ff';fit(x,p[1],w-96,38,'600 #px Karla, sans-serif');x.fillText(p[1],48,225);
        if(p[2]){x.fillStyle=hex(p[3]);x.font='600 30px Karla, sans-serif';x.fillText('CLICK TO OPEN  ▸',48,280)}
      });
      var e=new THREE.MeshStandardMaterial({color:0x0a1430,metalness:.7,roughness:.4}),
          m=new THREE.Mesh(new THREE.BoxGeometry(3.4,1.06,.06),[e,e,e,e,new THREE.MeshBasicMaterial({map:f}),e]),
          g=new THREE.Group();
      g.add(m,new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry),new THREE.LineBasicMaterial({color:p[3]})));
      g.position.y=1.9-i*.95;g.scale.setScalar(.8);
      var it=S.item(4,g,[m],{cur:p[2]?'pointer':'grab'});
      it.click=function(){if(p[2])window.open(p[2],'_blank','noopener')};
      it.upd=function(dt,t){g.position.z=it.hov*.4;g.position.x=Math.sin(t*.8+i)*.08;g.rotation.y=Math.sin(t*.6+i)*.06};
    });

    /* 4: contact envelope. Hover to open it, click to write to me. */
    var envF=label(1024,672,function(x,w,h){
      var gd=x.createLinearGradient(0,0,w,h);gd.addColorStop(0,'#0d2058');gd.addColorStop(1,'#050914');x.fillStyle=gd;x.fillRect(0,0,w,h);
      x.strokeStyle='rgba(143,208,255,.55)';x.lineWidth=5;x.beginPath();x.moveTo(0,h);x.lineTo(w/2,h*.46);x.lineTo(w,h);x.stroke();
      x.textAlign='center';x.fillStyle='#8fd0ff';x.font='600 32px Karla, sans-serif';x.fillText('G U G A N E S H   K',w/2,h-38);
    });
    var letter=label(1024,622,function(x,w,h){
      x.fillStyle='#f4ead2';x.fillRect(0,0,w,h);x.strokeStyle='#c9b88a';x.lineWidth=6;x.strokeRect(14,14,w-28,h-28);
      x.textAlign='center';x.textBaseline='middle';
      x.fillStyle='#0a1430';x.font='400 170px Anton, Impact, sans-serif';x.fillText('SAY HELLO.',w/2,150);
      x.fillStyle='#173a8a';fit(x,'guganeshkumar528@gmail.com',900,46,'600 #px Karla, sans-serif');x.fillText('guganeshkumar528@gmail.com',w/2,290);
      x.fillStyle='#3a4a6a';x.font='400 36px Karla, sans-serif';x.fillText('I speak Tamil and English.',w/2,360);
      x.fillStyle='#b8860b';x.font='600 36px Karla, sans-serif';x.fillText('CLICK TO WRITE  ▸',w/2,440);
    });
    var eBack=new THREE.Mesh(new THREE.PlaneGeometry(3.2,2.1),new THREE.MeshBasicMaterial({color:0x07102a,side:THREE.DoubleSide})),
        eLet=new THREE.Mesh(new THREE.PlaneGeometry(2.8,1.7),new THREE.MeshBasicMaterial({map:letter,side:THREE.DoubleSide})),
        eFront=new THREE.Mesh(new THREE.PlaneGeometry(3.2,2.1),new THREE.MeshBasicMaterial({map:envF})),
        hinge=new THREE.Group(),fs=new THREE.Shape();
    fs.moveTo(-1.6,0);fs.lineTo(1.6,0);fs.lineTo(0,-1.15);fs.closePath();
    var flap=new THREE.Mesh(new THREE.ShapeGeometry(fs),new THREE.MeshBasicMaterial({color:0x123070,side:THREE.DoubleSide})),
        seal=new THREE.Mesh(new THREE.CircleGeometry(.17,32),new THREE.MeshBasicMaterial({color:0xffc857}));
    eBack.position.z=-.04;eFront.position.z=.03;seal.position.set(0,-.72,.005);
    flap.add(seal,new THREE.LineSegments(new THREE.EdgesGeometry(flap.geometry),new THREE.LineBasicMaterial({color:0x8fd0ff})));
    hinge.position.set(0,1.05,.05);hinge.add(flap);
    var env=new THREE.Group();
    env.add(eBack,eLet,eFront,hinge,new THREE.LineSegments(new THREE.EdgesGeometry(eFront.geometry),new THREE.LineBasicMaterial({color:0x8fd0ff})));
    var touchOnly=matchMedia('(hover: none)').matches;
    var ie=S.item(6,env,[eFront,flap,eBack,eLet],{cur:'pointer',o:0,lock:false});
    ie.click=function(){
      if(touchOnly&&!ie.lock){ie.lock=true;return}   /* on a phone: first tap opens, second tap writes */
      location.href='mailto:guganeshkumar528@gmail.com';
    };
    ie.upd=function(dt,t){
      ie.o+=(((ie.h||ie.lock)?1:0)-ie.o)*Math.min(1,dt*6);
      hinge.rotation.x=ie.o*PI*.96;eLet.position.y=clamp((ie.o-.35)/.65,0,1)*1.5;
      env.rotation.y+=(S.mx*.35-env.rotation.y)*.05;env.rotation.x+=(-S.my*.2-env.rotation.x)*.05;
      env.position.y=-.3+Math.sin(t*1.1)*.08;
    };
    var cap=plane(4.4,.6,label(1024,140,function(x,w,h){x.textAlign='center';x.textBaseline='middle';x.fillStyle='#8fd0ff';x.font='600 44px Karla, sans-serif';x.fillText('HOVER TO OPEN  ·  CLICK TO WRITE',w/2,h/2)}));
    cap.position.set(0,-2.3,0);S.anch[6].add(cap);
    [['GitHub','https://github.com/iamguganesh',-2.3,0xffc857],['LinkedIn','https://www.linkedin.com/in/guganesh-kumar',2.3,0x39d0ff]].forEach(function(o){
      var orb=new THREE.Mesh(new THREE.IcosahedronGeometry(.42,1),new THREE.MeshBasicMaterial({color:o[3],wireframe:true})),g=new THREE.Group();
      var lb=plane(1.8,.4,label(512,112,function(x,w,h){x.textAlign='center';x.textBaseline='middle';x.fillStyle=hex(o[3]);x.font='600 56px Karla, sans-serif';x.fillText(o[0],w/2,h/2)}));
      lb.position.y=-.75;g.add(orb,lb);g.position.set(o[2],2.1,.3);
      var it=S.item(6,g,[orb],{cur:'pointer'});
      it.click=function(){window.open(o[1],'_blank','noopener')};
      it.upd=function(dt,t){orb.rotation.y+=dt*(.6+it.hov*3);orb.rotation.x+=dt*.3;g.scale.setScalar(1+it.hov*.25);g.position.y=2.1+Math.sin(t*1.3+o[2])*.1};
    });
  }

  /* ================= SIDE 2: THE FORGE ================= */
  /* ================= SIDE 2: THE SCREENING ROOM (cinematic teal + orange) ================= */
  function buildCr(S){
    var sc=S.sc;sc.fog=new THREE.Fog(0x04101a,12,60);S.r.setClearColor(0x000000,0);
    var glow=glowTex();
    function spot(z){var x=(Math.random()-.5)*24,k=Math.round(-z/S.GAP),dz=Math.abs(z+k*S.GAP);if(dz<3.5&&x>-1&&x<6.5)x=-(Math.abs(x)+7);return x}

    /* teal night sky with a warm orange glow low on the horizon */
    var SU={uTime:{value:0}};
    var sky=new THREE.Mesh(new THREE.SphereGeometry(100,32,16),new THREE.ShaderMaterial({uniforms:SU,side:THREE.BackSide,depthWrite:false,
      vertexShader:'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:NOISE+'uniform float uTime;varying vec3 vD;void main(){vec3 top=vec3(.016,.063,.086),mid=vec3(.03,.16,.2);'+
      'float y=vD.y*.5+.5;vec3 c=mix(mid*.7,top,smoothstep(.35,.9,y));'+
      'c+=vec3(.02,.1,.12)*fbm(vD*3.+vec3(uTime*.02,0.,0.))*.4;'+
      'c+=vec3(1.,.45,.12)*pow(max(dot(vD,normalize(vec3(.5,-.12,-1.))),0.),6.)*.55;gl_FragColor=vec4(c,1.);}'}));
    sky.renderOrder=-10;sc.add(sky);

    /* soft light shafts through the haze, and slow floating dust */
    var shaftTex=label(64,256,function(x,w,h){
      var g=x.createLinearGradient(0,0,w,0);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.5,'rgba(255,255,255,1)');g.addColorStop(1,'rgba(255,255,255,0)');
      x.fillStyle=g;x.fillRect(0,0,w,h);x.globalCompositeOperation='destination-in';
      var v=x.createLinearGradient(0,0,0,h);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(.5,'rgba(0,0,0,1)');v.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=v;x.fillRect(0,0,w,h);
    }),shafts=[];
    for(var i=0;i<9;i++){
      var sz=3-Math.random()*(S.N*S.GAP),sm=plane(1.4+Math.random()*1.6,18,shaftTex,{color:i%3?0x7fd6e6:0xffa860,blending:THREE.AdditiveBlending,depthWrite:false,opacity:.07});
      sm.position.set(spot(sz),3,sz);sm.rotation.z=.35+Math.random()*.2;sm.userData={x0:sm.position.x,ph:Math.random()*6,o:.05+Math.random()*.05};sc.add(sm);shafts.push(sm);
    }
    dust(S,0xffc08a,300,.12);

    /* the two projects as cinematic posters: big, clear title, hover to open */
    function poster(t1,t2,tag,credits,hover,acc){
  return label(1024,1536,function(x,w,h){
    var g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#0b2b38');g.addColorStop(.55,'#06141b');g.addColorStop(1,'#020a0e');x.fillStyle=g;x.fillRect(0,0,w,h);
    var r=x.createRadialGradient(w/2,h*.3,20,w/2,h*.3,560);r.addColorStop(0,'rgba('+acc+',.6)');r.addColorStop(1,'rgba('+acc+',0)');x.fillStyle=r;x.fillRect(0,0,w,h);
    /* stars: same pattern every time for one project, different between projects */
    var s=t2.length*7919+t1.length;function rnd(){s=(s*16807)%2147483647;return s/2147483647}
    for(var i=0;i<90;i++){x.fillStyle='rgba(255,255,255,'+(.2+rnd()*.6)+')';x.fillRect(rnd()*w,rnd()*h,1+rnd()*2.5,1+rnd()*2.5)}
    x.strokeStyle='rgba('+acc+',.8)';x.lineWidth=6;x.strokeRect(28,28,w-56,h-56);
    x.textAlign='center';x.textBaseline='middle';
    x.fillStyle='#ffe2c2';x.font='600 34px Karla, sans-serif';x.fillText('A   G U G A N E S H   K   P R O D U C T I O N',w/2,110);
    if(IM.logo)x.drawImage(IM.logo,w/2-140,160,280,280);
    x.shadowColor='rgba(0,0,0,.65)';x.shadowBlur=30;x.fillStyle='#fff';
    fit(x,t1,820,260,'400 #px Anton, Impact, sans-serif');x.fillText(t1,w/2,590);
    fit(x,t2,860,120,'400 #px Anton, Impact, sans-serif');x.fillText(t2,w/2,760);x.shadowBlur=0;
    x.fillStyle='#ffe2c2';fit(x,tag,860,46,'italic 400 #px Karla, sans-serif');x.fillText(tag,w/2,930);
    x.fillStyle='#8fd6e6';fit(x,credits,880,32,'600 #px Karla, sans-serif');x.fillText(credits,w/2,1290);
    if(hover){x.fillStyle='rgb('+acc+')';x.fillRect(120,1370,w-240,96);x.fillStyle='#0a0a0a';x.font='400 56px Anton, Impact, sans-serif';x.fillText('OPEN THE LIVE SITE  ▸',w/2,1420)}
    else{x.fillStyle='rgba('+acc+',.95)';x.font='600 36px Karla, sans-serif';x.fillText('N O W   S H O W I N G   ·   O N L I N E',w/2,1420)}
  });
}

    var works=[['ZENON','FICTIONAL UNIVERSE','The primary home for my books and characters.','PUBLISHED BOOKS  ·  CHARACTERS  ·  NEW RELEASES SOON','https://iamguganesh.github.io/ZENON-website/','170,120,255'],
              ['ZENON','ARCHIVE COMICS','Read the comic online. 4 chapters free.','COMIC VISUALS  ·  FIREBASE LOGIN  ·  RAZORPAY PAYMENTS','https://iamguganesh.github.io/ZENON-ARCHIVE-COMICS/','255,140,50'],
              ['ZENON','GAMING UNIVERSE','Every game I make, in one place.','2D & 3D GAMES  ·  ONE PORTAL  ·  GOOGLE INDEXED','https://iamguganesh.github.io/gaming-portal/','60,220,200']];
    works.forEach(function(wk,k){
      var tA=poster(wk[0],wk[1],wk[2],wk[3],false,wk[5]),tB=poster(wk[0],wk[1],wk[2],wk[3],true,wk[5]),
          pm=new THREE.Mesh(new THREE.PlaneGeometry(2.7,4.05),new THREE.MeshBasicMaterial({map:tA})),
          back=new THREE.Mesh(new THREE.BoxGeometry(2.85,4.2,.1),new THREE.MeshBasicMaterial({color:0x0a1a20}));
      pm.position.z=.06;
      var edges=new THREE.LineSegments(new THREE.EdgesGeometry(back.geometry),new THREE.LineBasicMaterial({color:0xff9a4a})),
          beam=new THREE.Mesh(new THREE.ConeGeometry(2.6,10,32,1,true),new THREE.MeshBasicMaterial({color:0x9fe6f2,transparent:true,opacity:.07,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending})),
          halo=plane(9,9,glow,{color:0xff7a1a,blending:THREE.AdditiveBlending,depthWrite:false,opacity:.28});
      beam.position.y=3.2;halo.position.z=-1;
      var g=new THREE.Group();g.add(back,pm,edges);S.anch[k+1].add(halo,beam);
      var it=S.item(k+1,g,[pm,back],{cur:'pointer'});
      it.drag=function(dx,dy){g.rotation.y=clamp(g.rotation.y+dx*.012,-1.2,1.2);g.rotation.x=clamp(g.rotation.x+dy*.008,-.3,.3)};
      it.click=function(){window.open(wk[4],'_blank','noopener')};
      it.upd=function(dt,t){
        if(S.grab!==it){g.rotation.y+=(S.mx*.25-g.rotation.y)*.05;g.rotation.x+=(-S.my*.1-g.rotation.x)*.05}
        pm.material.map=it.h?tB:tA;g.scale.setScalar(1+it.hov*.04);g.position.y=Math.sin(t*1.1+k)*.08;
        halo.material.opacity=.25+it.hov*.3;beam.material.opacity=.06+it.hov*.05;
      };
    });

    var lavaEl=S.world.querySelector('.lava'),touchEl=null;
    S.upd.push(function(dt,t){
      SU.uTime.value=t;sky.position.copy(S.cam.position);
      shafts.forEach(function(m){m.material.opacity=m.userData.o*(.7+.3*Math.sin(t*.4+m.userData.ph));m.position.x=m.userData.x0+Math.sin(t*.15+m.userData.ph)*.6});
      var lo=clamp(S.p*1.5,0,1);
      if(lavaEl)lavaEl.style.opacity=lo;
      touchEl=touchEl||S.world.querySelector('.touch');if(touchEl)touchEl.style.opacity=lo;
    });
  }

  /* ================= touch-sensor effect: blue cells light up where you touch ================= */
  function touchfx(world,warm){
    var c=document.createElement('canvas');c.className='touch';c.setAttribute('aria-hidden','true');
    world.insertBefore(c,world.querySelector('.stn'));
    var x=c.getContext('2d'),CS=26,cols,rows,cells,w,h,rip=[],down=false,px=0,py=0,
        col=warm?'255,120,30':'80,170,255',hi=warm?'255,220,140':'200,235,255';
    function size(){w=c.width=innerWidth;h=c.height=innerHeight;cols=Math.ceil(w/CS);rows=Math.ceil(h/CS);cells=new Float32Array(cols*rows)}
    size();addEventListener('resize',size);
    function lit(X,Y,R,str){
      var cx=X/CS|0,cy=Y/CS|0,n=Math.ceil(R/CS);
      for(var j=-n;j<=n;j++)for(var i=-n;i<=n;i++){
        var gx=cx+i,gy=cy+j;if(gx<0||gy<0||gx>=cols||gy>=rows)continue;
        var d=Math.hypot((gx+.5)*CS-X,(gy+.5)*CS-Y);
        if(d<R){var v=(1-d/R)*str,k=gy*cols+gx;if(v>cells[k])cells[k]=v}
      }
    }
    addEventListener('pointerdown',function(e){
      if(!world.classList.contains('active'))return;
      down=true;px=e.clientX;py=e.clientY;lit(px,py,130,1);rip.push({x:px,y:py,r:6,a:1});
    });
    addEventListener('pointermove',function(e){
      if(!world.classList.contains('active'))return;
      px=e.clientX;py=e.clientY;lit(px,py,down?110:70,down?.9:.4);
    });
    addEventListener('pointerup',function(){down=false});
    addEventListener('pointercancel',function(){down=false});
    return function(dt){
      if(down)lit(px,py,120,1);
      x.clearRect(0,0,w,h);x.globalCompositeOperation='lighter';
      var s=CS*.62;
      for(var k=0;k<cells.length;k++){
        var v=cells[k];if(v<.02){cells[k]=0;continue}
        x.fillStyle='rgba('+col+','+Math.min(1,v*.9)+')';
        x.fillRect((k%cols)*CS+(CS-s)/2,((k/cols)|0)*CS+(CS-s)/2,s,s);cells[k]=v*.93;
      }
      for(var i=rip.length-1;i>=0;i--){
        var r=rip[i];r.r+=dt*420;r.a-=dt*1.1;if(r.a<=0){rip.splice(i,1);continue}
        x.lineWidth=2;x.strokeStyle='rgba('+hi+','+r.a+')';x.beginPath();x.arc(r.x,r.y,r.r,0,6.3);x.stroke();
        x.strokeStyle='rgba('+col+','+r.a*.6+')';x.beginPath();x.arc(r.x,r.y,r.r*.6,0,6.3);x.stroke();
      }
    };
  }

  /* ================= PAGE -> PARTICLES -> PAGE ================= */
  function grid(){var cell=Math.max(3,Math.sqrt(innerWidth*innerHeight/90000));GW=Math.ceil(innerWidth/cell);GH=Math.ceil(innerHeight/cell)}
  function cover(c,img,x,y,w,h,py){
    var s=Math.max(w/img.naturalWidth,h/img.naturalHeight),sw=w/s,sh=h/s;
    c.drawImage(img,(img.naturalWidth-sw)/2,(img.naturalHeight-sh)*py,sw,sh,x,y,w,h);
  }
  function rr(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}

  /* snapshot = the live 3D scene + the text that is showing, read as pixels */
  function snapshot(key,entering){
    grid();
    var S=W[key],world=key==='pro'?pro:cr,iw=innerWidth,ih=innerHeight,k=GW/iw,cv=document.createElement('canvas');
    cv.width=GW;cv.height=GH;var x=cv.getContext('2d');x.scale(k,k);
    x.fillStyle='rgb('+BG[key]+')';x.fillRect(0,0,iw,ih);
    if(entering)S.reset();else S.tick(0);
    x.drawImage(S.r.domElement,0,0,iw,ih);
    var im=key==='pro'?IM.pro:IM.cr,op=Math.max(0,1-S.p*1.5);
    if(key==='cr'&&op>.02){
      x.save();x.globalCompositeOperation='screen';x.globalAlpha=op;
      var bl=x.createRadialGradient(iw*.52,ih*.5,0,iw*.52,ih*.5,Math.max(iw,ih)*.5);
      bl.addColorStop(0,'rgba(255,150,60,.55)');bl.addColorStop(.45,'rgba(255,90,20,.18)');bl.addColorStop(1,'rgba(255,90,20,0)');x.fillStyle=bl;x.fillRect(0,0,iw,ih);
      var tl=x.createRadialGradient(iw*.95,ih*.1,0,iw*.95,ih*.1,Math.max(iw,ih)*.4);
      tl.addColorStop(0,'rgba(0,190,220,.4)');tl.addColorStop(1,'rgba(0,190,220,0)');x.fillStyle=tl;x.fillRect(0,0,iw,ih);x.restore();
    }
    if(im&&op>.02){
      var pw=iw>760?iw*(key==='pro'?.72:.6):iw,oc=document.createElement('canvas');oc.width=GW;oc.height=GH;
      var o=oc.getContext('2d');o.scale(k,k);
      try{o.filter=key==='pro'?'grayscale(1) contrast(1.15) brightness(.8)':'contrast(1.05) brightness(1)'}catch(e){}
      cover(o,im,iw-pw,0,pw,ih,.15);o.filter='none';
      o.globalCompositeOperation='destination-in';
      var gr=o.createLinearGradient(iw-pw,0,iw,0);gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(key==='pro'?.65:.45,'#000');gr.addColorStop(1,'#000');
      o.fillStyle=gr;o.fillRect(0,0,iw,ih);
      x.globalAlpha=op*(iw>760?(key==='pro'?1:.95):(key==='pro'?.55:.55));x.drawImage(oc,0,0,iw,ih);x.globalAlpha=1;
    }
    body.classList.add('snap');void body.offsetWidth;
    var boxes=[],words=[];
    world.querySelectorAll('.stn.on .box,.stn.on .links a,.stn.on .go').forEach(function(el){boxes.push([el.className,el.getBoundingClientRect()])});
    world.querySelectorAll('.stn.on .w').forEach(function(s){
      var t=s.textContent;if(!t.trim())return;var r=s.getBoundingClientRect();
      if(r.bottom<0||r.top>ih||r.right<0||r.left>iw)return;
      var cs=getComputedStyle(s);words.push([t,r,cs.color,cs.fontStyle+' '+cs.fontWeight+' '+cs.fontSize+' '+cs.fontFamily,cs.textTransform]);
    });
    body.classList.remove('snap');
    boxes.forEach(function(b){var r=b[1],c=b[0],isBox=c.indexOf('box')>-1,isGo=c.indexOf('go')>-1;
      rr(x,r.left,r.top,r.width,r.height,isBox?24:r.height/2);
      if(isGo){x.fillStyle='#ff7a1a';x.fill()}
      else if(isBox&&key==='cr'){x.fillStyle='#150806';x.fill();x.strokeStyle='#ff7a1a';x.lineWidth=2;x.stroke()}
      else if(isBox){x.fillStyle='rgba(25,45,100,.65)';x.fill();x.strokeStyle='rgba(143,180,255,.4)';x.lineWidth=1;x.stroke()}
      else{x.strokeStyle='rgba(143,180,255,.55)';x.lineWidth=1;x.stroke()}});
    x.textBaseline='middle';
    words.forEach(function(w){var col=w[2];if(/rgba\(0, 0, 0, 0\)|transparent/.test(col))col=key==='pro'?'#cfe0ff':'#ffa63a';
      x.font=w[3];x.fillStyle=col;x.fillText(w[4]==='uppercase'?w[0].toUpperCase():w[0],w[1].left,w[1].top+w[1].height/2)});
    var d=x.getImageData(0,0,GW,GH).data,b=BG[key],act=[];
    for(var i=0,n=GW*GH;i<n;i++){var j=i*4;if(Math.max(Math.abs(d[j]-b[0]),Math.abs(d[j+1]-b[1]),Math.abs(d[j+2]-b[2]))>22)act.push(i)}
    return{d:d,act:act,bg:b.map(function(v){return v/255})};
  }

  var TVS='attribute vec3 aB,cA,cB;attribute vec4 aS;attribute float aR;uniform float uT,uSize,uDir;uniform vec2 uView;varying vec3 vC;varying float vA;'+
  'void main(){float o1=smoothstep(.04+aS.x*.22,.4+aS.x*.22,uT);float o2=smoothstep(.52+aS.y*.2,.8+aS.y*.2,uT);'+
  'vec2 h=vec2(fract(sin(aR*91.7)*437.58),fract(sin(aR*57.3+3.1)*913.17));'+
  'vec2 st=(h-.5)*uView*1.1;float an=(uT-.5)*2.4*uDir;st=mat2(cos(an),sin(an),-sin(an),cos(an))*st;'+
  'vec3 p=mix(mix(position,vec3(st,0.),o1),aB,o2);float fl=o1*(1.-o2);'+
  'p.xy+=vec2(sin(uT*9.+aR*40.),cos(uT*8.+aR*33.))*18.*fl;'+
  'vec3 lava=mix(vec3(1.,.85,.35),vec3(1.,.25,0.),h.x);vC=mix(mix(cA,cB,o2),lava,fl*.9);'+
  'vA=(1.-o2)*mix(aS.z,1.,o1)+o2*aS.w;'+
  'gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=uSize*(1.+fl*.6);}';
  var TFS='varying vec3 vC;varying float vA;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;'+
  'gl_FragColor=vec4(vC,(1.-smoothstep(.2,.5,d))*vA);}';

  function initTX(){
    var c=document.getElementById('tx'),r=new THREE.WebGLRenderer({canvas:c,antialias:false});
    r.setPixelRatio(Math.min(devicePixelRatio,2));
    var sc=new THREE.Scene(),cam=new THREE.OrthographicCamera(-1,1,1,-1,-10,10),
        U={uT:{value:0},uSize:{value:4},uDir:{value:1},uView:{value:new THREE.Vector2()}},
        pts=new THREE.Points(new THREE.BufferGeometry(),new THREE.ShaderMaterial({uniforms:U,vertexShader:TVS,fragmentShader:TFS,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
    pts.frustumCulled=false;sc.add(pts);
    function size(){var w=innerWidth,h=innerHeight;r.setSize(w,h,false);cam.left=-w/2;cam.right=w/2;cam.top=h/2;cam.bottom=-h/2;cam.updateProjectionMatrix();U.uView.value.set(w,h)}
    size();addEventListener('resize',size);
    function geo(A,B,dir){
      var nA=A?A.act.length:0,nB=B.act.length,N=Math.max(nA,nB,1),iw=innerWidth,ih=innerHeight,cell=iw/GW,i,lb=B.act.slice();
      for(i=lb.length-1;i>0;i--){var j=Math.random()*(i+1)|0,t=lb[i];lb[i]=lb[j];lb[j]=t}
      var pA=new Float32Array(N*3),pB=new Float32Array(N*3),cA=new Float32Array(N*3),cB=new Float32Array(N*3),aS=new Float32Array(N*4),aR=new Float32Array(N);
      function put(idx,S,P,C,k){
        if(idx>=0){var gx=idx%GW,gy=(idx/GW)|0;P[k*3]=(gx+.5)*cell-iw/2;P[k*3+1]=ih/2-(gy+.5)*cell;
          C[k*3]=S.d[idx*4]/255;C[k*3+1]=S.d[idx*4+1]/255;C[k*3+2]=S.d[idx*4+2]/255;return gx/GW}
        P[k*3]=(Math.random()-.5)*iw*1.2;P[k*3+1]=(Math.random()-.5)*ih*1.2;return Math.random();
      }
      for(var k=0;k<N;k++){
        var ia=k<nA?A.act[k]:-1,ib=k<nB?lb[k]:-1,xa=put(ia,A,pA,cA,k),xb=put(ib,B,pB,cB,k);
        aS[k*4]=.6*(dir>0?xa:1-xa)+.4*Math.random();aS[k*4+1]=.6*(dir>0?xb:1-xb)+.4*Math.random();
        aS[k*4+2]=ia>=0?1:0;aS[k*4+3]=ib>=0?1:0;aR[k]=Math.random();
      }
      var g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.BufferAttribute(pA,3));g.setAttribute('aB',new THREE.BufferAttribute(pB,3));
      g.setAttribute('cA',new THREE.BufferAttribute(cA,3));g.setAttribute('cB',new THREE.BufferAttribute(cB,3));
      g.setAttribute('aS',new THREE.BufferAttribute(aS,4));g.setAttribute('aR',new THREE.BufferAttribute(aR,1));
      return g;
    }
    return{run:function(A,B,dir,dur,onMid){
      return new Promise(function(done){
        pts.geometry.dispose();pts.geometry=geo(A,B,dir);
        U.uDir.value=dir;U.uSize.value=innerWidth/GW*r.getPixelRatio()*1.3;
        var b0=(A||B).bg,b1=B.bg,col=new THREE.Color(),t0=0,mid=false;
        function frame(now){
          if(!t0)t0=now;var T=Math.min(1,(now-t0)/dur),m=Math.min(1,Math.max(0,(T-.35)/.35));m=m*m*(3-2*m);
          U.uT.value=T;r.setClearColor(col.setRGB(b0[0]+(b1[0]-b0[0])*m,b0[1]+(b1[1]-b0[1])*m,b0[2]+(b1[2]-b0[2])*m));
          r.render(sc,cam);
          if(T>=.97&&!mid){mid=true;onMid()}
          if(T<1)requestAnimationFrame(frame);else{c.classList.remove('on');setTimeout(done,750)}
        }
        r.setClearColor(col.setRGB(b0[0],b0[1],b0[2]));r.render(sc,cam);
        c.classList.add('on');requestAnimationFrame(frame);
      });
    }};
  }


  /* ================= showing / flipping ================= */
  function show(w,hide){
    hide.classList.remove('active');hide.setAttribute('inert','');hide.setAttribute('aria-hidden','true');
    w.classList.add('active');w.removeAttribute('inert');w.removeAttribute('aria-hidden');
  }
  function swap(to,from){
    from.classList.add('swapnow');to.classList.add('swapnow','instant');show(to,from);
    setTimeout(function(){from.classList.remove('swapnow');to.classList.remove('swapnow','instant')},150);
  }
  function label2(toCreative){
    body.classList.toggle('on-creative',toCreative);
    btn.textContent=toCreative?'Back to my professional side':'Flip to my creative side';
    history.replaceState(null,'',toCreative?'#creative':location.pathname);
  }
  function flip(toCreative){
    if(busy)return;busy=true;
    var from=toCreative?pro:cr,to=toCreative?cr:pro;
    function plain(){if(W.pro)W[toCreative?'cr':'pro'].reset();show(to,from);label2(toCreative);busy=false}
    if(!TX||reduce){plain();return}
    var A,B;
    try{A=snapshot(toCreative?'pro':'cr',false);B=snapshot(toCreative?'cr':'pro',true)}catch(e){TX=null;plain();return}
    TX.run(A,B,toCreative?1:-1,3400,function(){swap(to,from);label2(toCreative)}).then(function(){busy=false});
  }
  btn.addEventListener('click',function(){flip(!cr.classList.contains('active'))});

  var startCreative=location.hash==='#creative';
  function load(src){return new Promise(function(r){var i=new Image();i.onload=function(){r(i)};i.onerror=function(){r(null)};i.src=src})}
  Promise.all([document.fonts?document.fonts.ready:0,load('images/photo.jpg'),load('images/creative.jpg'),load('images/logo.png')]).then(function(r){
    IM.pro=r[1];IM.cr=r[2];IM.logo=r[3];
    var w=startCreative?cr:pro,o=startCreative?pro:cr;
    try{
      W.pro=mk(pro,7);buildPro(W.pro);W.cr=mk(cr,4);buildCr(W.cr);
      W.pro.fx=touchfx(pro,false);W.cr.fx=touchfx(cr,true);
      var last=performance.now();
      (function L(now){requestAnimationFrame(L);var dt=Math.min(.05,(now-last)/1000);last=now;
        [W.pro,W.cr].forEach(function(S){if(S.world.classList.contains('active')){S.tick(dt);if(S.fx)S.fx(dt)}})})(last);
    }catch(err){
      /* no WebGL: show a plain stacked page instead */
      root.classList.add('flat');[pro,cr].forEach(function(x){x.classList.add('active');x.removeAttribute('inert');x.removeAttribute('aria-hidden')});return;
    }
    try{if(!reduce)TX=initTX()}catch(e){TX=null}
    if(!TX){W[startCreative?'cr':'pro'].reset();show(w,o);label2(startCreative);return}
    var B;try{B=snapshot(startCreative?'cr':'pro',true)}catch(e){TX=null;show(w,o);label2(startCreative);return}
    busy=true;
    TX.run(null,B,-1,3000,function(){swap(w,o);label2(startCreative)}).then(function(){busy=false});
  });
})();
 