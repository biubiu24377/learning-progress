import {levels,levelsForSubject,patterns,pages,unitStart,unitKey,progress,addDays,weekday,classHoliday,recommend,uid,suggestedAttempt} from './model.js';

export const hasGoalActivity=r=>Boolean(r.completed||r.start||r.end||(r.sheets||[]).some(s=>s.value!==''&&s.value!=null||s.correction));
const position=(level,page,subject)=>levelsForSubject(subject).indexOf(level)*200+Number(page);
const replaceable=(r,start)=>r.goal&&!hasGoalActivity(r)&&(!r.date||r.date>=start);
const byDate=(a,b)=>(a.date||'9999').localeCompare(b.date||'9999')||(a.type==='class'?-1:1)-(b.type==='class'?-1:1)||levels.indexOf(a.level)-levels.indexOf(b.level)||a.from-b.from;
export function goalOptionsError(o){
 const levels=levelsForSubject(o.subject);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(o.start||'')||!/^\d{4}-\d{2}-\d{2}$/.test(o.deadline||'')||o.deadline<o.start)return '請選擇開始日期與目標日期，目標日期不能早於開始日期。';
 if(o.deadline>addDays(o.start,730))return '一次最多規劃兩年，請縮短目標期間。';
 if(!levels.includes(o.currentLevel)||!Number.isInteger(o.currentPage)||o.currentPage<0||o.currentPage>200)return '目前階級與已完成張號須有效，張號可填 0–200。';
 if(!levels.includes(o.targetLevel)||!Number.isInteger(o.targetPage)||o.targetPage<1||o.targetPage>200)return '請設定有效的目標階級與 1–200 的目標張號。';
 if(position(o.targetLevel,o.targetPage,o.subject)<=position(o.currentLevel,o.currentPage,o.subject))return '目標進度需超過目前進度。';
 if(!o.includeClass&&!o.includeHome)return '請至少選擇上課或回家作業。';
 if(o.includeClass&&!o.classDays.length)return '請選擇上課星期。';
 if(o.includeHome&&!o.homeDays.length)return '請選擇回家作業星期。';
 if(o.includeHome&&o.homeMode==='review'&&(!levels.includes(o.homeLevel)||!Number.isInteger(o.homeFrom)||!Number.isInteger(o.homeTo)||o.homeFrom<1||o.homeTo>200||o.homeFrom>o.homeTo))return '請設定有效的作業複習階級及 1–200 張教材範圍。';
 return '';
}
function patternEnd(from,pattern){let end=unitStart(from)-1;for(const count of patterns[pattern]||patterns[0]){end+=count;if(end>=from)return end;}return unitStart(from)+9;}
function takeRange(cursor,end,pattern,subject){const levels=levelsForSubject(subject);const index=Math.floor((cursor-1)/200),from=(cursor-1)%200+1;return {level:levels[index],from,to:Math.min(patternEnd(from,pattern),end-index*200,200),pattern};}
function choosePattern(c,o,slots){
 if(Number.isInteger(o.pattern)&&patterns[o.pattern])return o.pattern;
 const recent=c.records.filter(r=>r.completed&&r.type==='class').slice(-6),average=recent.length?recent.reduce((n,r)=>n+r.to-r.from+1,0)/recent.length:5;
 const needed=position(o.targetLevel,o.targetPage,o.subject)-position(o.currentLevel,o.currentPage,o.subject);
 const possible=patterns.map((p,i)=>({i,size:10/p.length})).filter(p=>p.size*Math.max(slots,1)>=needed);
 return (possible.length?possible:[{i:0,size:10}]).sort((a,b)=>Math.abs(a.size-average)-Math.abs(b.size-average))[0].i;
}
function holidayFor(c,o,holidays,date,type){return classHoliday({...c,days:type==='home'?o.homeDays:o.classDays},date,holidays);}

