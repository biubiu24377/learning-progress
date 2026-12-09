export const subjects = { zh: '國語', math: '數學', en: '英文' };
export const baseLevels = ['7A','6A','5A','4A','3A','2A', ...'ABCDEFGHIJKLMNO'];
export const zhLevels = ['7A','6A','5A','4A','3A','2A','AI','AII','BI','BII','CI','CII',...'DEFGHIJKLMNO'];
export const levels = ['7A','6A','5A','4A','3A','2A','A','AI','AII','B','BI','BII','C','CI','CII',...'DEFGHIJKLMNO'];
export const levelsForSubject=subject=>subject==='zh'?zhLevels:baseLevels;
export function migrateSubjectCourse(course,subject){
  course.subject=subject;
  if(subject!=='zh')return course;
  const map=level=>({A:'AI',B:'BI',C:'CI'}[level]||level);
  if(['A','B','C'].includes(course.level))course.legacyLevel??=course.level;
  course.level=map(course.level);
  for(const row of course.records||[]){if(['A','B','C'].includes(row.level))row.legacyLevel??=row.level;row.level=map(row.level);}
  for(const key of ['configs','decisions'])course[key]=Object.fromEntries(Object.entries(course[key]||{}).map(([k,v])=>[k.replace(/^([ABC]):/,(_,level)=>map(level)+':'),v]));
  for(const absence of Object.values(course.absences||{}))absence.level=map(absence.level);
  if(course.goal){
    for(const row of course.goal.rows||[])row.level=map(row.level);
    if(course.goal.goal){for(const key of ['currentLevel','targetLevel','homeLevel'])if(course.goal.goal[key])course.goal.goal[key]=map(course.goal.goal[key]);course.goal.goal.subject='zh';}
  }
  return course;
}
export const patterns = [[10],[5,5],[3,3,4],[4,3,3],[2,2,3,3],[3,3,2,2]];
export const weekdays = ['日','一','二','三','四','五','六'];
export const defaultPattern = 0;
export const nowDate = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export const unitStart = page => Math.floor((page - 1) / 10) * 10 + 1;
export const unitKey = (level, page) => level + ':' + unitStart(page);
export const pages = (from,to) => Array.from({length: Math.max(0,to-from+1)}, (_,i) => from+i);
export const uid = () => globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2);
export function addDays(date, days) {
  const value = new Date(date + 'T12:00:00Z');
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0,10);
}
export const weekday = date => new Date(date + 'T12:00:00Z').getUTCDay();
export const dateLabel = date => date.replaceAll('-','/').slice(5);
export const longDate = date => dateLabel(date) + '（週' + weekdays[weekday(date)] + '）';
export const rangeLabel = (from,to) => from === to ? '第 ' + from + ' 張' : '第 ' + from + '–' + to + ' 張';
export function minutes(start,end) {
  if (!start || !end) return null;
  const toMinute = str => Number(str.slice(0,2))*60+Number(str.slice(3,5));
  return toMinute(end) - toMinute(start);
}
export function durationText(total) {
  if (total === null || total < 0) return '待登錄';
  if (total < 60) return total + ' 分鐘';
  return Math.floor(total / 60) + ' 小時' + (total % 60 ? ' ' + total % 60 + ' 分鐘' : '');
}
export function scoreMark(value) {
  if (value === 'low') return '↓';
  if (value === '' || value === undefined) return '';
  const points = Number(value);
  if (points === 100) return '＋';
  if (points >= 90) return '＝';
  if (points >= 80) return '－';
  return '↓';
}
export const openCorrection = sheet => sheet.correction === 'triangle' && !sheet.done;
export function makeSubject(level='7A',base=0,days=[],homeDays=[]) {
  return {level,base,days,homeDays,records:[],configs:{},decisions:{},absences:{}};
}
export function isCourseActive(course) {
  if(!course)return false;
  if(typeof course.active==='boolean')return course.active;
  return Boolean(course.days?.length||course.homeDays?.length||course.base>0||course.records?.length);
}
export function finishRows(records, base) {
  const sorted = records.filter(row => row.completed).sort((a,b)=>a.from-b.from);
  let end = base;
  for (const row of sorted) {
    if (row.from <= end+1) end = Math.max(end,row.to);
  }
  return end;
}
export function progress(course) {
  return finishRows(course.records.filter(row=>row.progress && row.level===course.level),course.base);
}
export function activeRepeat(course) {
  const decisions = Object.entries(course.decisions).reverse();
  for (const [key,decision] of decisions) {
    if (decision.value!=='yes' || key.split(':')[0]!==course.level) continue;
    const from=Number(key.split(':')[1]);
    const done=finishRows(course.records.filter(row=>row.repeat===decision.id),from-1);
    if (done < from+9) return {from,done,decision};
  }
  return null;
}
export function nextRange(course) {
  const repeat=activeRepeat(course);
  const cursor=repeat?.done ?? progress(course);
  if (cursor >= 200) return null;
  const from=cursor+1;
  const first=unitStart(from);
  const pattern=repeat?.decision.pattern ?? course.configs[unitKey(course.level,from)] ?? defaultPattern;
  let to=first-1;
  for (const count of patterns[pattern]) {
    to += count;
    if (to >= from) break;
  }
  return {level:course.level, from,to,pattern, ...(repeat ? {repeat:repeat.decision.id} : {progress:true})};
}
export function pendingAbsence(course,range) {
  if (!range) return null;
  return Object.values(course.absences).find(absence =>
    absence.method!=='delay' && !absence.resolved && absence.level===range.level &&
    absence.from===range.from && absence.to===range.to && absence.repeat===range.repeat
  ) ?? null;
}
export function holidayName(date,holidays) {
  if(Object.prototype.hasOwnProperty.call(holidays,date)) return holidays[date];
  return [0,6].includes(weekday(date))?'週末休假':null;
}
export function classHoliday(course,date,holidays) {
  if(!Object.prototype.hasOwnProperty.call(holidays,date)&&course.days.includes(weekday(date))) return null;
  return holidayName(date,holidays);
}
export function scheduledClass(course,date,holidays) {
  return course.days.includes(weekday(date)) && !classHoliday(course,date,holidays) && !course.absences[date];
}
export function regularClass(course,date,holidays) {
  return scheduledClass(course,date,holidays) &&
    !course.records.some(row=>row.date===date && row.type==='class' && row.completed);
}
export function nextDate(course,holidays,from) {
  for (let d=0;d<370;d++) {
    const date=addDays(from,d);
    if (regularClass(course,date,holidays)) return date;
  }
  return null;
}
export function coursePlan(course,holidays,today) {
  const range=nextRange(course);
  const absence=pendingAbsence(course,range);
  if (absence) {
    const date=absence.method==='makeup' ? absence.makeup : null;
    return {...range,date,absence};
  }
  const goalDraft=course.records.filter(row=>row.goal&&!row.completed&&row.date&&['class','home'].includes(row.type))
    .sort((a,b)=>a.date.localeCompare(b.date)||(a.type==='class'?0:1)-(b.type==='class'?0:1)||levels.indexOf(a.level)-levels.indexOf(b.level)||a.from-b.from)[0];
  if(goalDraft)return {...goalDraft,record:goalDraft,pattern:course.configs[unitKey(goalDraft.level,goalDraft.from)]??0};
  if (!range) return null;
  const draft=course.records.filter(row=>row.type==='class'&&!row.completed&&row.level===range.level&&row.from===range.from&&
    (row.progress||row.repeat===range.repeat)&&row.date).sort((a,b)=>a.date.localeCompare(b.date))[0];
  if(draft) return {...range,from:draft.from,to:draft.to,date:draft.date,record:draft};
  const lastClass=course.records.reduce((latest,row)=>
    row.type==='class' && row.completed && row.date>=latest ? addDays(row.date,1) : latest,today);
  return {...range,date:nextDate(course,holidays,lastClass)};
}
export function recommend(course) {
  const units=new Map();
  for (const row of course.records.filter(row=>row.completed&&row.type!=='diagnosis').sort((a,b)=>a.date.localeCompare(b.date)||(a.updated??0)-(b.updated??0))) {
    const id=unitKey(row.level,row.from);
    const info=units.get(id) ?? {level:row.level,from:unitStart(row.from), seen:new Map()};
    for (const sheet of row.sheets) info.seen.set(sheet.page,sheet);
    units.set(id,info);
  }
  return [...units.values()].filter(unit=>unit.seen.size===10).map(unit=>{
    const sheets=[...unit.seen.values()];
    const low=sheets.filter(s=>s.value==='low'||(s.value!==''&&Number(s.value)<80)).length;
    const pending=sheets.filter(openCorrection).length;
    const weaker=sheets.filter(s=>scoreMark(s.value)==='－').length;
    return {...unit,to:unit.from+9,low,pending,weaker,rank:low*4+pending*3+weaker};
  }).filter(unit=>unit.rank).sort((a,b)=>b.rank-a.rank || b.from-a.from);
}
export function seed(date) {
  const two=addDays(date,-2);
  const four=addDays(date,-4);
  const six=addDays(date,-6);
  const math=makeSubject('6A',20,[1,3,5],[3,5]);
  const zh=makeSubject('A',40,[3,5],[5]);
  const en=makeSubject('5A',10,[2,4],[4]);
  const record=(id, from, to, date, type, values, start,end, isProgress=false)=>({
    id,level:'6A',from,to,date,type,start,end, progress:isProgress,completed:true,
    sheets:pages(from,to).map((page,i)=>({page,value:values[i],correction:i===2?'triangle':i===1?'circle':'',done:false}))
  });
  math.configs['6A:31']=2;
  math.records=[
    record('sample-one',21,25,six,'class',['90','85','low','95','100'],'16:15','16:42',true),
    record('sample-two',26,30,four,'class',['low','85','88','94','91'],'16:10','16:39',true),
    record('sample-three',31,33,two,'class',['100','92','low'],'16:10','16:28',true),
    record('sample-home',21,25,four,'home',['92','88','low','97','100'],'19:05','19:20')
  ];
  const startWeekday=weekday(date);
  if (!math.days.includes(startWeekday)) math.days.push(startWeekday);
  return {
    selected:'demo-1', holidays:{},
    students:[
      {id:'demo-1',name:'林子晴',grade:'國小三年級',demo:true,courses:{zh,math,en}},
      {id:'demo-2',name:'陳品安',grade:'國小二年級',demo:true,courses:{zh:makeSubject('5A',10,[1,4]),math:makeSubject('7A',0,[1,4]),en:makeSubject('6A',20,[1,4],[4])}},
      {id:'demo-3',name:'許宥辰',grade:'國小四年級',demo:true,courses:{zh:makeSubject('B',50,[2,5]),math:makeSubject('A',80,[2,5]),en:makeSubject('4A',30,[2,5],[5])}}
    ]
  };
}

