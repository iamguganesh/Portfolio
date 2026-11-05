(function(){
var h=document.getElementById('name'),s=h.textContent;h.textContent='';
s.split('').forEach(function(c,i){var e=document.createElement('span');e.className='l';e.setAttribute('aria-hidden','true');e.style.setProperty('--i',i);e.textContent=c===' '?'\u00a0':c;h.appendChild(e)});
var t=document.getElementById('type'),x=t.textContent,n=0;t.textContent='';
if(matchMedia('(prefers-reduced-motion:reduce)').matches){t.textContent=x}else{setTimeout(function k(){t.textContent=x.slice(0,n++);if(n<=x.length)setTimeout(k,34)},900)}
var p=document.querySelectorAll('.panel');
if('IntersectionObserver' in window){var o=new IntersectionObserver(function(a){a.forEach(function(r,i){if(r.isIntersecting){setTimeout(function(){r.target.classList.add('in')},i*180);o.unobserve(r.target)}})},{threshold:.2});p.forEach(function(e){o.observe(e)})}else{p.forEach(function(e){e.classList.add('in')})}
})();
