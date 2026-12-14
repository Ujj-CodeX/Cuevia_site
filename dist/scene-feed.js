// Hero insight feed: three plain-language signal cards appear one by one, hold, then loop.
// Previous visuals: scene-glass.js (glass prism) and scene-journey.js (signal journey).
const items=[...document.querySelectorAll('.ic')],motion=document.getElementById('motion'),
  reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
let running=!reduce,visible=false,timers=[];
function clear(){timers.forEach(clearTimeout);timers=[]}
function showAll(){clear();items.forEach(el=>el.classList.add('show'))}
function cycle(){
  clear();
  items.forEach(el=>el.classList.remove('show'));
  items.forEach((el,k)=>timers.push(setTimeout(()=>el.classList.add('show'),450+k*1000)));
  const hold=450+items.length*1000+8000;
  timers.push(setTimeout(()=>items.forEach(el=>el.classList.remove('show')),hold));
  timers.push(setTimeout(cycle,hold+900));
}
function update(){if(running&&visible&&!document.hidden){if(!timers.length)cycle()}else showAll()}
function sync(){motion.textContent=running?'Ⅱ':'▶';motion.setAttribute('aria-label',running?'Pause animation':'Play animation');update()}
motion.onclick=()=>{running=!running;sync()};
new IntersectionObserver(([e])=>{visible=e.isIntersecting;update()},{threshold:.3}).observe(document.querySelector('.feed'));
document.addEventListener('visibilitychange',update);
showAll();sync();
