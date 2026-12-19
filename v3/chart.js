function setupChart($,format,exact,refresh){
  const key='piano-practice-chart-v3',span=$('span'),unit=$('grain'),kind=$('kind'),line=$('line');
  let date=new Date(),selected=null;
  date.setDate(1);
  let prefs={};
  try{prefs=JSON.parse(localStorage.getItem(key))||{}}catch{}
  let graph=!!prefs.graph,heat=!!prefs.heat;
  $('compare').checked=!!prefs.compare;
  $('compare').onchange=change;
  $('heatBtn').onclick=()=>{heat=true;graph=false;change()};
  if(prefs.year)span.value='year';
  if(prefs.sum)kind.value='sum';
  line.checked=prefs.line!==false;
  function choices(){
    const year=span.value==='year';
    unit.options[0].disabled=year;unit.options[2].disabled=!year;
    unit.value=prefs[span.value+'UnitValue']==='week'?'week':year?'month':'day';
    if(year&&!prefs.yearUnit)unit.value='week';
  }
  choices();
  function change(){
    prefs.heat=heat;prefs.compare=$('compare').checked;
    prefs.graph=graph;prefs.year=span.value==='year';prefs.sum=kind.value==='sum';prefs.line=line.checked;
    if(prefs.year)prefs.yearUnit=true;
    prefs[span.value+'UnitValue']=unit.value;
    localStorage.setItem(key,JSON.stringify(prefs));
    selected=null;refresh();
  }
  $('fit').onclick=()=>{prefs.layout='fit';change()};
  $('wide').onclick=()=>{prefs.layout='wide';change()};
  $('overviewBtn').onclick=()=>{heat=false;graph=false;change()};
  $('chartBtn').onclick=()=>{heat=false;graph=true;change()};
  span.onchange=()=>{choices();change()};
  unit.onchange=kind.onchange=line.onchange=change;
  function move(step){
    date.setMonth(date.getMonth()+step*(span.value==='year'?12:1));change();
  }
  $('earlier').onclick=()=>move(-1);$('later').onclick=()=>move(1);
  $('period').onclick=()=>{date=new Date();date.setDate(1);change()};
  return function draw(rows,goal){
    $('heat').hidden=!heat;$('heatBtn').classList.toggle('active',heat);$('overview').hidden=graph||heat;$('chart').hidden=!graph;
    $('overviewBtn').classList.toggle('active',!graph&&!heat);$('chartBtn').classList.toggle('active',graph);
    if(!graph||$('statisticsView').hidden){selected=null;return}
    if(span.value==='month'&&date>new Date()){date=new Date();date.setDate(1)}
    const y=date.getFullYear(),m=span.value==='year'?null:date.getMonth(),now=new Date();
    $('period').textContent=y+'年'+(m===null?'':(m+1)+'月');
    $('later').disabled=y>now.getFullYear()||y===now.getFullYear()&&(m===null||m>=now.getMonth());
    const {bins,days,total,target}=Practice.series(rows,y,m,unit.value,goal,+now);
    const sum=kind.value==='sum',value=b=>sum?b.sum:b.value,aim=b=>sum?b.target:b.goal;
    const valid=bins.filter(b=>!b.future);
    const compare=$('compare').checked,monthly=m!==null;
    const previous=new Date(y,monthly?m-1:0,1);
    if(!monthly)previous.setFullYear(y-1);
    const py=previous.getFullYear(),pm=previous.getMonth();
    const name=monthly?'前月':'前年';
    $('compareLabel').textContent='━ '+name+'の実績と比較';
    $('comparison').hidden=!compare;
    let prior=[];
    if(compare){
      const end=new Date(py,monthly?pm+1:12,1);
      const prev=Practice.series(rows,py,monthly?pm:null,unit.value,goal,+end);
      prior=prev.bins.map(value);
      const inProgress=y===now.getFullYear()&&(!monthly||m===now.getMonth());
      const month=monthly?pm:now.getMonth();
      const last=Math.min(now.getDate(),new Date(py,month+1,0).getDate());
      const cutoff=inProgress?new Date(py,month,last+1):end;
      const before=PianoSummary.totalBetween(rows,+previous,+cutoff),delta=total-before;
      const until=new Date(+cutoff-1);
      const signed=delta===0?'同じ':(delta>0?'＋':'−')+(Math.abs(delta)<60000?exact(Math.abs(delta)):format(Math.abs(delta)));
      $('comparison').textContent=name+'（'+(until.getMonth()+1)+'/'+until.getDate()+'まで） '+format(before)+'　差 '+signed;
    }
    const max=Math.max(60000,...prior,...valid.map(value),...(line.checked?bins.map(aim):[]));
    const scale=max>=3600000?3600000:60000;
    const raw=max/scale/4,power=10**Math.floor(Math.log10(raw));
    const step=[1,2,2.5,5,10].find(n=>n*power>=raw)*power;
    const pct=n=>100*n/(4*step*scale);
    $('axis').innerHTML=[4,3,2,1,0].map(i=>'<span>'+Number((i*step).toFixed(2))+(scale===60000?'分':'h')+'</span>').join('');
    const bars=$('bars'),width=100/bins.length;
    const fit=prefs.layout!=='wide';
    for(const id of ['fit','wide']){
      const active=(id==='fit')===fit;
      $(id).classList.toggle('active',active);
      $(id).setAttribute('aria-pressed',String(active));
    }
    $('scroll').classList.toggle('fit',fit);
    if(fit)$('scroll').scrollLeft=0;
    bars.style.minWidth=fit?'0':bins.length*(unit.value==='day'?24:36)+'px';
    const md=d=>(d.getMonth()+1)+'/'+d.getDate();
    const label=b=>unit.value==='month'?(b.from.getMonth()+1)+'月':unit.value==='day'?md(b.from):md(b.from)+'〜'+md(b.to);
    const detail=b=>label(b)+'　'+(sum?'累積 ':'')+exact(value(b));
    function tick(b,i){
      if(unit.value==='month')return b.from.getMonth()+1;
      if(unit.value==='day'){
        const day=b.from.getDate();
        return !fit||!i||i===bins.length-1||(day%5===0&&bins.length-day>=3)?day:'';
      }
      if(!fit||m!==null)return md(b.from);
      for(const month of [0,3,6,9]){
        const start=new Date(y,month,1);
        if(b.from<=start&&start<=b.to)return (month+1)+'月';
      }
      return '';
    }
    bars.innerHTML=bins.map((b,i)=>'<button '+(b.future?'disabled':'aria-label="'+detail(b)+'"')+'><i style="height:'+pct(value(b)||0)+'%"></i><small>'+tick(b,i)+'</small></button>').join('');
    if(line.checked){
      const points=bins.map((b,i)=>[(i+.5)*width,100-pct(aim(b))]);
      if(points.length){points.unshift([0,points[0][1]]);points.push([100,points.at(-1)[1]])}
      bars.insertAdjacentHTML('beforeend','<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="'+points.join(' ')+'" fill="none" stroke="#bd5426" stroke-width="2" stroke-dasharray="5 4" vector-effect="non-scaling-stroke"/></svg>');
    }
    if(compare){
      const path=prior.slice(0,bins.length).map((v,i)=>[(i+.5)*width,100-pct(v)]);
      bars.insertAdjacentHTML('beforeend','<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="'+path.join(' ')+'" fill="none" stroke="#586e75" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>');
    }
    function pick(i){
      selected=i;
      bars.querySelectorAll('button').forEach((el,j)=>el.classList.toggle('picked',j===i));
      $('point').textContent=valid[i]?detail(valid[i])+(compare&&i<prior.length?'　'+name+' '+exact(prior[i]):''):'';
    }
    bars.onclick=e=>{const btn=e.target.closest('button');if(btn&&!btn.disabled)pick([...bars.children].indexOf(btn))};
    function scrub(e){
      const rect=bars.getBoundingClientRect();
      const i=Math.floor((e.clientX-rect.left)*bins.length/rect.width);
      if(valid[i]&&selected!==i)pick(i);
    }
    bars.onpointerdown=fit?e=>{
      if(!e.isPrimary||e.button!==0)return;
      bars.setPointerCapture(e.pointerId);
      scrub(e);
    }:null;
    bars.onpointermove=fit?e=>{if(bars.hasPointerCapture(e.pointerId))scrub(e)}:null;
    const initial=selected===null;
    pick(selected??valid.length-1);
    if(initial&&!fit)requestAnimationFrame(()=>{$('scroll').scrollLeft=Math.max(0,(selected+1)*bars.clientWidth/bins.length-$('scroll').clientWidth+20)});
    const diff=Math.round((total-target)/60000);
    $('pace').hidden=!line.checked;
    $('pace').textContent=(days.length?md(new Date(Math.min(+now,+valid.at(-1).to)))+'までの':'')+'目標 '+format(target)+'　'+(diff>0?format(diff*60000)+' 先行':diff<0?'あと '+format(-diff*60000):'目標ペースどおり');
    $('metrics').innerHTML=[['合計',format(total)],['日平均',format(total/(days.length||1))],['練習日数',days.filter(Boolean).length+' / '+days.length+'日'],['最長の一日',format(Math.max(0,...days))]].map(([k,v])=>'<div>'+k+'<strong>'+v+'</strong></div>').join('');
  };
}
