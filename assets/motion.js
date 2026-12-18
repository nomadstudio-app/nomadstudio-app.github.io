/* Nomad Studio motion kit. MX.scene(box,{giant,scroller}) adds ridges, birds and mist with parallax;
   [data-reveal] elements fade up as they scroll in; [data-mx-header] turns solid after scrolling. */
(function(){
 'use strict';
 var doc=document.documentElement;doc.classList.add('mx-js');
 var still=matchMedia('(prefers-reduced-motion: reduce)').matches,fine=matchMedia('(pointer:fine)').matches;
 var RIDGES=[
  ['back',.26,'M0 330 L120 250 L210 300 L330 180 L450 270 L560 210 L700 300 L820 200 L960 290 L1080 220 L1210 300 L1330 240 L1440 290 V600 H0Z','#3a4a3f'],
  ['mid',.12,'M0 420 L90 360 L180 400 L300 320 L420 390 L540 340 L640 400 L780 330 L900 410 L1020 350 L1150 420 L1270 360 L1440 410 V600 H0Z','#26322a'],
  ['front',0,'M0 500 L40 470 L52 486 L64 440 L76 486 L96 470 L112 430 L128 478 L170 488 L240 470 L320 492 L400 476 L470 500 L520 456 L536 492 L556 446 L576 492 L640 486 L720 500 L800 482 L880 496 L940 468 L954 488 L968 426 L982 488 L1000 470 L1016 436 L1032 482 L1100 496 L1180 478 L1260 498 L1320 470 L1336 488 L1350 448 L1364 488 L1440 476 V600 H0Z','#141a15']];
 var BIRDS='<svg class="mx-birds" viewBox="0 0 220 60" aria-hidden="true"><path d="M10 30 q8 -9 16 0 q8 -9 16 0"/><path d="M60 14 q6 -7 12 0 q6 -7 12 0"/><path d="M100 36 q7 -8 14 0 q7 -8 14 0"/><path d="M150 20 q5 -6 10 0 q5 -6 10 0"/></svg><svg class="mx-birds b2" viewBox="0 0 140 40" aria-hidden="true"><path d="M8 20 q6 -7 12 0 q6 -7 12 0"/><path d="M60 10 q5 -6 10 0 q5 -6 10 0"/><path d="M100 26 q5 -6 10 0 q5 -6 10 0"/></svg>';
 var scenes=[];
 function scene(box,o){
  if(!box||box.__mx)return;o=o||{};box.__mx=1;box.classList.add('mx-scene');
  var front=o.front||'#141a15',html='<div class="mx-mist m1" aria-hidden="true"></div>'+(o.birds===false?'':BIRDS);
  if(o.giant)html+='<p class="mx-layer mx-giant" data-depth=".45" aria-hidden="true">'+o.giant+'</p>';
  RIDGES.forEach(function(r,i){html+='<div class="mx-layer mx-ridge '+r[0]+'" data-depth="'+r[1]+'" aria-hidden="true"><svg viewBox="0 0 1440 600" preserveAspectRatio="none"><path d="'+r[2]+'" fill="'+(i===2?front:r[3])+'"/></svg></div>'+(i===0?'<div class="mx-mist m2" aria-hidden="true"></div>':'')});
  var holder=document.createElement('div');holder.className='mx-holder';holder.setAttribute('aria-hidden','true');holder.style.cssText='position:absolute;inset:0;pointer-events:none;z-index:'+(o.z==null?1:o.z);holder.innerHTML=html;
  box.insertBefore(holder,o.before||box.firstChild);
  var s={box:box,layers:[].slice.call(holder.querySelectorAll('[data-depth]')),scroller:o.scroller||null,mx:0,my:0,fade:o.fade!==false};
  scenes.push(s);
  if(!still&&fine)(o.global?document:box).addEventListener('pointermove',function(e){var r=o.global?{left:0,top:0,width:innerWidth,height:innerHeight}:box.getBoundingClientRect();s.mx=(e.clientX-r.left)/r.width-.5;s.my=(e.clientY-r.top)/r.height-.5;req()});
  if(s.scroller)s.scroller.addEventListener('scroll',req,{passive:true});
  req();return s;
 }
 var tick=false,bg=null,hdr=null;
 function frame(){tick=false;var vh=innerHeight;
  var y=scrollY,k=Math.min(y/vh,1);
  if(hdr)hdr.classList.toggle('solid',y>40);
  if(bg)doc.style.setProperty('--mx-dim',(0.15+k*0.55).toFixed(3));
  if(still)return;
  if(bg)bg.style.transform='translate3d(0,'+(y*-0.06)+'px,0) scale('+(1.1-k*0.06).toFixed(4)+')';
  scenes.forEach(function(s){var sy=s.scroller?s.scroller.scrollTop:y,h=s.box.offsetHeight||vh,kk=Math.min(sy/h,1);
   if(sy>h*1.3)return;
   s.layers.forEach(function(l){var d=+l.dataset.depth;l.style.transform='translate3d('+(s.mx*(1-d)*-18)+'px,'+(sy*d)+'px,0)';if(d>.3&&s.fade)l.style.opacity=Math.max(0,1-kk*1.8).toFixed(3)})});
 }
 function req(){if(!tick){tick=true;requestAnimationFrame(frame)}}
 addEventListener('scroll',req,{passive:true});addEventListener('resize',req);
 var io='IntersectionObserver' in window?new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{threshold:.15,rootMargin:'0px 0px -6% 0px'}):null;
 function reveal(root){[].slice.call((root||document).querySelectorAll('[data-reveal]:not(.in)')).forEach(function(el){io?io.observe(el):el.classList.add('in')})}
 /* replay a staggered entrance on a set of elements (used by the app when you switch screens) */
 function enter(els){if(still)return;[].slice.call(els).forEach(function(el,i){el.classList.remove('mx-enter');void el.offsetWidth;el.style.setProperty('--i',Math.min(i,12));el.classList.add('mx-enter');el.addEventListener('animationend',function f(){el.classList.remove('mx-enter');el.removeEventListener('animationend',f)})})}
 function init(){bg=document.querySelector('.mx-bg img');hdr=document.querySelector('[data-mx-header]');
  [].slice.call(document.querySelectorAll('[data-mx-scene]')).forEach(function(b){scene(b,{giant:b.getAttribute('data-mx-scene')||null,global:b.hasAttribute('data-mx-global')})});
  reveal();req()}
 window.MX={scene:scene,reveal:reveal,enter:enter,still:still,update:req};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
