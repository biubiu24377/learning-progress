import {addDays,minutes,openCorrection,patterns,scoreMark} from './model.js';

export function performanceReport(course,{today,days=30,level=course.level}) {
  const since=days==='all'?'0000-01-01':addDays(today,1-Number(days));
  const selected=course.records.filter(row=>row.completed&&row.date&&row.date>=since&&row.date<=today&&(level==='*'||row.level===level))
    .sort((a,b)=>a.date.localeCompare(b.date)||(a.updated||0)-(b.updated||0));
  const sessions=selected.filter(row=>row.type==='class'||row.type==='home');
  const diagnoses=selected.filter(row=>row.type==='diagnosis');
  const byDate=new Map();
  let total=0;
  let low=0;
  let circle=0;
  let triangle=0;
  const latestSheets=new Map();
  for(const row of sessions) {
    const bins=byDate.get(row.date)??{date:row.date,bins:[0,0,0,0],total:0};
    for(const sheet of row.sheets) {
      const mark=scoreMark(sheet.value);
      if(mark) {
        const index={'＋':0,'＝':1,'－':2,'↓':3}[mark];
        bins.bins[index]++;
        bins.total++;
        total++;
        if(index===3)low++;
      }
      if(sheet.correction==='circle')circle++;
      if(sheet.correction==='triangle')triangle++;
      latestSheets.set(row.level+':'+sheet.page,sheet);
    }
    byDate.set(row.date,bins);
  }
  const pending=[...latestSheets.values()].filter(openCorrection).length;
  const charts=[...byDate.values()].filter(date=>date.total);
  const timed=sessions.map(row=>({...row,elapsed:minutes(row.start,row.end)}))
    .filter(row=>row.elapsed!==null&&row.elapsed>=0&&row.to>=row.from)
    .map(row=>({...row,perSheet:row.elapsed/(row.to-row.from+1)}));
  const recentClass=sessions.filter(row=>row.type==='class').slice(-6);
  const average=recentClass.length?recentClass.reduce((n,r)=>n+r.to-r.from+1,0)/recentClass.length:5;
  // These thresholds describe a reviewable first draft. Teachers select the final configuration.
  const pattern=total&&low/total>=0.25?2:low>0?1:
    patterns.map((p,i)=>({i,distance:Math.abs(10/p.length-average)})).sort((a,b)=>a.distance-b.distance)[0].i;
  return {since,today,level,sessions,diagnoses,charts,timed,total,low,circle,triangle,pending,pattern,
    patternReason:total&&low/total>=0.25?'本期間至少四分之一的已登錄教材為 ↓，先建議每次 3–4 張。':
      low>0?'本期間有教材為 ↓，先建議每次 5 張，保留訂正時間。':
      recentClass.length?'依最近上課紀錄的每次完成張數，選擇接近的配置。':'目前缺少上課紀錄，先以每次 5 張作為草案。'};
}
