import {levels} from './model.js';
export const recordOrders=[['priority','今日與目前進度優先'],['asc','日期由舊到新'],['desc','日期由新到舊'],['material','教材順序']];
const pageOrder=(a,b)=>levels.indexOf(a.level)-levels.indexOf(b.level)||(a.from||201)-(b.from||201)||(a.attempt||1)-(b.attempt||1)||(a.updated||0)-(b.updated||0);
const dates=g=>g.rows.map(r=>r.date).filter(Boolean).sort();
function compareDate(a,b,descending=false){if(!a||!b)return a?-1:b?1:0;return descending?b.localeCompare(a):a.localeCompare(b);}
export function compareRecordRows(a,b,order,today){
 if(order==='material')return pageOrder(a,b)||compareDate(a.date,b.date);
 if(order==='priority'){
  const rank=r=>r.date===today?0:r.date&&!r.completed?1:r.date?2:3;
  const byRank=rank(a)-rank(b);if(byRank)return byRank;
  return compareDate(a.date,b.date,Boolean(a.completed&&b.completed))||pageOrder(a,b);
 }
 return compareDate(a.date,b.date,order==='desc')||pageOrder(a,b);
}
export function compareRecordGroups(a,b,order,today){
 if(order==='material')return pageOrder(a,b);
 const da=dates(a),db=dates(b);
 if(order==='priority'){
  const rank=(g,d)=>d.includes(today)?0:g.current?1:g.rows.some(r=>r.date&&!r.completed)?2:d.length?3:4;
  const byRank=rank(a,da)-rank(b,db);if(byRank)return byRank;
  const upcoming=g=>g.rows.filter(r=>r.date&&!r.completed).map(r=>r.date).sort()[0];
  if(rank(a,da)===2)return compareDate(upcoming(a),upcoming(b))||pageOrder(a,b);
  return compareDate(da.at(-1),db.at(-1),true)||pageOrder(a,b);
 }
 return compareDate(order==='desc'?da.at(-1):da[0],order==='desc'?db.at(-1):db[0],order==='desc')||pageOrder(a,b);
}
