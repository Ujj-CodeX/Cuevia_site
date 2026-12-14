const canvas=document.querySelector('canvas'),c=canvas.getContext('2d'),motion=document.querySelector('#motion'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
let running=!reduce.matches,visible=true,clock=0,last=0,raf=0,dx=0,dy=0,yaw=.72,pitch=.34,w,h;

// Evenly spaced raw, unfiltered visit activity flowing into Cuevia (left -> center)
const rawFlow=[
  {text:'3rd visit today',lane:-0.78,phase:0.00,accent:false},
  {text:'bounced in 8s',lane:0.62,phase:0.20,accent:true},
  {text:'repeated search',lane:-0.22,phase:0.40,accent:false},
  {text:'saved, no return',lane:0.18,phase:0.60,accent:true},
  {text:'viewed & left',lane:-0.58,phase:0.80,accent:false}
];

// Evenly spaced meaningful behavioural patterns solved by Cuevia (center -> right)
const solvedFlow=[
  {curveIdx:3,text:'Growing interest',phase:0.05,accent:false},
  {curveIdx:6,text:'Repeat visit cadence',phase:0.25,accent:true},
  {curveIdx:9,text:'Low data · Provisional',phase:0.45,accent:false},
  {curveIdx:13,text:'Early fatigue signal',phase:0.65,accent:true},
  {curveIdx:16,text:'Returning cohort',phase:0.85,accent:false}
];

function size(){let d=Math.min(2,devicePixelRatio);w=canvas.clientWidth;h=canvas.clientHeight;canvas.width=w*d;canvas.height=h*d;c.setTransform(d,0,0,d,0,0);draw()}
function dot(x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}

function drawTag(x,y,text,alpha,accent,align,isSolved){
  if(alpha<=0.02)return;
  c.save();
  c.globalAlpha=alpha;
  c.font=(isSolved?'600':'500')+' 14.5px Rethink, sans-serif';
  const tw=c.measureText(text).width;
  const padX=12,ph=28,pw=tw+padX*2;
  const gap=5;
  const rx=align==='right'?x-pw-gap:x+gap;
  const ry=y-ph/2;

  c.beginPath();
  c.roundRect(rx,ry,pw,ph,14);
  if(isSolved){
    c.fillStyle=accent?'rgba(54,24,36,0.95)':'rgba(16,21,62,0.95)';
    c.strokeStyle=accent?'rgba(255,150,122,0.95)':'rgba(155,167,255,0.88)';
  }else{
    c.fillStyle='rgba(12,15,40,0.92)';
    c.strokeStyle=accent?'rgba(255,150,122,0.68)':'rgba(165,177,255,0.58)';
  }
  c.fill();
  c.lineWidth=1.25;
  c.stroke();

  c.fillStyle=isSolved?(accent?'#ffe2d9':'#ffffff'):(accent?'#ffd2c4':'#e2e6ff');
  c.textAlign='left';
  c.textBaseline='middle';
  c.fillText(text,rx+padX,y+0.5);
  c.restore();
}

function draw(){
  c.clearRect(0,0,w,h);c.save();c.translate(w/2,h*.5);
  let scale=Math.min(w/1150,h/365);c.scale(scale,scale);
  let co=Math.cos(yaw),si=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
  // Orthographic projection of the rounded glass solid, rotated about Y and X.
  function point(x,y,z){return [x*co+z*si,y*cp+(-x*si+z*co)*sp]}
  let origin=point(0,10,13),t=clock;
  const compact=w<640;

  // Ambient left-side raw activity particles
  for(let i=0;i<24;i++){
    let u=(i*.618+t*.115)%1,z=72*Math.sin(i*4.2+t*.6)*(1-u);
    let x=-508+u*508,y=(98*Math.sin(i*2.2+t*.3)+z*.3)*(1-u*u)+10*u;
    c.globalAlpha=Math.min(1,u*10)*(.55+z/320);
    dot(x,y,4.4+z/38,i%5?'#9ca9ff':'#ff967a');
  }

  // Tagged raw-activity dots moving left -> Cuevia (1-2 visible per frame, calm pace)
  c.globalAlpha=1;
  const rawCycle=2.85;
  rawFlow.forEach((item,idx)=>{
    if(compact&&idx%2===1)return;
    let u=(idx*(rawCycle/rawFlow.length)+t*.115)%rawCycle;
    if(u>0.86)return;
    let x=-505+u*495;
    let wobble=8*Math.sin(t*.8+idx*1.7)*(1-u);
    let y=(item.lane*106+wobble)*(1-u*u)+10*u;
    let fadeIn=Math.min(1,Math.max(0,(u-0.01)/0.08));
    let fadeOut=Math.min(1,Math.max(0,(0.85-u)/0.12));
    let alpha=fadeIn*fadeOut;
    c.globalAlpha=Math.min(1,alpha*1.2);
    dot(x,y,5.4,item.accent?'#ff967a':'#c0c9ff');
    drawTag(x,y,item.text,alpha,item.accent,'left',false);
  });
  c.globalAlpha=1;

  // Center: Cuevia 3D glass prism
  for(let z=-13;z<=13;z+=2){
    c.save();c.transform(co,-si*sp,0,cp,z*si,z*co*sp);
    let g=c.createLinearGradient(-110,-110,92,108);
    ['#c5d5ff','#5268ea','#182185','#7995ff','#2036bc'].forEach((v,i)=>g.addColorStop(i/4,v));
    c.beginPath();c.roundRect(-110,-110,220,220,18);
    c.fillStyle=g;c.globalAlpha=z===13?.52:.054;c.fill();
    if(Math.abs(z)===13){c.globalAlpha=.82;c.strokeStyle='#bbd1ff';c.lineWidth=1.6;c.stroke()}
    if(z===13){c.globalAlpha=1;c.fillStyle='#fff';c.font='700 40px Rethink, sans-serif';c.textAlign='center';c.textBaseline='alphabetic';c.fillText('Cuevia',0,-40)}
    c.restore()
  }

  // Right side: output curves + ambient dots
  const curveFns=[];
  for(let i=0;i<19;i++){
    let n=(i-9)/9,X=505-40*n*n,Y=n*120+5*Math.sin(i+t*.55);
    let fn=u=>{let v=1-u;return [v**3*origin[0]+3*v*v*u*200+3*v*u*u*345+u**3*X,origin[1]+(Y-origin[1])*u*u*(3-2*u)]};
    curveFns[i]=fn;
    c.beginPath();c.moveTo(...origin);c.bezierCurveTo(200,origin[1],345,Y,X,Y);
    c.lineWidth=1.05;c.strokeStyle=i===6||i===13?'#ff967ab5':'#8b9bff99';c.stroke();
    dot(X,Y,2.5,'#bbcaff');
    dot(...fn((t*.18+i*.347)%1),2.1,i%3?'#fff':'#ff967a');
  }
  dot(...origin,6,'#ff967a');

  // Solved behavioural pattern pills emerging from Cuevia -> right (1-2 visible per frame, calm pace)
  const solvedCycle=2.85;
  solvedFlow.forEach((item,idx)=>{
    if(compact&&idx%2===1)return;
    let u=(0.2+idx*(solvedCycle/solvedFlow.length)+t*.115)%solvedCycle;
    if(u<0.22||u>0.98)return;
    let [px,py]=curveFns[item.curveIdx](u);
    let fadeIn=Math.min(1,Math.max(0,(u-0.23)/0.09));
    let fadeOut=Math.min(1,Math.max(0,(0.97-u)/0.10));
    let alpha=fadeIn*fadeOut;
    c.globalAlpha=Math.min(1,alpha*1.2);
    dot(px,py,5.2,item.accent?'#ff967a':'#a8b3ff');
    drawTag(px,py,item.text,alpha,item.accent,'right',true);
  });
  c.globalAlpha=1;
  c.restore()
}

function frame(now){raf=0;if(!visible||!running||document.hidden)return;let dt=Math.min(.045,(now-last)/1000);last=now;clock+=dt;yaw+=(.72+dx*.42+.11*Math.sin(clock*.83)-yaw)*.08;pitch+=(.34+dy*.24+.043*Math.cos(clock)-pitch)*.08;draw();start()}
function start(){if(!raf&&visible&&running&&!document.hidden)raf=requestAnimationFrame(frame)}
canvas.onpointermove=e=>{dx=e.offsetX/w*2-1;dy=e.offsetY/h*2-1};canvas.onpointerleave=()=>dx=dy=0;
function sync(){motion.textContent=running?'Ⅱ':'▶';motion.setAttribute('aria-label',running?'Pause animation':'Play animation');start()}
motion.onclick=()=>{running=!running;sync()};new ResizeObserver(size).observe(canvas);new IntersectionObserver(([e])=>{visible=e.isIntersecting;start()}).observe(canvas);document.addEventListener('visibilitychange',start);size();sync();document.fonts.ready.then(draw)
