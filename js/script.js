(function(){
const $=s=>document.querySelector(s),reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
let GW,GH,TX,busy=false;
document.querySelectorAll('a[href^="https"],details a').forEach(a=>{a.target='_blank';a.rel='noopener'});
let copyTimer;
$('#copy').onclick=async()=>{
 const link=$('.email a'), address=link.textContent.trim(), status=$('.email output');
 clearTimeout(copyTimer);
 let copied=false;
 try{
  await navigator.clipboard.writeText(address);
  copied=true;
 }catch{
  // Older mobile browsers and embedded previews may lack clipboard access.
  const field=document.createElement('textarea');
  field.readOnly=true;
  field.value=address;
  field.style.cssText='position:fixed;top:0;left:0;opacity:0;font-size:16px';
  document.body.append(field);
  try{
   field.focus({preventScroll:true});
   field.select();
   field.setSelectionRange(0,address.length);
   copied=document.execCommand('copy');
  }catch{}finally{field.remove();$('#copy').focus({preventScroll:true})}
 }
 // Embedded browsers can report success even when the host clipboard is unchanged.
 const manual=$('#manual-copy');
 manual.hidden=copied && window.self===window.top;
 if(!manual.hidden){
  manual.value=address;
  manual.focus({preventScroll:true});
  manual.select();
  manual.setSelectionRange(0,address.length);
  manual.onclick=()=>manual.select();
  status.textContent='Email selected. Use Copy if needed.';
 }else{
  status.textContent='Email copied';
  copyTimer=setTimeout(()=>status.textContent='',2700);
 }
};
const clocks=[...document.querySelectorAll('time[data-zone]')].map(el=>[el,new Intl.DateTimeFormat('en-GB',{timeZone:el.dataset.zone,hour:'2-digit',minute:'2-digit',second:'2-digit'})]);
function showTime(){
 const now=new Date();
 for(const [el,format] of clocks)el.textContent=format.format(now);
}
showTime();
setInterval(()=>{if(!document.hidden)showTime()},1000);
// Start the public dashboard once, only when the visitor reaches its card.
const dashboard=$('.earth').closest('article').querySelector('.links a');
const notice=$('.startup');
const observer=new IntersectionObserver(entries=>{
 if(!entries.some(e=>e.isIntersecting))return;
 observer.disconnect();
 if(navigator.connection?.saveData)return;
 const timer=setTimeout(()=>notice.hidden=false,1200);
 fetch(dashboard.href,{mode:'no-cors',credentials:'omit',referrerPolicy:'no-referrer'})
 .catch(()=>{}).finally(()=>{clearTimeout(timer);notice.hidden=true});
});
observer.observe($('.earth'));
const canvas=document.querySelector('.earth canvas'),ctx=canvas.getContext('2d'),rad=Math.PI/180;
const points=land.map(([x,y])=>[x*rad,Math.cos(y*rad),Math.sin(y*rad)]);
let longitude=-1.2,visible=false;
function globe(t){
 const c=ctx;c.fillStyle='#030c21';c.fillRect(0,0,800,500);
 const g=c.createRadialGradient(395,325,110,395,325,340);
 g.addColorStop(0,'#061433');g.addColorStop(.62,'#154dcb');g.addColorStop(.65,'#5cbaff');g.addColorStop(.68,'#12357e');g.addColorStop(1,'#030c21');
 c.fillStyle=g;c.fillRect(0,0,800,500);
 for(const [x,r,y] of points){
 const a=x+longitude+t*.00012,z=r*Math.cos(a);
 if(z<0)continue;
 c.fillStyle='rgba(163,224,255,'+(.45+z*.55)+')';c.beginPath();c.arc(395+257*r*Math.sin(a),325-257*y,2.3,0,7);c.fill()
 }
 c.strokeStyle='#b6dfff99';c.beginPath();c.ellipse(395,325,400,90,-.4,0,7);c.stroke();
 if(visible&&!reduce)requestAnimationFrame(globe)
}
new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible)globe(0)}).observe(canvas);
canvas.parentNode.parentNode.onpointermove=e=>{longitude=-1.2+(e.clientX-canvas.getBoundingClientRect().left)/canvas.clientWidth};
  function grid(){var cell=Math.max(3,Math.sqrt(innerWidth*innerHeight/90000));GW=Math.ceil(innerWidth/cell);GH=Math.ceil(innerHeight/cell)}
  var TVS='attribute vec3 aB,cA,cB;attribute vec4 aS;attribute float aR;uniform float uT,uSize,uDir;uniform vec2 uView;varying vec3 vC;varying float vA;'+
  'void main(){float o1=smoothstep(.04+aS.x*.22,.4+aS.x*.22,uT);float o2=smoothstep(.52+aS.y*.2,.8+aS.y*.2,uT);'+
  'vec2 h=vec2(fract(sin(aR*91.7)*437.58),fract(sin(aR*57.3+3.1)*913.17));'+
  'vec2 st=(h-.5)*uView*1.1;float an=(uT-.5)*2.4*uDir;st=mat2(cos(an),sin(an),-sin(an),cos(an))*st;'+
  'vec3 p=mix(mix(position,vec3(st,0.),o1),aB,o2);float fl=o1*(1.-o2);'+
  'p.xy+=vec2(sin(uT*9.+aR*40.),cos(uT*8.+aR*33.))*18.*fl;'+
  'vec3 lava=mix(vec3(.12,.27,1.),vec3(1.,.25,0.),h.x);vC=mix(mix(cA,cB,o2),lava,fl*.9);'+
  'vA=(1.-o2)*mix(aS.z,1.,o1)+o2*aS.w;'+
  'gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=uSize*(1.+fl*.6);}';
  var TFS='varying vec3 vC;varying float vA;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;'+
  'gl_FragColor=vec4(vC,(1.-smoothstep(.2,.5,d))*vA);}';

  function initTX(){
    var c=document.getElementById('tx'),r=new THREE.WebGLRenderer({canvas:c,antialias:false});
    r.setPixelRatio(Math.min(devicePixelRatio,2));
    var sc=new THREE.Scene(),cam=new THREE.OrthographicCamera(-1,1,1,-1,-10,10),
        U={uT:{value:0},uSize:{value:4},uDir:{value:1},uView:{value:new THREE.Vector2()}},
        pts=new THREE.Points(new THREE.BufferGeometry(),new THREE.ShaderMaterial({uniforms:U,vertexShader:TVS,fragmentShader:TFS,transparent:true,depthWrite:false,blending:THREE.NormalBlending}));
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


function canvasTransition(){
 const c=document.getElementById('tx'),x=c.getContext('2d');
 return {run(A,B,dir,dur,swap){return new Promise(done=>{
 c.width=GW*2;c.height=GH*2;
 const particles=[];
 for(let i=0;i<Math.max(A?.act.length||0,B.act.length);i+=3){
 const a=A?.act[i],b=B.act[i],u=Math.random()*GW,v=Math.random()*GH;
 particles.push([a%GW,Math.floor(a/GW),b%GW,Math.floor(b/GW),u,v,Math.random(),a,b])
 }
 const start=performance.now(),ease=v=>v<0?0:v>1?1:v*v*(3-2*v);
 function frame(now){
 const t=Math.min(1,(now-start)/dur),m=ease((t-.36)*3);
 x.fillStyle='rgb('+B.bg.map((v,j)=>Math.round(255*(v*m+(A||B).bg[j]*(1-m))))+')';x.fillRect(0,0,c.width,c.height);
 for(const [ax,ay,bx,by,u,v,s,a,b] of particles){
 const out=t<.5,id=out?a:b;
 if(id===undefined)continue;
 const px=out?ax:bx,py=out?ay:by,d=(out?A:B).d,j=id*4;
 const f=ease(((out?t:1-t)-.14*s-.08*(dir>0?px/GW:1-px/GW))/.28);
 const angle=(t-.5)*dir*2.4,dx=u-GW/2,dy=v-GH/2;
 const X=px*(1-f)+f*(GW/2+dx*Math.cos(angle)-dy*Math.sin(angle)),Y=py*(1-f)+f*(GH/2+dy*Math.cos(angle)+dx*Math.sin(angle));
 x.fillStyle=f>.4?(s>.5?'#3459ff':'#ff8133'):'rgb('+d[j]+','+d[j+1]+','+d[j+2]+')';x.fillRect(X*2,Y*2,3-f,3-f)
 }
 if(t<1)requestAnimationFrame(frame);else{swap();c.classList.remove('on');setTimeout(done,550)}
 }
 c.classList.add('on');requestAnimationFrame(frame)
 })}}
}
const stage=$('.stage'),slider=$('#divide'),halo=$('.halo'),spark=$('#sparks'),c=spark.getContext('2d');
const links=[...document.querySelectorAll('nav a')];
function scroll(){
 let target=links.filter(l=>$(l.hash).getBoundingClientRect().top<innerHeight*.42).pop()
 links.forEach(l=>l===target?l.setAttribute('aria-current','location'):l.removeAttribute('aria-current'));
 $('#progress').style.width=100*scrollY/(document.documentElement.scrollHeight-innerHeight)+'%'
}
addEventListener('scroll',scroll,{passive:true});scroll();
let w,h,m=0,n=0;
function divide(){
 let x=Number(slider.value),delta=x-50;
 stage.style.setProperty('--split',x+'%');
 stage.querySelectorAll('.scene').forEach(el=>el.style.transform='translateX('+delta+'%)');
}
slider.oninput=divide;
slider.ondblclick=()=>{slider.value=50;divide()};
stage.onpointermove=e=>{m=e.clientX/w-.5;n=(e.clientY-stage.getBoundingClientRect().top)/h-.5}
const dust=Array.from({length:340},()=>[Math.random(),Math.random(),Math.random(),Math.random()]);
function layout(){
 w=stage.clientWidth;h=stage.clientHeight;
 stage.style.setProperty('--angle',-Math.atan(.12*w/h)+'rad');
 spark.width=w;spark.height=h;
 halo.width=w;halo.height=h*2;
 const g=halo.getContext('2d'),r=Math.min(w*.2,h*.32);
 g.scale(2,2);g.translate(w*.25,h*.33);
 g.strokeStyle='#61dbff';g.fillStyle='#80deff';
 for(let i=0;i<5;i++){
 g.globalAlpha=[.78,.55,.24,.45,.19][i];g.lineWidth=[1,5,1,1,2][i];
 g.beginPath();g.setLineDash([[120,9],[1,6],[1,0],[20,35],[2,12]][i]);g.arc(0,0,r*[.86,.91,1,1.2,1.34][i],0,Math.PI*2);g.stroke()
 }
 g.setLineDash([]);g.font='11px monospace';
 for(let i=0;i<32;i++){
 let x=Math.random()*w*.52-w*.26,y=Math.random()*h*.67-h*.3;
 g.globalAlpha=.19+Math.random()*.23;
 g.fillText(['const world = {','  render(scene)','01011001','async function','</>','0x1F4','+','{ }'][i%8],x,y)
 }
 divide();paint(0)
}
function paint(t){
 c.clearRect(0,0,w,h);
 for(let [a,b,d,e] of dust){
 let x=a*w+m*38*e,y=((b+1-t*.000027*(.2+d))%1+1)%1*h+n*32*e;
 let warm=x>w*(slider.value/100+.06-.12*y/h);
 c.globalAlpha=(.6+.36*Math.sin(t*.002+e*20))*(1-y/h*.83);
 c.fillStyle=warm?e>.5?'#ff9d43':'#ffd597':'#91edff';
 c.save();c.translate(x,y);c.rotate(warm?.53:0);c.fillRect(0,0,.6+d*1.9,warm?1+d**4*11:1+d*1.8);c.restore()
 }
}
let loop=0;
new IntersectionObserver(([e])=>{
 cancelAnimationFrame(loop);if(!e.isIntersecting||reduce)return;
 function frame(t){paint(t);loop=requestAnimationFrame(frame)}
 loop=requestAnimationFrame(frame)
}).observe(stage);
addEventListener('resize',layout);layout();
// Sample the opening portraits or the selected chapter for the particle shader.
function snapshot(target){
 grid();const cv=document.createElement('canvas');cv.width=GW;cv.height=GH;
 const x=cv.getContext('2d'),bg=[6,9,14],top=target===stage?0:target.getBoundingClientRect().top-$('header').offsetHeight;
 x.scale(GW/innerWidth,GH/innerHeight);x.fillStyle='#06090e';x.fillRect(0,0,innerWidth,innerHeight);
 x.translate(0,-top);
 if(target===stage){
 for(const side of ['tech','fire']){
 const pic=$('.poster.'+side+' .portrait img'),r=pic.getBoundingClientRect();
 x.save();x.beginPath();x.rect(side==='tech'?0:w/2,stage.offsetTop,w/2,h);x.clip();
 x.fillStyle=side==='tech'?'#0a3b59':'#661e0a';x.fillRect(0,stage.offsetTop,w,h);
 const mask=$(side==='tech'?'#silhouette path':'#artist path');
 x.translate(r.left,r.top);x.scale(r.width/(side==='tech'?413:1200),r.height/(side==='tech'?531:1600));x.clip(new Path2D(mask.getAttribute('d')));
 if(pic.naturalWidth)x.drawImage(pic,0,0);x.restore()
 }
 }else{
 target.querySelectorAll('img,canvas').forEach(el=>{const r=el.getBoundingClientRect();if(r.top-top<innerHeight)x.drawImage(el,r.left,r.top,r.width,r.height)})
 }
 target.querySelectorAll('h2,h3,.tag,small,.lead a').forEach(el=>{
 const r=el.getBoundingClientRect(),cs=getComputedStyle(el);
 x.fillStyle=el.tagName==='H2'?'white':cs.color;x.font=cs.fontWeight+' '+cs.fontSize+' '+cs.fontFamily;x.textBaseline='middle';
 x.textAlign=target===stage?'center':'left';x.fillText(cs.textTransform==='uppercase'?el.textContent.toUpperCase():el.textContent,r.left+(target===stage?r.width/2:0),r.top+r.height/2,r.width)
 });
 const d=x.getImageData(0,0,GW,GH).data,act=[];
 for(let i=0;i<GW*GH;i++)if(d[i*4]+d[i*4+1]+d[i*4+2]>60)act.push(i)
 return {act,d,bg:bg.map(v=>v/255)}
}
async function jump(target,initial=false){
 const go=()=>{if(initial)return;history.pushState(null,'','#'+target.id);target.scrollIntoView({behavior:'instant'})};
 if(reduce)return go();
 if(busy){if(!initial)pending=target;return}
 busy=true;
 try{
 const tx=$('#tx');
 if(!TX)TX=window.THREE&&(tx.getContext('webgl2')||tx.getContext('webgl'))?initTX():canvasTransition();
 await TX.run(initial?null:snapshot(stage),snapshot(target),target.id==='creative'?1:-1,initial?1150:1700,go)
 }catch(error){go();$('#tx').classList.remove('on')}
 busy=false;if(pending){const next=pending;pending=null;jump(next)}
}
let pending=null;
document.querySelectorAll('.lead a').forEach(a=>a.onclick=e=>{if(!e.ctrlKey&&!e.metaKey){e.preventDefault();jump($(a.hash))}});
if(!location.hash)Promise.all([document.fonts.ready,...[...stage.querySelectorAll('img')].map(i=>i.decode())]).then(()=>{if(!scrollY&&!busy)jump(stage,true)}).catch(()=>{})
})();
