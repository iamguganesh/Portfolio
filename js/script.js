(function(){
  var pro=document.getElementById('pro'),cr=document.getElementById('creative'),btn=document.getElementById('flip'),
      body=document.body,root=document.documentElement,busy=false,
      reduce=matchMedia('(prefers-reduced-motion: reduce)').matches,
      BG={pro:[5,9,20],cr:[0,0,0]},IM={},TX=null,GW=0,GH=0,W={},PI=Math.PI;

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
    var cert=[['NPTEL','Cloud Computing'],['MongoDB','MongoDB Basics'],['Google','Google AI Basics'],['Anthropic','AI Fluency: Framework & Foundation']];
    cert.forEach(function(c,i){
      var f=label(1024,256,function(x,w,h){
        var gd=x.createLinearGradient(0,0,w,0);gd.addColorStop(0,'#0c1c4a');gd.addColorStop(1,'#050914');x.fillStyle=gd;x.fillRect(0,0,w,h);
        x.strokeStyle='#5b8cff';x.lineWidth=6;x.strokeRect(6,6,w-12,h-12);x.textBaseline='middle';
        x.fillStyle='#8fb4ff';x.font='600 34px Karla, sans-serif';x.fillText(c[0].toUpperCase(),48,70);
        x.fillStyle='#fff';fit(x,c[1],w-96,70,'400 #px Anton, Impact, sans-serif');x.fillText(c[1],48,160);
      }),b=label(1024,256,function(x,w,h){
        x.fillStyle='#1b1203';x.fillRect(0,0,w,h);x.strokeStyle='#ffc857';x.lineWidth=6;x.strokeRect(6,6,w-12,h-12);
        x.textAlign='center';x.textBaseline='middle';x.fillStyle='#ffc857';x.font='400 90px Anton, Impact, sans-serif';x.fillText('✓ VERIFIED',w/2,h/2);
      });
      var e=new THREE.MeshStandardMaterial({color:0x0a1430,metalness:.7,roughness:.4}),
          m=new THREE.Mesh(new THREE.BoxGeometry(3.4,.85,.06),[e,e,e,e,new THREE.MeshBasicMaterial({map:f}),new THREE.MeshBasicMaterial({map:b})]),
          g=new THREE.Group();g.add(m,new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry),new THREE.LineBasicMaterial({color:0x5b8cff})));
      g.position.y=1.5-i*1.0;
      var it=S.item(3,g,[m],{kind:'click',cur:'pointer',ang:0,lock:false});
      it.click=function(){it.lock=!it.lock};
      it.upd=function(dt){it.ang+=(((it.h||it.lock)?PI:0)-it.ang)*.12;g.rotation.y=it.ang;g.position.z=it.hov*.35};
    });

    /* 4: contact portal + link orbs */
    var PU={uTime:{value:0},uH:{value:0}};
    var disc=new THREE.Mesh(new THREE.CircleGeometry(1.65,64),new THREE.ShaderMaterial({uniforms:PU,transparent:true,depthWrite:false,vertexShader:VERT,
      fragmentShader:'varying vec2 vUv;uniform float uTime,uH;void main(){vec2 p=vUv-.5;float r=length(p)*2.;float a=atan(p.y,p.x);float s=sin(a*5.+r*14.-uTime*3.)*.5+.5;'+
      'vec3 col=mix(vec3(.05,.2,.6),vec3(.3,.9,1.),s*(1.-r)+uH*.3);gl_FragColor=vec4(col,(1.-smoothstep(.85,1.,r))*(.3+.55*(1.-r)+uH*.25));}'}));
    var r1=new THREE.Mesh(new THREE.TorusGeometry(1.7,.07,8,80),new THREE.MeshBasicMaterial({color:0x39d0ff})),
        r2=new THREE.Mesh(new THREE.TorusGeometry(1.95,.02,8,80),new THREE.MeshBasicMaterial({color:0xffc857})),
        gp=new THREE.Group();gp.add(disc,r1,r2);
    var cap=label(1024,160,function(x,w,h){x.textAlign='center';x.textBaseline='middle';x.fillStyle='#8fd0ff';x.font='600 48px Karla, sans-serif';x.fillText('OPEN CHANNEL  ▸  guganeshkumar528@gmail.com',w/2,h/2)});
    var cp=plane(4.4,.7,cap);cp.position.y=-2.45;gp.add(cp);
    var ip=S.item(4,gp,[disc],{cur:'pointer'});
    ip.click=function(){location.href='mailto:guganeshkumar528@gmail.com'};
    ip.upd=function(dt,t){PU.uTime.value=t;PU.uH.value=ip.hov;gp.scale.setScalar(1+ip.hov*.06);r2.rotation.z=t*.4;gp.position.y=Math.sin(t)*.06};
    [['GitHub','https://github.com/iamguganesh',-2.3,0xffc857],['LinkedIn','https://www.linkedin.com/in/guganesh-kumar',2.3,0x39d0ff]].forEach(function(o){
      var orb=new THREE.Mesh(new THREE.IcosahedronGeometry(.42,1),new THREE.MeshBasicMaterial({color:o[3],wireframe:true})),g=new THREE.Group();
      var lb=plane(1.8,.4,label(512,112,function(x,w,h){x.textAlign='center';x.textBaseline='middle';x.fillStyle=hex(o[3]);x.font='600 56px Karla, sans-serif';x.fillText(o[0],w/2,h/2)}));
      lb.position.y=-.75;g.add(orb,lb);g.position.set(o[2],2.1,.3);
      var it=S.item(4,g,[orb],{cur:'pointer'});
      it.click=function(){window.open(o[1],'_blank','noopener')};
      it.upd=function(dt,t){orb.rotation.y+=dt*(.6+it.hov*3);orb.rotation.x+=dt*.3;g.scale.setScalar(1+it.hov*.25);g.position.y=2.1+Math.sin(t*1.3+o[2])*.1};
    });
  }

  /* ================= SIDE 2: THE FORGE ================= */
  /* a dark, inked comic panel: border, halftone dots or speed lines (each panel gets its own seed) */
  var PANEL_FS='varying vec2 vUv;varying float vZ;uniform float uSeed,uTime;void main(){vec2 p=vUv,q=p-.5;float d=min(min(p.x,1.-p.x),min(p.y,1.-p.y));float bd=1.-smoothstep(.03,.05,d);'+
  'float ty=fract(uSeed*7.3);float t=ty<.33?length(q)*1.6:(ty<.66?p.x*.8+p.y*.6:abs(q.x+q.y*.4)*1.8);'+
  'vec2 g=fract(p*42.)-.5;float dots=1.-smoothstep((1.-t)*.55-.06,(1.-t)*.55,length(g));'+
  'float ln=step(.84,fract(atan(q.y,q.x)*9.+uSeed*20.))*smoothstep(.1,.5,length(q))*step(.66,ty);'+
  'vec3 col=vec3(.06,.02,.015)+vec3(1.,.42,.08)*dots*.5*(1.-bd)+vec3(1.,.8,.5)*ln*.3;'+
  'col=mix(col,vec3(.95,.45,.1),bd*.9);float fl=.85+.15*sin(uTime*2.+uSeed*30.);'+
  'gl_FragColor=vec4(col*fl,.8*(1.-smoothstep(18.,55.,vZ)));}';

  function buildCr(S){
    var sc=S.sc;sc.fog=new THREE.Fog(0x080100,10,55);S.r.setClearColor(0x000000,0);
    var dm=dust(S,0xff7a1a,900,.9),gs=gates(S,4,0xffb040,0xff6a1a);
    gs.forEach(function(g){g[0].material.transparent=g[1].material.transparent=true});
    /* the story universe: an ember nebula for a sky, floating comic panels, and drifting story words */
    var SU={uTime:{value:0},uOp:{value:.4}},PT={uTime:{value:0}},panels=[],words=[];
    var sky=new THREE.Mesh(new THREE.SphereGeometry(100,32,16),new THREE.ShaderMaterial({uniforms:SU,side:THREE.BackSide,depthWrite:false,
      vertexShader:'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:NOISE+'uniform float uTime,uOp;varying vec3 vD;void main(){float n=fbm(vD*2.2+vec3(uTime*.02,0.,0.));float m=fbm(vD*5.+vec3(0.,uTime*.03,0.));'+
      'vec3 c=vec3(.35,.03,0.)*smoothstep(.35,.75,n);c+=vec3(.9,.3,.02)*pow(smoothstep(.55,.85,m),3.)*.5;gl_FragColor=vec4(c*uOp,1.);}'}));
    sky.renderOrder=-10;sc.add(sky);
    function spot(z){var x=(Math.random()-.5)*24,k=Math.round(-z/S.GAP),dz=Math.abs(z+k*S.GAP);if(dz<3.5&&x>-1&&x<6.5)x=-(Math.abs(x)+7);return x}
    for(var i=0;i<38;i++){
      var pz=4-Math.random()*(S.N*S.GAP),
          pm=new THREE.Mesh(new THREE.PlaneGeometry(2+Math.random()*2.5,2+Math.random()*1.6),new THREE.ShaderMaterial({uniforms:{uTime:PT.uTime,uSeed:{value:Math.random()}},
            transparent:true,depthWrite:false,side:THREE.DoubleSide,
            vertexShader:'varying vec2 vUv;varying float vZ;void main(){vUv=uv;vec4 mv=modelViewMatrix*vec4(position,1.);vZ=-mv.z;gl_Position=projectionMatrix*mv;}',
            fragmentShader:PANEL_FS}));
      pm.position.set(spot(pz),(Math.random()-.5)*11,pz);
      pm.userData={ry:(Math.random()-.5)*.9,ph:Math.random()*6,y0:pm.position.y};
      pm.rotation.set(0,pm.userData.ry,(Math.random()-.5)*.5);sc.add(pm);panels.push(pm);
    }
    var WORDS=['ZENON','CHAPTER I','ORIGIN','ARCHIVE','BOOM!','WHOOSH','CLASSIFIED','TO BE CONTINUED…','WHAM!','ISSUE #1'];
    WORDS.forEach(function(t,k){
      var wt=label(512,192,function(x,w,h){x.textAlign='center';x.textBaseline='middle';fit(x,t,470,120,'400 #px Anton, Impact, sans-serif');
          x.lineWidth=14;x.strokeStyle='#000';x.lineJoin='round';x.strokeText(t,w/2,h/2);x.fillStyle=k%2?'#ffd54a':'#ff6a1a';x.fillText(t,w/2,h/2)}),
          wz=2-(k+Math.random())*(S.N*S.GAP/WORDS.length),wm=plane(3.6,1.35,wt);
      wm.position.set(spot(wz),(Math.random()-.5)*9,wz);wm.rotation.z=(Math.random()-.5)*.5;
      wm.userData={y0:wm.position.y,ph:Math.random()*6};sc.add(wm);words.push(wm);
    });
    var lavaEl=S.world.querySelector('.lava'),touchEl=null;
    S.upd.push(function(dt,t){
      PT.uTime.value=t;SU.uTime.value=t;sky.position.copy(S.cam.position);
      var lo=clamp(S.p*1.5,0,1);   /* 0 at the portrait, full strength by the projects */
      SU.uOp.value=.4+.6*lo;dm.opacity=.3+.7*lo;gs.forEach(function(g){g[0].material.opacity=g[1].material.opacity=.3+.7*lo});
      panels.forEach(function(m){m.rotation.y=m.userData.ry+Math.sin(t*.3+m.userData.ph)*.18;m.position.y=m.userData.y0+Math.sin(t*.4+m.userData.ph)*.35});
      words.forEach(function(m){m.position.y=m.userData.y0+Math.sin(t*.5+m.userData.ph)*.4});
      if(lavaEl)lavaEl.style.opacity=lo;
      touchEl=touchEl||S.world.querySelector('.touch');if(touchEl)touchEl.style.opacity=lo;
    });
    var glow=glowTex();

    /* 1-2: obsidian monoliths with lava veins. Click one to open the live site. */
    var works=[['ZENON ARCHIVE COMICS','https://iamguganesh.github.io/ZENON-ARCHIVE-COMICS/'],['ZENON WEBSITE','https://iamguganesh.github.io/ZENON-website/']];
    works.forEach(function(wk,k){
      var MU={uTime:{value:0},uHeat:{value:.2}};
      var mono=new THREE.Mesh(new THREE.BoxGeometry(2.2,4.2,.55),new THREE.ShaderMaterial({uniforms:MU,
        vertexShader:'varying vec3 vP;varying vec3 vN;void main(){vP=position;vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:NOISE+'uniform float uTime,uHeat;varying vec3 vP;varying vec3 vN;void main(){float n=fbm(vP*1.5+vec3(uTime*.08,uTime*.05,0.));float r=1.-abs(2.*n-1.);'+
        'float crack=smoothstep(.7-uHeat*.15,.97,r);vec3 rock=vec3(.03,.012,.01)+vec3(.05,.015,0.)*n;vec3 lava=mix(vec3(.95,.1,0.),vec3(1.,.82,.2),crack*crack);'+
        'vec3 c=mix(rock,lava*(1.5+uHeat),crack);float fr=pow(1.-max(dot(vN,vec3(0.,0.,1.)),0.),2.);c+=vec3(1.,.25,0.)*fr*.35;gl_FragColor=vec4(c,1.);}'}));
      function lbl(t){return label(512,256,function(x,w,h){x.textAlign='center';x.textBaseline='middle';x.fillStyle='#ffd9a0';fit(x,t,440,60,'400 #px Anton, Impact, sans-serif');x.fillText(t,w/2,h/2)})}
      var l1=lbl(wk[0]),l2=lbl('OPEN SITE  ▸'),tag=plane(1.9,.95,l1);tag.position.z=.3;
      var halo=plane(9,9,glow,{color:0xff3a00,blending:THREE.AdditiveBlending,depthWrite:false,opacity:.35});halo.position.z=-1;
      var g=new THREE.Group();g.add(mono,tag);S.anch[k+1].add(halo);
      var it=S.item(k+1,g,[mono],{cur:'pointer',ry:0});
      it.drag=function(dx){g.rotation.y=clamp(g.rotation.y+dx*.012,-1.4,1.4)};
      it.click=function(){window.open(wk[1],'_blank','noopener')};
      it.upd=function(dt,t){
        if(S.grab!==it)g.rotation.y+=(S.mx*.3-g.rotation.y)*.05;
        MU.uTime.value=t;MU.uHeat.value=.2+it.hov*.7;halo.material.opacity=.3+it.hov*.35;g.position.y=Math.sin(t*1.1+k)*.1;
        tag.material.map=it.h?l2:l1;
      };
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
    if(im&&op>.02){
      var pw=iw>760?iw*(key==='pro'?.72:.6):iw,oc=document.createElement('canvas');oc.width=GW;oc.height=GH;
      var o=oc.getContext('2d');o.scale(k,k);
      try{o.filter=key==='pro'?'grayscale(1) contrast(1.15) brightness(.8)':'contrast(1.05) brightness(1)'}catch(e){}
      cover(o,im,iw-pw,0,pw,ih,.15);o.filter='none';
      o.globalCompositeOperation='destination-in';
      var gr=o.createLinearGradient(iw-pw,0,iw,0);gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(.65,'#000');gr.addColorStop(1,'#000');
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


  /* comic POW bursts: click anywhere on the creative side */
  var POWS=['BOOM!','WHAM!','POW!','ZAP!','KRAK!','WHOOSH!'];
  cr.addEventListener('pointerdown',function(e){
    if(busy||e.target.closest('a,button,.box'))return;
    var s=document.createElement('span');s.className='pow';s.textContent=POWS[Math.random()*POWS.length|0];
    s.style.left=e.clientX+'px';s.style.top=e.clientY+'px';s.style.setProperty('--r',(Math.random()*30-15)+'deg');
    cr.appendChild(s);setTimeout(function(){s.remove()},900);
  });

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
  Promise.all([document.fonts?document.fonts.ready:0,load('images/photo.jpg'),load('images/creative.jpg')]).then(function(r){
    IM.pro=r[1];IM.cr=r[2];
    var w=startCreative?cr:pro,o=startCreative?pro:cr;
    try{
      W.pro=mk(pro,5);buildPro(W.pro);W.cr=mk(cr,3);buildCr(W.cr);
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