export function buildGoalPlan(c,holidays,options){
 const o={...structuredClone(options),subject:c.subject||options.subject},levels=levelsForSubject(o.subject),pos=(level,page)=>position(level,page,o.subject),error=goalOptionsError(o);if(error)return {error};
 const protectedRows=c.records.filter(r=>!replaceable(r,o.start));
 const existing=protectedRows.filter(r=>r.date>=o.start&&r.date<=o.deadline);
 const rows=[],slots=[];
 for(let date=o.start;date<=o.deadline;date=addDays(date,1)){
  const makeup=Object.values(c.absences||{}).some(a=>a.method==='makeup'&&a.makeup===date);
  if(o.includeClass&&(o.classDays.includes(weekday(date))||makeup)&&!holidayFor(c,o,holidays,date,'class'))slots.push({date,type:'class'});
  if(o.includeHome&&o.homeDays.includes(weekday(date))&&!holidayFor(c,o,holidays,date,'home'))slots.push({date,type:'home'});
 }
 const pattern=choosePattern(c,o,slots.filter(s=>s.type==='class'||o.homeMode==='new').length);
 const end=pos(o.targetLevel,o.targetPage),start=pos(o.currentLevel,o.currentPage);
 let cursor=start+1,homeCursor=o.homeFrom,homeCycle=0,reviewCursor=null;
 const idea=o.review?recommend(c)[0]:null;
 if(idea)reviewCursor=idea.from;
 const scheduledExisting=new Set();
 const addExisting=r=>{rows.push({...r,key:'existing-'+r.id,sourceId:r.id,locked:true,intent:r.progress&&!r.repeat?'new':'review'});scheduledExisting.add(r.id);};
 const reserved=existing.filter(r=>r.type!=='diagnosis'&&r.progress&&!r.repeat&&r.to>=r.from);
 for(const slot of slots){
  const same=existing.filter(r=>r.date===slot.date&&r.type===slot.type);
  if(same.length){
   same.sort((a,b)=>levels.indexOf(a.level)-levels.indexOf(b.level)||a.from-b.from).forEach(addExisting);
   for(const r of same)if(r.progress&&!r.repeat&&pos(r.level,r.from)<=cursor&&pos(r.level,r.to)>=cursor)cursor=pos(r.level,r.to)+1;
   continue;
  }
  if(c.absences?.[slot.date]){rows.push({...slot,key:uid(),idle:true,note:'請假，進度順延'});continue;}
  const common={...slot,key:uid(),scheduleMinutes:'',intent:'new'};
  if(slot.type==='home'&&o.homeMode==='review'){
   const to=Math.min(patternEnd(homeCursor,o.homePattern),o.homeTo);
   rows.push({...common,level:o.homeLevel,from:homeCursor,to,pattern:o.homePattern,intent:'review',practiceGroup:'home-'+homeCycle+'-'+unitKey(o.homeLevel,homeCursor)});
   homeCursor=to+1;if(homeCursor>o.homeTo){homeCursor=o.homeFrom;homeCycle++;}continue;
  }
  if(slot.type==='class'&&reviewCursor!==null){
   const to=Math.min(patternEnd(reviewCursor,pattern),idea.to);
   rows.push({...common,level:idea.level,from:reviewCursor,to,pattern,intent:'review',practiceGroup:'class-review-'+unitKey(idea.level,idea.from)});
   reviewCursor=to<idea.to?to+1:null;continue;
  }
  // A previously recorded new-progress row reserves its pages until its date.
  for(const r of reserved)if(r.date<slot.date&&pos(r.level,r.from)<=cursor&&pos(r.level,r.to)>=cursor)cursor=pos(r.level,r.to)+1;
  const waiting=reserved.find(r=>(r.date>slot.date||r.date===slot.date&&r.type==='home'&&slot.type==='class')&&pos(r.level,r.from)<=cursor&&pos(r.level,r.to)>=cursor);
  if(cursor>end||waiting){rows.push({...common,idle:true,note:waiting?'等待既有教材安排':'目標已排完，可手動新增複習'});continue;}
  const nextReserved=reserved.filter(r=>pos(r.level,r.from)>cursor).reduce((min,r)=>Math.min(min,pos(r.level,r.from)-1),end);
  const p=slot.type==='home'?o.homePattern:pattern,range=takeRange(cursor,Math.min(end,nextReserved),p,o.subject);
  rows.push({...common,...range,practiceGroup:'progress-'+unitKey(range.level,range.from)});cursor=pos(range.level,range.to)+1;
 }
 for(const r of existing)if(!scheduledExisting.has(r.id))addExisting(r);
 rows.sort(byDate);
 const plan={plannerVersion:2,rows,goal:o,pattern,reason:'依所選上課日、回家作業日與休假日預排，可逐筆修改。',replacedCount:c.records.filter(r=>replaceable(r,o.start)).length};
 return {...plan,...validateGoalPlan(c,holidays,plan)};
}

export function validateGoalPlan(c,holidays,plan){
 const o=plan.goal,levels=levelsForSubject(o.subject),pos=(level,page)=>position(level,page,o.subject),error=goalOptionsError(o);if(error)return {fits:false,error,warning:error};
 const start=pos(o.currentLevel,o.currentPage),end=pos(o.targetLevel,o.targetPage),seen=new Set();
 let cursor=start+1,newSheets=0,reviewSheets=0;
 const actual=plan.rows.filter(r=>!r.idle).sort(byDate);
 for(const r of actual){
  if(!r.locked){
   if(!r.date||r.date<o.start||r.date>o.deadline)return {fits:false,warning:'每筆安排日期都須在開始日期至目標日期之間。'};
   if(!['class','home'].includes(r.type)||!levels.includes(r.level)||!Number.isInteger(r.from)||!Number.isInteger(r.to)||r.from<1||r.to>200||r.from>r.to||unitStart(r.from)!==unitStart(r.to))return {fits:false,warning:'請確認教材階級與起訖張號，每筆安排需在同一個 10 張單位內。'};
   if(holidayFor(c,o,holidays,r.date,r.type))return {fits:false,warning:r.date+' 為休假日，請另選日期或先調整休假日設定。'};
   if(c.absences?.[r.date])return {fits:false,warning:r.date+' 已請假，請另選日期或先更改請假處理。'};
   if(r.scheduleMinutes!==''&&r.scheduleMinutes!=null&&(!Number.isInteger(Number(r.scheduleMinutes))||Number(r.scheduleMinutes)<1))return {fits:false,warning:'預訂耗時須留空或填入正整數分鐘。'};
  }
  if(r.type==='diagnosis')continue;
  if(r.intent!=='new'){reviewSheets+=r.to-r.from+1;continue;}
  const from=pos(r.level,r.from),to=pos(r.level,r.to);
  if(!r.locked&&(from<=start||to>end))return {fits:false,warning:'新進度須在目前進度之後，且不能超過目標。重寫教材請選「複習」。'};
  for(let p=Math.max(from,start+1);p<=Math.min(to,end);p++){
   if(seen.has(p))return {fits:false,warning:'新進度有重複張號，請移除重複安排，或將重寫項目改為複習。'};
   seen.add(p);newSheets++;
  }
  if(to>start&&from<=end){
   if(from>cursor)return {fits:false,newSheets,reviewSheets,warning:'新進度尚有缺頁或日期順序不連續，請先安排 '+levels[Math.floor((cursor-1)/200)]+' 第 '+((cursor-1)%200+1)+' 張。'};
   cursor=Math.max(cursor,to+1);
  }
 }
 const fits=cursor>end;
 return {fits,newSheets,reviewSheets,warning:fits?'':'目前尚未排到目標。請增加安排、調整張數，或延後目標日期。'};
}

