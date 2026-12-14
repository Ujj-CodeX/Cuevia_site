const canvas=document.querySelector('canvas'),c=canvas.getContext('2d'),motion=document.querySelector('#motion'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
let running=!reduce.matches,visible=true,clock=0,last=0,raf=0,dx=0,dy=0,yaw=.72,pitch=.34,w,h;

// One pair at a time, strictly in sequence: raw activity enters Cuevia on the left,
// the prism pulses, and only then does its matching pattern leave on the right.
const pairs=[
  {raw:'Repeat visits',out:'Growing interest',lane:-0.55,curveIdx:5,accent:false},
  {raw:'Quick exits',out:'Early fatigue',lane:0.5,curveIdx:13,accent:true},
  {raw:'Single visit',out:'Needs evidence',lane:-0.1,curveIdx:9,accent:false}
];
const IN_DUR=3.8,PROC=0.6,OUT_DUR=3.8,REST=0.7,SLOT=IN_DUR+PROC+OUT_DUR+REST;
function activePair(t){const T=t%(SLOT*pairs.length),idx=Math.floor(T/SLOT);return {idx,local:T-idx*SLOT}}

function size(){let d=Math.min(2,devicePixelRatio);w=canvas.clientWidth;h=canvas.clientHeight;canvas.width=w*d;canvas.height=h*d;c.setTransform(d,0,0,d,0,0);draw()}
function dot(x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}

// Draws a crisp screen-space pill below (sx, sy), clamped safely inside the viewport width
function drawScreenTag(sx,sy,text,alpha,accent,isSolved,compact){
  if(alpha<=0.02)return;
  const light=document.documentElement.dataset.theme==='light';
  c.save();
  c.globalAlpha=alpha;
  const fs=compact?12.5:13.5;
  c.font=(isSolved?'600':'500')+' '+fs+'px Rethink, sans-serif';
  const tw=c.measureText(text).width;
  const padX=compact?10:11,ph=compact?25:27,pw=tw+padX*2;
  const gap=compact?10:11;
  const margin=10;
  let rx=sx-pw/2;
  if(rx<margin)rx=margin;
  if(rx+pw>w-margin)rx=w-margin-pw;
  let ry=sy+gap;
  if(ry+ph>h-8)ry=sy-ph-gap;

  c.beginPath();
  c.roundRect(rx,ry,pw,ph,ph/2);
  if(light){
    if(isSolved){
      c.fillStyle=accent?'rgba(255,238,233,0.97)':'rgba(238,241,255,0.97)';
      c.strokeStyle=accent?'rgba(229,106,77,0.85)':'rgba(78,94,218,0.72)';
    }else{
      c.fillStyle='rgba(255,255,255,0.95)';
      c.strokeStyle=accent?'rgba(229,106,77,0.55)':'rgba(120,132,200,0.5)';
    }
  }else if(isSolved){
    c.fillStyle=accent?'rgba(54,24,36,0.96)':'rgba(16,21,62,0.96)';
    c.strokeStyle=accent?'rgba(255,150,122,0.95)':'rgba(155,167,255,0.88)';
  }else{
    c.fillStyle='rgba(12,15,40,0.94)';
    c.strokeStyle=accent?'rgba(255,150,122,0.68)':'rgba(165,177,255,0.58)';
  }
  c.fill();
  c.lineWidth=1.2;
  c.stroke();

  c.fillStyle=light?(accent?'#9c351e':'#1a225c'):(isSolved?(accent?'#ffe2d9':'#ffffff'):(accent?'#ffd2c4':'#e2e6ff'));
  c.textAlign='center';
  c.textBaseline='middle';
  c.fillText(text,rx+pw/2,ry+ph/2+0.5);
  c.restore();
}

function draw(){
  c.clearRect(0,0,w,h);
  const compact=w<640;
  const cx=w/2,cy=h*(compact?0.55:0.5);
  // Tighter horizontal geometry on small screens so the prism stays large and legible
  const spanX=compact?300:505;
  const spanY=compact?88:120;
  const scale=compact?Math.min(w/660,h/310):Math.min(w/1150,h/365);
  const toScreen=(x,y)=>[cx+x*scale,cy+y*scale];

  c.save();
  c.translate(cx,cy);
  c.scale(scale,scale);

  let co=Math.cos(yaw),si=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
  function point(x,y,z){return [x*co+z*si,y*cp+(-x*si+z*co)*sp]}
  let origin=point(0,10,13),t=clock;
  let screenTag=null;

  // Ambient left-side raw activity particles
  const ambCount=compact?14:24;
  for(let i=0;i<ambCount;i++){
    let u=(i*.618+t*.115)%1,z=(compact?50:72)*Math.sin(i*4.2+t*.6)*(1-u);
    let x=-spanX+u*spanX,y=((compact?72:98)*Math.sin(i*2.2+t*.3)+z*.3)*(1-u*u)+10*u;
    c.globalAlpha=Math.min(1,u*10)*(.55+z/320);
    dot(x,y,(compact?4.8:4.4)+z/38,i%5?'#9ca9ff':'#ff967a');
  }

  // Active raw activity dot moving left -> Cuevia
  const {idx:ai,local}=activePair(t),P=pairs[ai];
  if(local<IN_DUR){
    let k=local/IN_DUR,u=k*0.82;
    let x=-spanX+u*(spanX-10);
    let wobble=8*Math.sin(t*.8+ai*1.7)*(1-u);
    let y=(P.lane*(compact?78:106)+wobble)*(1-u*u)+10*u;
    let alpha=Math.min(1,k/0.1)*Math.min(1,(1-k)/0.12);
    c.globalAlpha=Math.min(1,alpha*1.2);
    dot(x,y,compact?6.4:5.6,P.accent?'#ff967a':'#c0c9ff');
    const [sx,sy]=toScreen(x,y);
    screenTag={sx,sy,text:P.raw,alpha,accent:P.accent,isSolved:false};
  }
  c.globalAlpha=1;

  // Prism pulse while Cuevia processes the activity
  const pd=local-(IN_DUR-0.25),pulse=pd>0&&pd<PROC+0.5?Math.sin(Math.PI*pd/(PROC+0.5)):0;

  // Center: Cuevia transparent glass prism
  const pSize=compact?190:220,half=pSize/2;
  let g=c.createLinearGradient(-half,-half,half*.84,half*.98);
  ['#c5d5ff','#5268ea','#182185','#7995ff','#2036bc'].forEach((v,i)=>g.addColorStop(i/4,v));
  for(let z=-13;z<=13;z+=1){
    c.save();c.transform(co,-si*sp,0,cp,z*si,z*co*sp);
    c.beginPath();c.roundRect(-half,-half,pSize,pSize,18);
    c.fillStyle=g;c.globalAlpha=z===13?.52+.3*pulse:.035+.03*pulse;c.fill();
    if(Math.abs(z)===13){c.globalAlpha=.82;c.strokeStyle=pulse>.05&&z===13?(P.accent?'#ffc2b2':'#dfe7ff'):'#bbd1ff';c.lineWidth=1.6+1.4*pulse;c.stroke()}
    if(z===13){c.globalAlpha=1;c.fillStyle='#fff';c.font='700 '+(compact?34:40)+'px Rethink, sans-serif';c.textAlign='center';c.textBaseline='alphabetic';c.fillText('Cuevia',0,compact?-32:-40)}
    c.restore()
  }

  // Right side: output curves + ambient dots
  const curveCount=compact?11:19;
  const mid=(curveCount-1)/2;
  const curveFns=[];
  const cp1=spanX*0.4,cp2=spanX*0.68;
  for(let i=0;i<curveCount;i++){
    let n=(i-mid)/mid,X=spanX-(compact?24:40)*n*n,Y=n*spanY+5*Math.sin(i+t*.55);
    let fn=u=>{let v=1-u;return [v**3*origin[0]+3*v*v*u*cp1+3*v*u*u*cp2+u**3*X,origin[1]+(Y-origin[1])*u*u*(3-2*u)]};
    curveFns[i]=fn;
    const isCoralCurve=compact?(i===3||i===7):(i===6||i===13);
    c.beginPath();c.moveTo(...origin);c.bezierCurveTo(cp1,origin[1],cp2,Y,X,Y);
    c.lineWidth=compact?1.2:1.05;c.strokeStyle=isCoralCurve?'#ff967ab5':'#8b9bff99';c.stroke();
    dot(X,Y,2.5,'#bbcaff');
    dot(...fn((t*.18+i*.347)%1),compact?2.5:2.1,i%3?'#fff':'#ff967a');
  }
  dot(...origin,6+5*pulse,'#ff967a');

  // Matching pattern leaves Cuevia -> right, right after the pulse
  const outT=local-IN_DUR-PROC;
  if(outT>=0&&outT<OUT_DUR){
    let k=outT/OUT_DUR,u=0.22+k*0.76;
    let cIdx=compact?Math.min(curveCount-1,Math.round(P.curveIdx*(curveCount-1)/18)):P.curveIdx;
    let [px,py]=curveFns[cIdx](u);
    let alpha=Math.min(1,k/0.1)*Math.min(1,(1-k)/0.12);
    c.globalAlpha=Math.min(1,alpha*1.2);
    dot(px,py,compact?6.4:5.6,P.accent?'#ff967a':'#a8b3ff');
    const [sx,sy]=toScreen(px,py);
    screenTag={sx,sy,text:P.out,alpha,accent:P.accent,isSolved:true};
  }
  c.globalAlpha=1;
  c.restore();

  // Render crisp, unscaled word pill in screen coordinates so it is always readable on mobile
  if(screenTag){
    drawScreenTag(screenTag.sx,screenTag.sy,screenTag.text,screenTag.alpha,screenTag.accent,screenTag.isSolved,compact);
  }
}

function frame(now){raf=0;if(!visible||!running||document.hidden)return;let dt=Math.min(.045,(now-last)/1000);last=now;clock+=dt;yaw+=(.72+dx*.42+.11*Math.sin(clock*.83)-yaw)*.08;pitch+=(.34+dy*.24+.043*Math.cos(clock)-pitch)*.08;draw();start()}
function start(){if(!raf&&visible&&running&&!document.hidden)raf=requestAnimationFrame(frame)}
canvas.onpointermove=e=>{if(e.pointerType==='mouse'){dx=e.offsetX/w*2-1;dy=e.offsetY/h*2-1}};canvas.onpointerleave=()=>dx=dy=0;
function sync(){motion.textContent=running?'Ⅱ':'▶';motion.setAttribute('aria-label',running?'Pause animation':'Play animation');start()}
motion.onclick=()=>{running=!running;sync()};window.redrawScene=draw;new ResizeObserver(size).observe(canvas);new IntersectionObserver(([e])=>{visible=e.isIntersecting;start()}).observe(canvas);document.addEventListener('visibilitychange',start);size();sync();document.fonts.ready.then(draw)
