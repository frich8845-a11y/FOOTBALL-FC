(() => {
  'use strict';
  const canvas = document.getElementById('pitch');
  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('overlay');
  const playButton = document.getElementById('play-button');
  const overlayTitle = document.getElementById('overlay-title');
  const overlayCopy = document.getElementById('overlay-copy');
  const clockEl = document.getElementById('clock');
  const periodEl = document.getElementById('period');
  const scoreEls = [document.getElementById('home-score'), document.getElementById('away-score')];
  const pauseButton = document.getElementById('pause-button');
  const goalFlash = document.getElementById('goal-flash');
  const W = canvas.width, H = canvas.height, goalTop = 228, goalBottom = 372;
  const keys = new Set();
  const touchKeys = new Set();
  const home = {x:270,y:300,vx:0,vy:0,r:21,speed:255,fx:1,fy:0,color:'#77c7ff',shirt:'#d9f3ff',number:'9',keeper:false};
  const rival = {x:730,y:300,vx:0,vy:0,r:21,speed:190,fx:-1,fy:0,color:'#ff7770',shirt:'#fff0ed',number:'7',keeper:false};
  const ball = {x:500,y:300,vx:0,vy:0,r:12,spin:0};
  let scores=[0,0],timeLeft=90,active=false,paused=false,last=0,aiKick=0,userKick=0,flashTimer=0,goalTimer=0,audioOn=false,audioCtx=null;
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  const len=(x,y)=>Math.hypot(x,y);

  function resetPositions(){home.x=270;home.y=300;home.vx=home.vy=0;home.fx=1;home.fy=0;rival.x=730;rival.y=300;rival.vx=rival.vy=0;rival.fx=-1;rival.fy=0;ball.x=500;ball.y=300;ball.vx=ball.vy=0;}
  function updateScore(){scoreEls[0].textContent=scores[0];scoreEls[1].textContent=scores[1];}
  function formatTime(t){const s=Math.max(0,Math.ceil(t));return `0${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;}
  function begin(){scores=[0,0];timeLeft=90;paused=false;active=true;resetPositions();updateScore();overlay.classList.add('hidden');pauseButton.hidden=false;periodEl.textContent='FIRST HALF';last=performance.now();requestAnimationFrame(loop);}
  function finish(){active=false;paused=false;pauseButton.hidden=true;overlayTitle.innerHTML=scores[0]===scores[1]?'A DRAW.<br><em>REMATCH?</em>':scores[0]>scores[1]?'YOU ARE<br><em>CHAMPIONS.</em>':'THE RIVALS<br><em>TAKE IT.</em>';overlayCopy.textContent=`Full time: ${scores[0]} — ${scores[1]}. ${scores[0]>=scores[1]?'The crowd is on its feet.':'The next match is yours to win.'}`;playButton.innerHTML='PLAY AGAIN <span>→</span>';overlay.classList.remove('hidden');periodEl.textContent='FULL TIME';}
  function togglePause(){if(!active)return;paused=!paused;pauseButton.textContent=paused?'▶':'Ⅱ';pauseButton.setAttribute('aria-label',paused?'Resume game':'Pause game');if(paused){overlayTitle.innerHTML='TAKE A<br><em>BREATHER.</em>';overlayCopy.textContent='The match is paused. Ready when you are.';playButton.innerHTML='RESUME <span>→</span>';overlay.classList.remove('hidden');}else{overlay.classList.add('hidden');last=performance.now();requestAnimationFrame(loop);}}
  function sound(freq=440,duration=.11){if(!audioOn)return;try{audioCtx ||= new (window.AudioContext||window.webkitAudioContext)();const osc=audioCtx.createOscillator(),gain=audioCtx.createGain();osc.type='sine';osc.frequency.value=freq;gain.gain.setValueAtTime(.08,audioCtx.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+duration);osc.connect(gain);gain.connect(audioCtx.destination);osc.start();osc.stop(audioCtx.currentTime+duration);}catch(_){}}

  function field(){
    ctx.fillStyle='#17442b';ctx.fillRect(0,0,W,H);
    for(let i=0;i<10;i++){ctx.fillStyle=i%2?'#ffffff06':'#00000006';ctx.fillRect(30+i*94,18,94,H-36);}
    ctx.strokeStyle='#d9f3dc88';ctx.lineWidth=2;ctx.strokeRect(30,18,W-60,H-36);ctx.beginPath();ctx.moveTo(W/2,18);ctx.lineTo(W/2,H-18);ctx.stroke();
    ctx.beginPath();ctx.arc(W/2,H/2,76,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#e8f5e9';ctx.beginPath();ctx.arc(W/2,H/2,3,0,Math.PI*2);ctx.fill();
    [18, W-18].forEach(x=>{ctx.fillStyle='#b9e8c844';ctx.fillRect(x-16,goalTop,32,goalBottom-goalTop);ctx.strokeStyle='#e7f2e7';ctx.lineWidth=3;ctx.strokeRect(x-11,goalTop,22,goalBottom-goalTop);});
    ctx.strokeStyle='#d9f3dc88';ctx.lineWidth=2;ctx.strokeRect(30,180,120,240);ctx.strokeRect(W-150,180,120,240);ctx.strokeRect(30,230,54,140);ctx.strokeRect(W-84,230,54,140);
    ctx.fillStyle='#e8f5e9';[[150,300],[W-150,300]].forEach(([x,y])=>{ctx.beginPath();ctx.arc(x,y,3,0,Math.PI*2);ctx.fill();});
    ctx.fillStyle='#e4f2dc';ctx.font='800 10px DM Sans, sans-serif';ctx.textAlign='center';ctx.fillText('HOME END',86,45);ctx.fillText('AWAY END',914,45);
  }
  function drawPlayer(p,isHome){
    ctx.save();ctx.translate(p.x,p.y);ctx.shadowColor='#0008';ctx.shadowBlur=12;ctx.shadowOffsetY=6;
    ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(0,0,p.r,0,Math.PI*2);ctx.fill();ctx.shadowColor='transparent';
    ctx.strokeStyle=p.shirt;ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,p.r-4,0,Math.PI*2);ctx.stroke();
    ctx.fillStyle='#0d1d16';ctx.font='900 15px Barlow Condensed, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(p.number,0,1);
    ctx.strokeStyle='#f4f7f3';ctx.lineWidth=3;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(p.fx*15,p.fy*15);ctx.lineTo(p.fx*23,p.fy*23);ctx.stroke();
    if(isHome){ctx.fillStyle='#d8f6a0';ctx.beginPath();ctx.arc(0,-p.r-7,3,0,Math.PI*2);ctx.fill();}
    ctx.restore();
  }
  function drawBall(){ctx.save();ctx.translate(ball.x,ball.y);ctx.rotate(ball.spin);ctx.shadowColor='#0009';ctx.shadowBlur=8;ctx.shadowOffsetY=3;ctx.fillStyle='#f8f6e9';ctx.beginPath();ctx.arc(0,0,ball.r,0,Math.PI*2);ctx.fill();ctx.shadowColor='transparent';ctx.strokeStyle='#18221b';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(-7,-3);ctx.lineTo(-2,-8);ctx.lineTo(5,-6);ctx.lineTo(8,0);ctx.lineTo(3,7);ctx.lineTo(-5,6);ctx.closePath();ctx.stroke();ctx.restore();}
  function render(){field();drawPlayer(home,true);drawPlayer(rival,false);drawBall();}

  function movePlayer(p,dx,dy,speed,dt){const m=len(dx,dy);if(m){dx/=m;dy/=m;p.fx=dx;p.fy=dy;}const targetX=dx*speed,targetY=dy*speed,blend=Math.min(1,dt*11);p.vx+=(targetX-p.vx)*blend;p.vy+=(targetY-p.vy)*blend;p.x=clamp(p.x+p.vx*dt,55,W-55);p.y=clamp(p.y+p.vy*dt,48,H-48);}
  function playerBall(p){let dx=ball.x-p.x,dy=ball.y-p.y,d=len(dx,dy),min=p.r+ball.r;if(d<min&&d>0){const nx=dx/d,ny=dy/d;ball.x=p.x+nx*min;ball.y=p.y+ny*min;ball.vx+=p.vx*.48+nx*35;ball.vy+=p.vy*.48+ny*35;}}
  function kick(p,ai=false){const now=performance.now();if(ai?now-aiKick<500:now-userKick<330)return;const d=len(ball.x-p.x,ball.y-p.y);if(d>75)return;const nx=ball.x-p.x,ny=ball.y-p.y,n=len(nx,ny)||1;let ax,ay;if(ai){ax=1;ay=(300-ball.y)/220;}else{ax=p.fx;ay=p.fy;if(Math.abs(ax)<.15)ax=1;}
    const aimLen=len(ax,ay)||1;ax/=aimLen;ay/=aimLen;const mix=clamp((d-20)/70,0,.32);const fx=ax*(1-mix)+(nx/n)*mix,fy=ay*(1-mix)+(ny/n)*mix,fl=len(fx,fy)||1;ball.vx=fx/fl*(ai?510:650)+p.vx*.28;ball.vy=fy/fl*(ai?510:650)+p.vy*.28;if(ai)aiKick=now;else userKick=now;sound(300,.08);}
  function thinkAI(dt){const dx=ball.x-rival.x,dy=ball.y-rival.y,d=len(dx,dy);let tx=ball.x,ty=ball.y;if(ball.x<500){tx=clamp(ball.x+120,550,850);ty=clamp(ball.y+((ball.y-300)*.15),90,510);}if(d<65)kick(rival,true);movePlayer(rival,tx-rival.x,ty-rival.y,rival.speed,dt);}
  function physics(dt){const sprint=(keys.has('shift')||touchKeys.has('shift'))?1.32:1;let dx=(keys.has('d')||keys.has('arrowright')||touchKeys.has('right')?1:0)-(keys.has('a')||keys.has('arrowleft')||touchKeys.has('left')?1:0),dy=(keys.has('s')||keys.has('arrowdown')||touchKeys.has('down')?1:0)-(keys.has('w')||keys.has('arrowup')||touchKeys.has('up')?1:0);movePlayer(home,dx,dy,home.speed*sprint,dt);thinkAI(dt);playerBall(home);playerBall(rival);
    ball.x+=ball.vx*dt;ball.y+=ball.vy*dt;ball.vx*=Math.pow(.985,dt*60);ball.vy*=Math.pow(.985,dt*60);ball.spin+=len(ball.vx,ball.vy)*dt*.003;
    if(ball.y<30+ball.r){ball.y=30+ball.r;ball.vy=Math.abs(ball.vy)*.72;}if(ball.y>H-30-ball.r){ball.y=H-30-ball.r;ball.vy=-Math.abs(ball.vy)*.72;}
    if(ball.x<30+ball.r||ball.x>W-30-ball.r){if(ball.y>goalTop&&ball.y<goalBottom){if(ball.x<500){scores[1]++;showGoal('RIVALS FC SCORE!');}else{scores[0]++;showGoal('GOAL!');}updateScore();resetPositions();sound(660,.3);goalTimer=performance.now()+1500;}else{ball.x=clamp(ball.x,30+ball.r,W-30-ball.r);ball.vx*=-.72;}}
    if(keys.has(' ')||touchKeys.has('kick'))kick(home,false);
  }
  function showGoal(text){goalFlash.textContent=text;goalFlash.classList.add('show');flashTimer=performance.now()+1050;}
  function loop(now){if(!active||paused)return;const dt=Math.min((now-last)/1000,.04);last=now;if(goalTimer&&now<goalTimer){render();requestAnimationFrame(loop);return;}goalTimer=0;timeLeft-=dt;clockEl.textContent=formatTime(timeLeft);if(timeLeft<=0){timeLeft=0;clockEl.textContent='00:00';render();finish();return;}physics(dt);if(flashTimer&&now>flashTimer){goalFlash.classList.remove('show');flashTimer=0;}render();requestAnimationFrame(loop);}

  playButton.addEventListener('click',()=>{if(paused){paused=false;overlay.classList.add('hidden');pauseButton.textContent='Ⅱ';pauseButton.setAttribute('aria-label','Pause game');last=performance.now();requestAnimationFrame(loop);}else begin();});
  pauseButton.addEventListener('click',togglePause);
  document.getElementById('restart-button').addEventListener('click',()=>{overlayTitle.innerHTML='TAKE THE<br><em>SHOT.</em>';overlayCopy.textContent='One pitch. One opponent. Make every touch count.';playButton.innerHTML='KICK OFF <span>→</span>';begin();});
  document.getElementById('mobile-kick').addEventListener('pointerdown',e=>{e.preventDefault();touchKeys.add('kick');});
  ['pointerup','pointercancel','pointerleave'].forEach(type=>document.getElementById('mobile-kick').addEventListener(type,()=>touchKeys.delete('kick')));
  document.querySelectorAll('.d-pad button').forEach(button=>{const key=button.dataset.key;button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);touchKeys.add(key);});['pointerup','pointercancel','lostpointercapture'].forEach(type=>button.addEventListener(type,()=>touchKeys.delete(key)));});
  document.addEventListener('keydown',e=>{const key=e.key.toLowerCase();if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(key))e.preventDefault();keys.add(key);if(key==='escape'||key==='p')togglePause();});
  document.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',()=>{keys.clear();touchKeys.clear();});
  document.getElementById('sound-button').addEventListener('click',e=>{audioOn=!audioOn;e.currentTarget.setAttribute('aria-pressed',String(audioOn));e.currentTarget.setAttribute('aria-label',audioOn?'Turn sound off':'Turn sound on');e.currentTarget.querySelector('span').textContent=audioOn?'Sound on':'Sound off';sound(520,.08);});
  clockEl.textContent=formatTime(timeLeft);render();
})();
