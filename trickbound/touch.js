// On-screen controls: joystick, hop and trick buttons (tap or click). They press the same keys as the keyboard.
(function(){
const $=id=>document.getElementById(id);
const send=(type,code)=>dispatchEvent(new KeyboardEvent(type,{code,key:code.replace(/^Key/,'').toLowerCase(),bubbles:true}));
const down=c=>send('keydown',c),up=c=>send('keyup',c),tap=c=>{down(c);setTimeout(()=>up(c),60);};
const touchy=matchMedia('(pointer:coarse)').matches||'ontouchstart' in window;
let hidden=false;try{hidden=localStorage.getItem('tbButtonsHidden')==='1';}catch(e){}

const root=document.createElement('div');root.id='tbTouch';root.innerHTML=`
<div class="tb-stick" id="tbStick" aria-label="Joystick: push and steer"><div class="tb-knob" id="tbKnob"></div></div>
<div class="tb-right">
  <div class="tb-more hidden" id="tbPro"></div>
  <div class="tb-more hidden" id="tbMore"></div>
  <div class="tb-grid" id="tbMain"></div>
  <div class="tb-row"><button type="button" class="tb-more-btn" id="tbMoreBtn">MORE ▴</button><button type="button" class="tb-more-btn" id="tbProBtn">PRO ★</button><button type="button" class="tb-hop" id="tbHop">HOP</button></div>
</div>
<button type="button" class="tb-toggle" id="tbToggle"></button>`;
document.body.appendChild(root);
if(!touchy)root.classList.add('no-touch');

// trick names follow the ride (scooter, BMX, skateboard)
const txt=id=>(($(id)||{}).textContent||'').trim();
function guide(k){const m=new RegExp('\\b'+k+' ([^·]+)').exec(txt('modeTrickGuide'));return m?m[1].trim():'';}
function combos(){return txt('helpCombos').split('·').map(s=>s.replace(/^\s*(?:[A-Z](?:\s*\+\s*[A-Z])+|all four)\s*/i,'').trim());}
const MAIN=[['KeyQ',()=>guide('Q')||'tailwhip'],['KeyE',()=>guide('E')||'barspin'],['KeyX',()=>txt('helpFlip')||'backflip'],
  ['KeyZ',()=>'180'],['KeyC',()=>'360'],['KeyB',()=>guide('B')||txt('primaryTrick')]];
const MORE=[['KeyV',()=>guide('V')||'kickless'],['KeyH',()=>txt('specialUp')],['KeyN',()=>txt('specialBoth')],['KeyT',()=>txt('downHint')],
  ['KeyM',()=>'can plant'],['KeyF',()=>txt('helpLeft')],['KeyG',()=>txt('helpRight')],
  [['KeyB','KeyQ'],()=>combos()[0]||'buttercup'],[['KeyQ','KeyE','KeyZ'],()=>combos()[1]||'superman'],[['KeyQ','KeyE','KeyZ','KeyB'],()=>combos()[2]||'free willy']];
function makeBtn(box,[code,name]){const b=document.createElement('button');b.type='button';b.className='tb-trick'+(Array.isArray(code)?' combo':'');
  b.addEventListener('pointerdown',e=>{e.preventDefault();const cs=[].concat(code);cs.forEach(down);setTimeout(()=>cs.forEach(up),90);b.classList.add('hit');setTimeout(()=>b.classList.remove('hit'),180);});
  b.addEventListener('click',e=>e.preventDefault());box.appendChild(b);return [b,name];}
const PRO=[["Digit1",()=>"double backflip"],["Digit2",()=>"double flair"],["Digit3",()=>"1080"],["Digit4",()=>"backflip triple whip"],["Digit5",()=>"720 double barspin"],["Digit6",()=>"front flip"],["Digit7",()=>"cash roll"],["Digit8",()=>"double front flip"]];
const labels=[...MAIN.map(t=>makeBtn($('tbMain'),t)),...MORE.map(t=>makeBtn($('tbMore'),t)),...PRO.map(t=>makeBtn($('tbPro'),t))];
function relabel(){for(const [b,name] of labels){const t=(name()||'').toUpperCase();if(b.textContent!==t)b.textContent=t;}}

// HOP: hold to fly when you have wings
const hop=$('tbHop');hop.addEventListener('pointerdown',e=>{e.preventDefault();try{hop.setPointerCapture(e.pointerId);}catch(_){}down('Space');hop.classList.add('hit');});
for(const ev of ['pointerup','pointercancel','lostpointercapture'])hop.addEventListener(ev,()=>{up('Space');hop.classList.remove('hit');});
$('tbProBtn').onclick=()=>{const m=$('tbPro');m.classList.toggle('hidden');$('tbProBtn').textContent=m.classList.contains('hidden')?'PRO ★':'PRO ▾';};
$('tbMoreBtn').onclick=()=>{const m=$('tbMore');m.classList.toggle('hidden');$('tbMoreBtn').textContent=m.classList.contains('hidden')?'MORE ▴':'LESS ▾';};

// joystick: up pushes, down brakes, left/right steer
const stick=$('tbStick'),knob=$('tbKnob'),held={KeyW:false,KeyS:false,KeyA:false,KeyD:false};let sid=null;
function setHeld(k,on){if(held[k]===on)return;held[k]=on;on?down(k):up(k);}
function moveStick(e){const r=stick.getBoundingClientRect(),R=r.width/2;let dx=e.clientX-(r.left+R),dy=e.clientY-(r.top+R);const d=Math.hypot(dx,dy),m=R*.62;if(d>m){dx*=m/d;dy*=m/d;}
  knob.style.transform=`translate(${dx}px,${dy}px)`;const t=R*.22;setHeld('KeyW',dy<-t);setHeld('KeyS',dy>t*1.6);setHeld('KeyA',dx<-t);setHeld('KeyD',dx>t);}
function endStick(){sid=null;knob.style.transform='';for(const k in held)setHeld(k,false);}
stick.addEventListener('pointerdown',e=>{e.preventDefault();sid=e.pointerId;try{stick.setPointerCapture(sid);}catch(_){}moveStick(e);});
stick.addEventListener('pointermove',e=>{if(e.pointerId===sid)moveStick(e);});
for(const ev of ['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(ev,e=>{if(e.pointerId===sid)endStick();});

const tog=$('tbToggle');function applyHidden(){root.classList.toggle('off',hidden);tog.textContent=hidden?'🕹 SHOW BUTTONS':'✕ HIDE BUTTONS';}
tog.onclick=()=>{hidden=!hidden;try{localStorage.setItem('tbButtonsHidden',hidden?'1':'0');}catch(e){}if(hidden)endStick();applyHidden();};applyHidden();

// only while riding (not on the start screen or with a menu open)
const isHidden=id=>{const el=$(id);return !el||el.classList.contains('hidden');};
setInterval(()=>{const riding=!isHidden('hud')&&isHidden('drawer')&&isHidden('help')&&isHidden('clipCard')&&isHidden('photoCard');root.classList.toggle('away',!riding);if(!riding&&sid!=null)endStick();relabel();},250);
relabel();
})();