export function migrateCourse(course) {
  for(const row of course.records) {
    if(row.scheduleMinutes===undefined&&row.scheduleStart&&row.scheduleEnd) {
      const elapsed=minutes(row.scheduleStart,row.scheduleEnd);
      if(elapsed>0)row.scheduleMinutes=elapsed;
    }
    delete row.scheduleStart;
    delete row.scheduleEnd;
  }
  for(const absence of Object.values(course.absences))delete absence.time;
  const coverage = new Map();
  const repeatAttempts = new Map();
  for (const row of [...course.records].sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999') || (a.updated||0)-(b.updated||0))) {
    if (row.type === 'diagnosis') continue;
    const key=unitKey(row.level,row.from);
    const attempts=coverage.get(key) ?? new Map();
    if (!row.attempt) {
      let attempt=Math.max(1,...attempts.keys());
      if (row.repeat && repeatAttempts.has(row.repeat)) attempt=repeatAttempts.get(row.repeat);
      else if (pages(row.from,row.to).some(page=>attempts.get(attempt)?.has(page))) attempt++;
      row.attempt=attempt;
    }
    if (row.repeat) repeatAttempts.set(row.repeat,row.attempt);
    const seen=attempts.get(row.attempt) ?? new Set();
    pages(row.from,row.to).forEach(page=>seen.add(page));
    attempts.set(row.attempt,seen);
    coverage.set(key,attempts);
  }
  return course;
}
export function suggestedAttempt(course,level,from,to,repeat) {
  if (repeat) {
    const previous=course.records.find(row=>row.repeat===repeat);
    if (previous) return previous.attempt;
  }
  const rows=course.records.filter(row=>row.type!=='diagnosis'&&row.level===level&&unitStart(row.from)===unitStart(from));
  const latest=Math.max(1,...rows.map(row=>row.attempt||1));
  const overlap=rows.some(row=>(row.attempt||1)===latest&&row.from<=to&&row.to>=from);
  return overlap?latest+1:latest;
}
export function studentStatus(student,date,holidays) {
  const entries=Object.values(student.courses).filter(isCourseActive);
  const tags=[];
  if (entries.some(c=>c.absences[date])) tags.push('leave');
  const due=entries.filter(c=>scheduledClass(c,date,holidays)||Object.values(c.absences).some(a=>a.method==='makeup'&&a.makeup===date));
  const done=c=>{
    const rows=c.records.filter(row=>row.date===date&&row.type==='class');
    return rows.length>0&&rows.every(row=>row.completed);
  };
  if (due.some(c=>!done(c))) tags.push('due');
  if (due.length&&due.every(done)) tags.push('complete');
  return tags;
}
export function monthDays(month) {
  const first=month+'-01';
  const end=new Date(first+'T12:00:00Z');
  end.setUTCMonth(end.getUTCMonth()+1);
  end.setUTCDate(0);
  return pages(1,end.getUTCDate()).map(day=>month+'-'+String(day).padStart(2,'0'));
}
export function goalSchedule(course,holidays,options) {
  const levels=levelsForSubject(course.subject);
  const {start,deadline,targetLevel,targetPage,review}=options;
  if (start&&deadline&&deadline>addDays(start,730)) return {error:'一次最多規劃兩年，請縮短目標期間。'};
  if (!start||!deadline||deadline<start) return {error:'目標日期需在開始日期當天或之後。'};
  const currentIndex=levels.indexOf(course.level), targetIndex=levels.indexOf(targetLevel);
  if (targetIndex<currentIndex || targetIndex===currentIndex&&targetPage<=progress(course)) return {error:'目標需超過目前已完成進度。'};
  if (!Number.isInteger(targetPage)||targetPage<1||targetPage>200) return {error:'目標張號須為 1–200 的整數。'};
  const available=[];
  for(let date=start;date<=deadline;date=addDays(date,1)) {
    if (available.length>1500) return {error:'請縮短規劃期間。'};
    if (regularClass(course,date,holidays)) available.push(date);
  }
  if (!available.length) return {error:'這段期間沒有可上課日期，請先設定固定上課日。'};
  if (course.records.some(row=>!row.completed&&row.date>=start&&row.date<=deadline&&(row.progress||row.repeat))) return {error:'期間內已有待完成進度，請先完成或調整既有安排，避免重複排程。'};
  if (activeRepeat(course)||pendingAbsence(course,nextRange(course))) return {error:'請先完成目前的重新練習或請假教材，再建立目標排程。'};
  const units=[];
  if(review) {
    const idea=recommend(course)[0];
    if(idea) units.push({level:idea.level,from:idea.from,to:idea.to,review:true});
  }
  for(let index=currentIndex;index<=targetIndex;index++) {
    const first=index===currentIndex?progress(course)+1:1;
    const last=index===targetIndex?targetPage:200;
    for(let from=first;from<=last;from=unitStart(from)+10) {
      units.push({level:levels[index],from,to:Math.min(unitStart(from)+9,last)});
    }
  }
  const recent=course.records.filter(row=>row.completed&&row.type==='class').slice(-6);
  const average=recent.length?recent.reduce((sum,row)=>sum+row.to-row.from+1,0)/recent.length:5;
  const preferred=[...patterns].sort((a,b)=>Math.abs(10/a.length-average)-Math.abs(10/b.length-average))[0];
  const need=units.reduce((sum,u)=>sum+u.to-u.from+1,0);
  const rows=[];
  const targetPerDay=need/available.length;
  const explicitPattern=Number.isInteger(options.pattern)&&patterns[options.pattern]?patterns[options.pattern]:null;
  let pattern=explicitPattern??[...patterns].filter(p=>10/p.length>=targetPerDay).sort((a,b)=>Math.abs(10/a.length-10/preferred.length)-Math.abs(10/b.length-10/preferred.length))[0]??[10];
  for(const unit of units) {
    let from=unit.from;
    let end=unitStart(from)-1;
    for(const size of pattern) {
      end+=size;
      if(end<from) continue;
      const to=Math.min(end,unit.to);
      rows.push({...unit,from,to});
      from=to+1;
      if(from>unit.to) break;
    }
  }
  if(rows.length>available.length&&!explicitPattern) {
    rows.length=0;
    pattern=[10];
    for(const unit of units) rows.push({...unit});
  }
  const fits=rows.length<=available.length;
  return {rows:rows.map((row,i)=>({...row,date:available[i]||'',pattern:patterns.findIndex(p=>p.join()===pattern.join())})),fits,
    reason:(explicitPattern?'依老師選擇的 '+explicitPattern.join('／')+' 張配置、固定上課日與休假日預排。':'依近期每堂平均 '+average.toFixed(1)+' 張、固定上課日與休假日預排。')+(review?(units.some(u=>u.review)?'先加入一個建議複習單位。':'目前沒有可推薦的完整複習單位。'):''),
    warning:fits?'':'可上課 '+available.length+' 次，至少需要 '+rows.length+' 次。請延後目標日期或調整目標。',
    goal:options};
}