export function restoreGoalPlan(c,holidays,currentPage=progress(c)){
 if(c.goal?.plannerVersion!==2)return null;
 const plan=structuredClone(c.goal),o=plan.goal;o.subject=c.subject||o.subject;
 o.currentLevel=c.level;o.currentPage=currentPage;
 const seen=new Set();
 plan.rows=plan.rows.flatMap(row=>{
  if(!row.sourceId)return row.idle?[row]:[];
  const record=c.records.find(r=>r.id===row.sourceId);if(!record)return [];
  seen.add(record.id);
  const locked=hasGoalActivity(record)||!record.goal;
  return [{...row,...record,key:row.key,sourceId:record.id,locked,intent:record.progress&&!record.repeat?'new':'review',idle:false}];
 });
 for(const record of c.records)if(!seen.has(record.id)&&record.date>=o.start&&record.date<=o.deadline&&!replaceable(record,o.start))plan.rows.push({...record,key:uid(),sourceId:record.id,locked:true,intent:record.progress&&!record.repeat?'new':'review'});
 plan.rows.sort(byDate);
 return {...plan,...validateGoalPlan(c,holidays,plan)};
}

export function applyGoalPlan(c,holidays,plan){
 const result=validateGoalPlan(c,holidays,plan);if(!result.fits)return result.warning;
 // Reject removal/overwrite of a row which acquired real work after preview.
 for(const r of plan.rows.filter(r=>r.sourceId&&!r.locked)){
  const actual=c.records.find(record=>record.id===r.sourceId);
  if(!actual||hasGoalActivity(actual))return '有教材紀錄已更新，請重新開啟目標設定後再安排。';
 }
 const o=plan.goal,kept=c.records.filter(r=>!replaceable(r,o.start)),attempts=new Map();
 const removedRepeats=new Set(c.records.filter(r=>replaceable(r,o.start)&&r.repeat).map(r=>r.repeat));
 const entries=[],stamp=Date.now();
 const temp={...c,records:[...kept]};
 for(const row of plan.rows.filter(r=>!r.locked&&!r.idle).sort(byDate)){
  const key=unitKey(row.level,row.from),group=key+':'+(row.practiceGroup||row.key);
  if(!attempts.has(group))attempts.set(group,{attempt:suggestedAttempt(temp,row.level,row.from,row.to),repeat:row.intent==='review'?uid():undefined});
  const assignment=attempts.get(group);
  const entry={id:row.sourceId||uid(),level:row.level,from:row.from,to:row.to,date:row.date,type:row.type,start:'',end:'',scheduleMinutes:row.scheduleMinutes===''?'':Number(row.scheduleMinutes)||'',
   sheets:pages(row.from,row.to).map(page=>({page,value:'',correction:'',done:false})),completed:false,progress:row.intent==='new',repeat:assignment.repeat,attempt:assignment.attempt,goal:true,updated:stamp};
  entries.push(entry);temp.records.push(entry);row.sourceId=entry.id;
 }
 for(const [key,decision] of Object.entries(c.decisions))if(removedRepeats.has(decision.id)&&c.records.filter(r=>r.repeat===decision.id).every(r=>r.goal))delete c.decisions[key];
 c.records=[...kept,...entries];c.level=o.currentLevel;c.base=o.currentPage;
 if(o.includeClass)c.days=[...o.classDays];if(o.includeHome)c.homeDays=[...o.homeDays];
 for(const row of plan.rows.filter(r=>!r.locked&&!r.idle&&r.type==='class'&&r.intent==='new'))c.configs[unitKey(row.level,row.from)]=row.pattern??plan.pattern??0;
 c.goal=structuredClone({...plan,...result});
 return '';
}
