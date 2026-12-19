function setupChart($,format,exact,refresh){
  const key='piano-practice-chart-v3',span=$('span'),unit=$('grain'),kind=$('kind'),line=$('line');
  let date=new Date(),selected=null;
  date.setDate(1);
  let prefs={};
  try{prefs=JSON.parse(localStorage.getItem(key))||{}}catch{}
  let graph=!!prefs.graph;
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
    prefs.graph=graph;prefs.year=span.value==='year';prefs.sum=kind.value==='sum';prefs.line=line.checked;
    if(prefs.year)prefs.yearUnit=true;
    prefs[span.value+'UnitValue']=unit.value;
    localStorage.setItem(key,JSON.stringify(prefs));
    selected=null;refresh();
  }
  $('overviewBtn').onclick=()=>{graph=false;change()};
  $('chartBtn').onclick=()=>{graph=true;change()};
  span.onchange=()=>{choices();change()};
  unit.onchange=kind.onchange=line.onchange=change;
  function move(step){
    date.setMonth(date.getMonth()+step*(span.value==='year'?12:1));change();
  }
  $('earlier').onclick=()=>move(-1);$('later').onclick=()=>move(1);
  $('period').onclick=()=>{date=new Date();date.setDate(1);change()};
  return function draw(rows,goal){
    $('overview').hidden=graph;$('chart').hidden=!graph;
    $('overviewBtn').classList.toggle('active',!graph);$('chartBtn').classList.toggle('active',graph);
    if(!graph||$('statisticsView').hidden){selected=null;return}
    if(span.value==='month'&&date>new Date()){date=new Date();date.setDate(1)}
    const y=date.getFullYear(),m=span.value==='year'?null:date.getMonth(),now=new Date();
    $('period').textContent=y+'年'+(m===null?'':(m+1)+'月');
    $('later').disabled=y>now.getFullYear()||y===now.getFullYear()&&(m===null||m>=now.getMonth());
    const {bins,days,total,target}=Practice.series(rows,y,m,unit.value,goal,+now);
    const sum=kind.value==='sum',value=b=>sum?b.sum:b.value,aim=b=>sum?b.target:b.goal;
    const valid=bins.filter(b=>!b.future);
    const max=Math.max(60000,...valid.map(b=>Math.max(value(b),line.checked?aim(b):0)));
    const scale=max>=3600000?3600000:60000;
    const raw=max/scale/4,power=10**Math.floor(Math.log10(raw));
    const step=[1,2,2.5,5,10].find(n=>n*power>=raw)*power;
    const pct=n=>100*n/(4*step*scale);
    $('axis').innerHTML=[4,3,2,1,0].map(i=>'<span>'+Number((i*step).toFixed(2))+(scale===60000?'分':'h')+'</span>').join('');
    const bars=$('bars'),width=100/bins.length;
    bars.style.minWidth=bins.length*(unit.value==='day'?24:36)+'px';
    const md=d=>(d.getMonth()+1)+'/'+d.getDate();
    const label=b=>unit.value==='month'?(b.from.getMonth()+1)+'月':unit.value==='day'?md(b.from):md(b.from)+'〜'+md(b.to);
    const detail=b=>label(b)+'　'+(sum?'累積 ':'')+exact(value(b));
    bars.innerHTML=bins.map((b,i)=>'<button '+(b.future?'disabled':'aria-label="'+detail(b)+'"')+'><i style="height:'+pct(value(b)||0)+'%"></i><small>'+(unit.value==='day'?b.from.getDate():unit.value==='month'?b.from.getMonth()+1:md(b.from))+'</small></button>').join('');
    if(line.checked){
      const points=valid.map((b,i)=>[(i+.5)*width,100-pct(aim(b))]);
      if(points.length){points.unshift([0,points[0][1]]);points.push([valid.length*width,points.at(-1)[1]])}
      bars.insertAdjacentHTML('beforeend','<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="'+points.join(' ')+'" fill="none" stroke="#bd5426" stroke-width="2" stroke-dasharray="5 4" vector-effect="non-scaling-stroke"/></svg>');
    }
    function pick(i){
      selected=i;
      bars.querySelectorAll('button').forEach((el,j)=>el.classList.toggle('picked',j===i));
      $('point').textContent=valid[i]?detail(valid[i]):'';
    }
    bars.onclick=e=>{const btn=e.target.closest('button');if(btn&&!btn.disabled)pick([...bars.children].indexOf(btn))};
    const initial=selected===null;
    pick(selected??valid.length-1);
    if(initial)requestAnimationFrame(()=>{$('scroll').scrollLeft=Math.max(0,(selected+1)*bars.clientWidth/bins.length-$('scroll').clientWidth+20)});
    const diff=Math.round((total-target)/60000);
    $('pace').hidden=!line.checked;
    $('pace').textContent=(days.length?md(new Date(Math.min(+now,+valid.at(-1).to)))+'までの':'')+'目標 '+format(target)+'　'+(diff>0?format(diff*60000)+' 先行':diff<0?'あと '+format(-diff*60000):'目標ペースどおり');
    $('metrics').innerHTML=[['合計',format(total)],['日平均',format(total/(days.length||1))],['練習日数',days.filter(Boolean).length+' / '+days.length+'日'],['最長の一日',format(Math.max(0,...days))]].map(([k,v])=>'<div>'+k+'<strong>'+v+'</strong></div>').join('');
  };
}