export function reflowDrafts(course,holidays,today) {
  const drafts=course.records.filter(row=>row.type==='class'&&!row.completed&&row.date&&row.date>=today&&(row.goal||row.manualSchedule)&&!row.absence)
    .sort((a,b)=>a.date.localeCompare(b.date)||(a.updated||0)-(b.updated||0));
  let next=null;
  for(const row of drafts) {
    const original=row.date;
    const date=nextDate(course,holidays,next&&next>original?next:original);
    if(!date) break;
    row.date=date;
    next=addDays(date,1);
  }
}

export function diagnosisGrade(row) {
  if(row.metric!=='count')return row.grade?String(row.grade).replace(/分\s*$/,'')+' 分':'待登錄成績';
  let correct=row.correct,total=row.total;
  if(correct===undefined||total===undefined) {
    const match=String(row.grade??'').match(/(\d+(?:\.\d+)?)\s*[／/]\s*(\d+(?:\.\d+)?)/);
    if(match){correct=Number(match[1]);total=Number(match[2]);}
  }
  if(correct!==''&&total!==''&&Number.isFinite(Number(correct))&&Number(total)>0&&Number(correct)>=0&&Number(correct)<=Number(total))
    return correct+'／'+total+' 題 · 答對率 '+(100*Number(correct)/Number(total)).toFixed(1).replace(/\.0$/,'')+'%';
  return row.grade?row.grade+' · 答對率待補齊':'待登錄題數';
}
export function unitSlots(course,group) {
  const decision=course.decisions[group.base];
  const repeat=group.rows.find(row=>row.repeat)?.repeat;
  const pattern=decision&&decision.id===repeat?decision.pattern??0:course.configs[group.base]??0;
  const seen=new Set(group.rows.flatMap(row=>pages(row.from,row.to)));
  if(group.attempt===1&&group.level===course.level)
    for(let page=group.from;page<=Math.min(course.base,group.from+9);page++)seen.add(page);
  const gaps=[];
  let first=group.from;
  for(const size of patterns[pattern]) {
    const end=first+size-1;
    let from=null;
    for(let page=first;page<=end+1;page++) {
      if(page<=end&&!seen.has(page)){if(from===null)from=page;}
      else if(from!==null){gaps.push({from,to:page-1});from=null;}
    }
    first=end+1;
  }
  return gaps;
}
export function setAbsenceHandling(course,date,range,method,makeup,holidays) {
  const old=course.absences[date];
  const linked=course.records.find(row=>row.absence===date||old?.recordId===row.id);
  const draft=linked??course.records.find(row=>row.date===date&&!row.completed&&row.type==='class'&&row.level===range.level&&row.from===range.from);
  const entry={...range,date,method,makeup:method==='makeup'?makeup:'',resolved:Boolean(linked?.completed)};
  delete entry.time;
  course.absences[date]=entry;
  if(linked?.completed) {entry.recordId=linked.id;return;}
  if(method==='delay') {
    if(draft) {
      draft.type='class';
      draft.date=nextDate(course,holidays,addDays(date,1))??'';
      delete draft.absence;
      entry.recordId=draft.id;
    }
    reflowDrafts(course,holidays,date);
    return;
  }
  const row=draft??{...range,id:uid(),attempt:suggestedAttempt(course,range.level,range.from,range.to,range.repeat),
    start:'',end:'',sheets:pages(range.from,range.to).map(page=>({page,value:'',correction:'',done:false})),completed:false,updated:Date.now()};
  row.type=method==='home'?'home':'class';
  row.date=method==='home'?date:makeup||'';
  row.absence=date;
  entry.recordId=row.id;
  if(!draft)course.records.push(row);
}

