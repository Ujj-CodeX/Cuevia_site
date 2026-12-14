// Signal maturity journey: one visitor's sessions build an evidence-aware signal card.
// Illustrative data only. Previous glass animation kept in scene-glass.js.
const data=[
  {day:'Day 1 · Session 1',events:['Viewed trail shoes'],
   int:['Insufficient evidence','Pending','warn'],intent:['Discovery','Inferred'],rhy:['First visit','Pending'],
   ev:'1 event · 1 session',pct:8,mat:0,
   diff:'<s>“Loves trail running”</s> One view isn’t a preference. Cuevia waits for evidence.'},
  {day:'Day 3 · Session 2',events:['Searched “trail shoes”','Viewed 2 items'],
   int:['Possible: trail running','Provisional'],intent:['Discovery','Inferred'],rhy:['Returned after 2 days','Observed'],
   ev:'4 events · 2 sessions',pct:30,mat:1,
   diff:'An early signal, clearly labelled provisional, never presented as fact.'},
  {day:'Day 6 · Session 3',events:['Compared 2 items','Saved 1'],
   int:['Emerging: trail running','Inferred'],intent:['Research / comparing','Inferred'],rhy:['3 visits in 6 days','Observed'],
   ev:'7 events · 3 sessions',pct:55,mat:1,
   diff:'Comparing isn’t buying. Labelled as research, not purchase intent.'},
  {day:'Day 11 · Session 4',events:['Returned to saved item'],
   int:['Strengthening','Inferred'],intent:['Re-engagement','Inferred'],rhy:['Revisited saved item','Observed'],
   ev:'9 events · 4 sessions',pct:76,mat:1,
   diff:'Revisits are observed facts, kept separate from predictions.'},
  {day:'Day 18 · Session 5',events:['Read 3 trail guides'],
   int:['Strengthening: trail running','Supported'],intent:['Consumption · guides','Inferred'],rhy:['Returns ~every 4 days','Observed'],
   ev:'13 events · 5 sessions · 18 days',pct:100,mat:2,
   diff:'✓ Enough evidence to act on. Your team decides what to do with it.'}
];
const $=id=>document.getElementById(id),tl=$('tl'),stepsEl=$('steps'),motion=$('motion'),flow=$('flow'),
  reduce=matchMedia('(prefers-reduced-motion: reduce)').matches,
  TAG={Observed:'obs',Inferred:'',Provisional:'pend',Pending:'pend',Supported:'sup'};
tl.innerHTML=data.map(d=>'<li><span class="day">'+d.day+'</span><div class="chips">'+d.events.map(e=>'<span>'+e+'</span>').join('')+'</div></li>').join('');
stepsEl.innerHTML=data.map((d,k)=>'<button aria-label="Show session '+(k+1)+'">'+(k+1)+'</button>').join('');
const lis=[...tl.children],btns=[...stepsEl.children],mats=[...$('mat').children];
let i=0,running=!reduce,visible=false,timer=0;
function re(el){el.classList.remove('swap');void el.offsetWidth;el.classList.add('swap')}
function set(key,[v,tag,kind]){const s=$('v-'+key),t=$('t-'+key);s.textContent=v;s.className=kind==='warn'?'warn':'';t.textContent=tag;t.className='tag '+(TAG[tag]||'');re(s);re(t)}
function render(){
  const d=data[i];
  lis.forEach((li,k)=>li.className=k<i?'on':k===i?'on now':'');
  btns.forEach((b,k)=>b.setAttribute('aria-current',k===i));
  mats.forEach((m,k)=>m.className=k<d.mat?'done':k===d.mat?'cur':'');
  set('int',d.int);set('intent',d.intent);set('rhy',d.rhy);
  $('bar').style.width=d.pct+'%';$('evtxt').textContent=d.ev;re($('evtxt'));
  $('diff').innerHTML=d.diff;re($('diff'));
  flow.classList.remove('go');void flow.offsetWidth;flow.classList.add('go');
}
function schedule(){clearTimeout(timer);if(running&&visible&&!document.hidden)timer=setTimeout(()=>{i=(i+1)%data.length;render();schedule()},i===data.length-1?6000:3800)}
function sync(){motion.textContent=running?'Ⅱ':'▶';motion.setAttribute('aria-label',running?'Pause animation':'Play animation');schedule()}
btns.forEach((b,k)=>b.onclick=()=>{i=k;render();running=false;sync()});
motion.onclick=()=>{running=!running;sync()};
new IntersectionObserver(([e])=>{visible=e.isIntersecting;schedule()},{threshold:.35}).observe(tl.closest('.stage'));
document.addEventListener('visibilitychange',schedule);
render();sync();
