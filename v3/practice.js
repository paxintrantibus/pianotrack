const Practice=(()=>{
  function segments(s){
    let cursor=s.startedAt;
    const list=[];
    if(!Array.isArray(s.breaks??[]))throw Error('休憩の形式が不正です');
    for(const [a,b] of s.breaks??[]){
      if(!Number.isFinite(a)||!Number.isFinite(b)||a<cursor||b<a||b>s.endedAt)throw Error('休憩が練習時間の範囲外です');
      if(a>cursor)list.push({startedAt:cursor,endedAt:a});
      cursor=b;
    }
    if(cursor<s.endedAt)list.push({startedAt:cursor,endedAt:s.endedAt});
    return list;
  }
  function duration(s){return segments(s).reduce((n,x)=>n+x.endedAt-x.startedAt,0)}
  function series(rows,year,month,unit,goal,now){
    const first=new Date(year,month??0,1),end=new Date(year,month===null?12:month+1,1);
    let bins=[],days=[],total=0,target=0,planned=0;
    for(let d=new Date(first);d<end;d.setDate(d.getDate()+1)){
      const m=d.getMonth(),n=d.getDate(),next=new Date(year,m,n+1);
      if(!bins.length||unit==='day'||(unit==='week'?PianoSummary.weekday(d)===0:n===1))
        bins.push({from:new Date(d),value:0,goal:0,future:d>now});
      const bin=bins.at(-1);
      bin.to=new Date(d);
      const divisor=goal.type==='daily'?1:goal.type==='monthly'?new Date(year,m+1,0).getDate():new Date(year,1,29).getMonth()===1?366:365;
      const rate=goal.minutes*60000/divisor;
      bin.goal+=rate;
      planned+=rate;
      bin.target=planned;
      if(d>now)continue;
      const value=PianoSummary.totalBetween(rows,+d,+next);
      days.push(value);total+=value;target+=rate;
      bin.value+=value;bin.sum=total;
    }
    return {bins,days,total,target};
  }
  return {segments,duration,series};
})();