export function scheduleEntries(course,group) {
  return [
    ...group.rows.filter(row=>row.type!=='diagnosis').map(row=>({...row,existingId:row.id})),
    ...unitSlots(course,group).map(slot=>({...slot,level:group.level,attempt:group.attempt,type:'class',date:'',scheduleMinutes:''}))
  ].sort((a,b)=>a.from-b.from);
}
export function saveSchedule(course,group,entries,holidays) {
  const prepared=[];
  for(const entry of entries) {
    const current=entry.existingId?course.records.find(row=>row.id===entry.existingId):
      course.records.find(row=>row.type!=='diagnosis'&&row.level===group.level&&(row.attempt||1)===group.attempt&&row.from===entry.from&&row.to===entry.to);
    if(entry.existingId&&!current)return '紀錄已變更，請重新開啟排程。';
    const date=entry.date||'';
    const value=entry.scheduleMinutes;
    const scheduled=value===''||value===null||value===undefined?null:Number(value);
    if(scheduled!==null&&(!Number.isInteger(scheduled)||scheduled<=0))return '預訂耗時請輸入大於 0 的整數分鐘數。';
    if(current?.completed) {
      prepared.push({...current,scheduleMinutes:scheduled,updated:Date.now()});
      continue;
    }
    if(entry.type==='class'&&date&&classHoliday(course,date,holidays))return '所選日期是休假日，請選擇可上課日期。';
    if(entry.type==='class'&&date&&course.absences[date]&&current?.absence!==date)return '所選日期已請假，請選擇其他日期。';
    if(!current&&!date&&scheduled===null)continue;
    if(current) {
      prepared.push({...current,date,scheduleMinutes:scheduled,manualSchedule:true,updated:Date.now()});
    } else {
      prepared.push({id:uid(),level:group.level,from:entry.from,to:entry.to,attempt:group.attempt,type:entry.type||'class',
        date,scheduleMinutes:scheduled,manualSchedule:true,completed:false,start:'',end:'',
        sheets:pages(entry.from,entry.to).map(page=>({page,value:'',correction:'',done:false})),
        progress:group.attempt===1,repeat:group.attempt>1?course.decisions[group.base]?.id:undefined,updated:Date.now()});
    }
  }
  for(const row of prepared) {
    const index=course.records.findIndex(existing=>existing.id===row.id);
    if(index===-1)course.records.push(row);
    else course.records[index]=row;
    const absence=row.absence&&course.absences[row.absence];
    if(absence?.method==='makeup'){absence.makeup=row.date;delete absence.time;}
  }
  return null;
}
