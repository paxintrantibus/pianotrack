const Insights=(()=>{
  const bands=['早朝 5–8','午前 8–12','午後 12–17','夕方 17–19','夜 19–23','深夜 23–5'];
  const dayKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  function analyze(records,year,now=new Date()){
    const start=year?+new Date(year,0,1):0;
    const stop=Math.min(+now,year?+new Date(year+1,0,1):Infinity);
    const times=Array(6).fill(0),week=Array(7).fill(0),counts=week.slice();
    const daily=new Map(),monthly=new Map();
    let first=Infinity,total=0,sessions=0;
    for(const record of records){
      let used=false;
      for(const part of Practice.segments(record)){
        let t=Math.max(start,part.startedAt),end=Math.min(stop,part.endedAt);
        while(t<end){
          used=true;first=Math.min(t,first);
          const d=new Date(t),h=d.getHours(),key=dayKey(d),month=key.slice(0,7);
          const edges=[5,8,12,17,19,23,24],i=edges.findIndex(x=>x>h);
          const next=Math.min(end,+new Date(d.getFullYear(),d.getMonth(),d.getDate(),edges[i]));
          const ms=next-t;
          times[(i+5)%6]+=ms;total+=ms;
          daily.set(key,(daily.get(key)||0)+ms);
          monthly.set(month,(monthly.get(month)||0)+ms);
          t=next;
        }
      }
      if(used)sessions++;
    }
    let days=0,longest=0,current=0;
    const calendar=[];
    for(let d=new Date(year?start:first);d<stop;d.setDate(d.getDate()+1)){
      d.setHours(0,0,0,0);
      const key=dayKey(d),ms=daily.get(key)||0,w=PianoSummary.weekday(d);
      days++;week[w]+=ms;counts[w]++;
      if(ms)current++;else if(key!==dayKey(now))current=0;
      longest=Math.max(current,longest);
      calendar.push({d:new Date(d),ms,w});
    }
    const best=map=>[...map].sort((a,b)=>b[1]-a[1])[0];
    return {total,days,sessions,current,longest,times,calendar,monthly,active:daily.size,
      day:best(daily),month:best(monthly),week:week.map((n,i)=>n/(counts[i]||1))};
  }
  function report(a,year,goal,fmt){
    let target=0;
    for(const {d} of a.calendar){
      const divisor=goal.type==='daily'?1:goal.type==='monthly'?new Date(year,d.getMonth()+1,0).getDate():new Date(year,1,29).getMonth()===1?366:365;
      target+=goal.minutes*60000/divisor;
    }
    const text=(x,y,s,size=24,color='#073642',weight=500)=>`<text x="${x}" y="${y}" font-size="${size}" fill="${color}" font-weight="${weight}">${s}</text>`;
    const rect=(x,y,w,h,c,r=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" rx="${r}"/>`;
    const last=a.calendar.at(-1)?.d;
    let svg='<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" font-family="Hiragino Sans, sans-serif">'+rect(0,0,1080,1350,'#fdf6e3',0);
    svg+=text(64,92,'PianoTrack  /  '+year,42,'#167872',700)+text(790,90,last?(last.getMonth()+1)+'月'+last.getDate()+'日まで':'',26);
    svg+=text(64,174,'ピアノと過ごした時間',30)+text(64,285,fmt(a.total),86,'#073642',800);
    const stats=[['練習日数',a.active+'日'],['セッション',a.sessions+'回'],['最長の連続練習',a.longest+'日'],['一日平均',fmt(a.total/(a.days||1))],['目標達成率',target?Math.round(100*a.total/target)+'%':'—'],['練習日率',Math.round(100*a.active/(a.days||1))+'%']];
    stats.forEach(([k,v],i)=>{
      const x=64+i%3*322,y=330+Math.floor(i/3)*132;
      svg+=rect(x,y,306,117,'#fffdf6',18)+text(x+20,y+38,k,23,'#586e75')+text(x+20,y+90,v,36,'#073642',700);
    });
    svg+=text(64,666,'月別の練習時間',30);
    const values=Array.from({length:12},(_,i)=>a.monthly.get(year+'-'+String(i+1).padStart(2,'0'))||0);
    const max=Math.max(1,...values);
    values.forEach((v,i)=>{
      const x=76+79*i,h=210*v/max;
      svg+=rect(x,948-h,52,h,'#26958c')+text(x+10,989,i+1,22);
      if(v)svg+=text(x-3,936-h,Number((v/3600000).toFixed(1))+'h',18);
    });
    svg+=text(64,1072,'日々の練習',30);
    const offset=PianoSummary.weekday(new Date(year,0,1));
    a.calendar.forEach(({ms,w},i)=>{
      const level=!ms?0:ms<900000?1:ms<1800000?2:ms<3600000?3:4;
      svg+=rect(66+Math.floor((offset+i)/7)*17.6,1110+w*18,15,15,['#e8e2ce','#dce6ae','#bed375','#95ab35','#658000'][level],3);
    });
    return svg+text(64,1300,PianoSummary.labels()[0]+'曜始まり　・　色が濃いほど長く練習した日',22,'#586e75')+'</svg>';
  }
  return {analyze,bands,report};
})();
