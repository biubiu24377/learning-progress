import { deleteStudentData } from './student-management.js';
import { mountLearningAgent } from './learning-agent-ui.js';
import {
  subjects, levels, patterns, weekdays, nowDate, unitStart, unitKey, pages, uid, weekday,
  dateLabel, longDate, rangeLabel, minutes, durationText, scoreMark, openCorrection, makeSubject,
  progress, activeRepeat, nextRange, scheduledClass, regularClass, coursePlan, recommend, seed, addDays, migrateCourse, suggestedAttempt, studentStatus, monthDays, goalSchedule, reflowDrafts, holidayName, classHoliday, diagnosisGrade, unitSlots, setAbsenceHandling, scheduleEntries, saveSchedule, isCourseActive, levelsForSubject, migrateSubjectCourse
} from './model.js';
import { performanceReport } from './performance.js';
import { officialHolidays } from './holidays.js';
import { downloadForecast } from './forecast-export.js';
import { monthlyReport, reportHeaders, downloadMonthlyReport, usageForMonth, formatBookCount } from './monthly-report.js';
import { buildGoalPlan, validateGoalPlan, applyGoalPlan, restoreGoalPlan, hasGoalActivity } from './goal-planner.js';
import { recordOrders, compareRecordRows, compareRecordGroups } from './record-order.js';
import { schoolStages, forecastSeries, parseStage, academicYear, benchmark, renderForecastChart, shiftMonth } from './forecast.js';

const root=document.querySelector('#app');
const dialog=document.querySelector('#dialog');
const today=nowDate();
const storageKey='classwork-desk-v1';
let data;
try { data=JSON.parse(localStorage.getItem(storageKey)) ?? seed(today); }
catch { data=seed(today); }
for (const student of data.students) for (const [id,c] of Object.entries(student.courses)) migrateCourse(migrateSubjectCourse(c,id));
for(const month of Object.values(data.monthlyReports||{}))for(const report of Object.values(month))for(const row of report.courses?.zh?.rows||[])if(row)row.level=({A:'AI',B:'BI',C:'CI'}[row.level]||row.level);
let subjectId='math';
let studentDay='all';
let selectedMonth=today.slice(0,7);
let calendarMonth=today.slice(0,7);
let search='';
let historyFilter='all';
let selectedLevel='';
let recordOrder=recordOrders.some(([value])=>value===data.recordOrder)?data.recordOrder:'priority';
let toastTimer;
let recordContext={};
let focusAfterModal=null;
const closedUnits=new Set();

const paths={
  book:'<path d="M3 5.5A2.5 2.5 0 0 1 5.5 3H11a2 2 0 0 1 2 2v15a2 2 0 0 0-2-2H5.5A2.5 2.5 0 0 0 3 20zM13 5a2 2 0 0 1 2-2h5.5A2.5 2.5 0 0 1 23 5.5V20a2.5 2.5 0 0 0-2.5-2H15a2 2 0 0 0-2 2"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18m-13 5h2m4 0h2m-8 3h2"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  search:'<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>',
  right:'<path d="m9 18 6-6-6-6"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  user:'<circle cx="12" cy="8" r="3.5"/><path d="M4.5 21v-2a5 5 0 0 1 5-5h5a5 5 0 0 1 5 5v2"/>',
  pen:'<path d="m4 20 4-.8L20 7l-3-3L5 16l-1 4ZM14.5 6.5l3 3"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  bag:'<path d="M5 8h14l1 12H4L5 8Z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  sparkle:'<path d="M12 2c0 6.7 3.3 10 10 10-6.7 0-10 3.3-10 10 0-6.7-3.3-10-10-10 6.7 0 10-3.3 10-10Z"/>',
  math:'<path d="M4 7h7M7.5 3.5v7m7 6h6m-6 3h6M4 16h7"/>',
  en:'<path d="m3 19 5-13 5 13m-8-4h6m5-2a3 3 0 1 1 6 0v6m0-3a3 3 0 1 0-3 3 3 3 0 0 0 3-3Z"/>',
  sliders:'<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2.5" fill="white"/><circle cx="15" cy="17" r="2.5" fill="white"/>',
  folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>'
};
const icon=name=>'<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[name]+'</svg>';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button=(action,label,ico='',className='secondary',attrs='')=>'<button type="button" class="btn '+className+'" data-action="'+action+'" '+attrs+'>'+ (ico?icon(ico):'')+esc(label)+'</button>';
const option=(value,label,current)=>'<option value="'+esc(value)+'" '+(String(value)===String(current)?'selected':'')+'>'+esc(label)+'</option>';
const levelOptions=(value,subject=subjectId)=>levelsForSubject(subject).map(level=>option(level,level,value)).join('');
const patternOptions=value=>patterns.map((pattern,index)=>option(index,pattern.join('／')+' 張 · '+pattern.length+' 次',value)).join('');
const getStudent=()=>data.students.find(s=>s.id===data.selected)??data.students[0];
const course=()=>getStudent()?.courses[subjectId];
const getHolidays=()=>({...officialHolidays,...data.holidays});
const absenceLabels={home:'帶回家',makeup:'補課',delay:'進度往後延'};
const correctionsOptions=value=>option('','—',value)+option('circle','⭕️ 成功',value)+option('triangle','🔺 未成功',value);

function persist() {
  try { localStorage.setItem(storageKey,JSON.stringify(data)); return true; }
  catch { toast('瀏覽器無法儲存資料，本次變更僅保留在目前頁面。'); return false; }
}
function toast(message) {
  const el=document.querySelector('#toast');
  el.textContent=message;
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>{el.textContent='';},3900);
}
function commit(message) {
  const saved=persist();
  render();
  if (saved && message) toast(message);
}
function displayProgress(c) {
  const done=progress(c);
  return done ? '已完成第 '+done+' 張' : '從第 1 張開始';
}
function studentList() {
  const matches=data.students.filter(s=>(s.name.includes(search.trim())||s.grade.includes(search.trim()))&&(studentDay==='all'||Object.values(s.courses).some(c=>isCourseActive(c)&&c.days.includes(Number(studentDay)))));
  return matches.length ? matches.map(s=>{
    const index=data.students.indexOf(s);
    const active=s.id===getStudent()?.id;
    return '<button type="button" class="student '+(active?'active':'')+'" data-action="student" data-id="'+esc(s.id)+'" '+(active?'aria-current="true"':'')+'><span class="avatar c'+index%3+'">'+esc(s.name.charAt(0))+'</span><span><strong>'+esc(s.name)+'</strong><small>'+esc(s.grade)+(s.demo?' · 範例':'')+'</small>'+statusBadges(s)+'</span>'+icon('right')+'</button>';
  }).join('') : '<p class="empty">沒有符合的學生</p>';
}
function render() {
  const student=getStudent();
  if (!student) {
    root.innerHTML='<aside class="sidebar"><div class="brand"><span class="brand-mark">'+icon('book')+'</span><div><strong>學習進度簿</strong><small>教材與課程管理</small></div></div><div class="side-heading"><span>學生名單</span>'+button('new-student','新增學生','plus','ghost compact')+'</div></aside><div class="workspace"><header class="top"><strong>學習進度簿</strong></header><main id="main"><section class="panel panel-pad"><h1>尚無學生資料</h1><p class="muted">新增學生後即可設定科目、教材進度與上課安排。</p>'+button('new-student','新增第一位學生','plus','primary')+'</section></main></div>';
    return;
  }
  const enrolled=Object.entries(student.courses).filter(([,c])=>isCourseActive(c));
  if(!enrolled.some(([id])=>id===subjectId))subjectId=enrolled[0]?.[0]||'math';
  const c=course();
  const absences=enrolled.filter(([,entry])=>entry.absences[today]);
  const canAbsence=enrolled.some(([,entry])=>regularClass(entry,today,getHolidays())&&nextRange(entry)&&!coursePlan(entry,getHolidays(),today)?.absence);
  const todayText=new Intl.DateTimeFormat('zh-TW',{timeZone:'Asia/Taipei',month:'long',day:'numeric',weekday:'long'}).format(new Date(today+'T12:00:00Z'));
  const holiday=enrolled.length?classHoliday(c,today,getHolidays()):null;
  root.innerHTML='<aside class="sidebar"><div class="brand"><span class="brand-mark">'+icon('book')+'</span><div><strong>學習進度簿</strong><small>教材與課程管理</small></div></div><div class="side-heading"><span>學生名單</span>'+button('new-student','新增學生','plus','ghost compact')+'</div><label class="student-menu"><span>學生選單</span><select id="student-day" aria-label="學生選單">'+option('all','所有學生',studentDay)+[1,2,3,4,5,6].map(day=>option(day,'星期'+weekdays[day],studentDay)).join('')+'</select></label><label class="search">'+icon('search')+'<input id="search" type="search" placeholder="搜尋學生" aria-label="搜尋學生" value="'+esc(search)+'"></label><nav class="student-list" aria-label="學生名單">'+studentList()+'</nav><div class="side-bottom">'+button('monthly-report','當月報表','folder','ghost')+button('holidays','休假日設定','calendar','ghost')+'</div></aside>'+
  '<div class="workspace"><header class="top"><div class="breadcrumb">'+icon('user')+'學生'+icon('right')+'<strong>教材概覽</strong></div><div class="top-actions"><span class="date-pill">'+icon('calendar')+esc(todayText)+'</span>'+button('share-site','分享／邀請老師','user','primary')+'</div></header><main id="main">'+
  '<section class="hero" aria-label="學生概覽"><div class="hero-student"><div class="section-kicker">學生教材概覽</div><h1>'+esc(student.name)+'</h1><p>'+esc(student.grade)+(student.demo?' · 範例學生':'')+(absences.length?' · 今日已請假 '+esc(absences.map(([id,entry])=>subjects[id]+'／'+absenceLabels[entry.absences[today].method]).join('、')):'')+(holiday?' · '+esc(holiday):'')+'</p><div class="student-note"><strong>學生備註</strong><p>'+(student.note?.trim()?esc(student.note):'尚未填寫，可在學生資料中新增。')+'</p></div></div><div class="hero-actions">'+
  (canAbsence||absences.length?button('absence',canAbsence?'請假':'查看請假','calendar','secondary'):'')+
  button('edit-student','學生資料','sliders','secondary')+(enrolled.length?'<div class="hero-analysis-actions">'+button('forecast-progress','進度預測表','calendar','secondary')+button('analysis','表現分析','sparkle','secondary')+'</div>'+button('goal','目標設定','calendar','primary'):'')+'</div></section>'+
  '<nav class="subjects" aria-label="科目">'+Object.entries(subjects).filter(([id])=>isCourseActive(student.courses[id])).map(([id,name])=>{
    const entry=student.courses[id];
    return '<button type="button" class="subject '+(id===subjectId?'active':'')+'" data-action="subject" data-id="'+id+'" aria-pressed="'+(id===subjectId)+'"><span class="subject-icon '+id+'">'+icon(id==='zh'?'book':id)+'</span><span class="subject-copy"><span class="subject-title"><strong>'+name+'</strong><span class="subject-level">'+esc(entry.level)+'</span></span><small>'+displayProgress(entry)+'</small></span></button>';
  }).join('')+'</nav>'+
  (enrolled.length?'<div class="content"><section class="stack" aria-label="教材紀錄"><div class="heading"><div><h2>'+subjects[subjectId]+'教材紀錄</h2><p>每個單位 10 張 · 每次上課或作業顯示一列</p></div>'+button('new-record','新增紀錄','plus','secondary')+'</div>'+
  '<div class="filters" aria-label="篩選教材紀錄">'+[['all','全部'],['month','月份'],['material','教材'],['class','上課'],['home','回家作業']].map(([value,name])=>button('filter',name,'','chip '+(value===historyFilter?'active':''),'data-id="'+value+'" aria-pressed="'+(value===historyFilter)+'"')).join('')+
  (historyFilter==='month'?'<input id="history-month" type="month" aria-label="紀錄月份" value="'+esc(selectedMonth)+'">':'')+'<select id="history-level" aria-label="篩選階級">'+option('','目前階級',selectedLevel)+option('*','所有階級',selectedLevel)+[...new Set([c.level,...c.records.map(row=>row.level)])].map(level=>option(level,level,selectedLevel)).join('')+'</select></div><label class="history-order"><span>顯示順序</span><select id="history-order" aria-label="教材紀錄排序">'+recordOrders.map(([value,label])=>option(value,label,recordOrder)).join('')+'</select></label>'+
  '<p class="history-order-note">'+({priority:'今日有紀錄的單位置頂，接著顯示目前進度與待完成安排。',asc:'各單位按最早日期排列，單位內由舊到新。未排日期置後。',desc:'各單位按最近日期排列，單位內由新到舊。未排日期置後。',material:'依教材階級、單位張號與練習次數排列。'}[recordOrder])+'</p>'+renderUnits(c)+'</section><aside class="stack support" aria-label="課程安排">'+renderPlanning(c)+renderCalendar(c)+renderSuggestion(c)+'</aside></div>':'<section class="panel panel-pad"><h2>尚未選擇學習科目</h2><p class="muted">請到學生資料勾選科目，即可設定教材進度與上課安排。原有教材紀錄會保留。</p>'+button('edit-student','選擇學習科目','sliders','primary')+'</section>')+'</main></div>';
}
function statusBadges(student) {
  const names={leave:'請假',due:'需到課',complete:'已完成作業'};
  return '<span class="student-status">'+studentStatus(student,today,getHolidays()).map(key=>'<span class="status-'+key+'">'+names[key]+'</span>').join('')+'</span>';
}
function getGroups(c) {
  const map=new Map();
  const ensure=(level,from,attempt=1)=>{
    const base=unitKey(level,from);
    const key=base+':'+attempt;
    if(!map.has(key)) map.set(key,{key,base,level,from:unitStart(from),attempt,rows:[]});
    return map.get(key);
  };
  const shownLevel=selectedLevel||c.level;
  const allLevels=shownLevel==='*'?[...new Set([c.level,...c.records.map(r=>r.level)])]:[shownLevel];
  for(const level of allLevels) for(let from=1;from<=200;from+=10) ensure(level,from);
  for(const row of c.records) {
    if(row.type==='diagnosis') {
      map.set('diagnosis:'+row.id,{key:'diagnosis:'+row.id,diagnosis:true,level:row.level,rows:[row]});
    } else ensure(row.level,row.from,row.attempt||1).rows.push(row);
  }
  const plan=coursePlan(c,getHolidays(),today)??nextRange(c);
  if(plan) {
    const existing=c.records.filter(r=>r.level===plan.level&&r.repeat===plan.repeat&&r.type!=='diagnosis'&&unitStart(r.from)===unitStart(plan.from));
    const attempt=plan.record?.attempt??(plan.repeat?suggestedAttempt(c,plan.level,plan.from,plan.to,plan.repeat):existing.find(r=>r.progress)?.attempt||1);
    ensure(plan.level,plan.from,attempt).current=true;
  }
  return [...map.values()].filter(g=>shownLevel==='*'||g.level===shownLevel)
    .filter(g=>historyFilter!=='month'||g.rows.some(r=>r.date?.startsWith(selectedMonth)))
    .filter(g=>!['class','home'].includes(historyFilter)||g.rows.some(r=>r.type===historyFilter))
    .sort((a,b)=>compareRecordGroups({...a,rows:historyRows(a)},{...b,rows:historyRows(b)},recordOrder,today));
}
function historyRows(group){return group.rows.filter(row=>(!['class','home'].includes(historyFilter)||historyFilter===row.type)&&(historyFilter!=='month'||row.date?.startsWith(selectedMonth)));}
function renderUnits(c) {
  const plan=coursePlan(c,getHolidays(),today)??nextRange(c);
  const list=getGroups(c);
  if(!list.length) return '<article class="panel panel-pad"><p class="empty">這個篩選範圍目前沒有紀錄。</p></article>';
  return list.map(group=>{
    const rows=historyRows(group).sort((a,b)=>compareRecordRows(a,b,recordOrder,today));
    if(group.diagnosis) return '<article class="panel diagnosis"><div class="unit-head"><div class="unit-title"><span class="level-tag">'+esc(group.level)+'</span><strong>學診</strong><span class="badge gray">階段學習檢測</span></div><div class="unit-status-row"><p class="state"><strong>目前狀態</strong>　'+(rows[0].completed?'已完成':'待完成')+'</p><button type="button" class="unit-add" data-action="schedule-diagnosis" data-id="'+esc(rows[0].id)+'" aria-label="安排學診日期與預訂耗時" title="安排學診時間">⋯</button></div></div><div class="unit-body">'+rows.map(renderRecord).join('')+'</div></article>';
    const decision=c.decisions[group.base];
    const pending=rows.some(row=>row.sheets.some(openCorrection));
    const label=decision?.value==='yes'?'已安排重新練習':decision?.value==='no'?'否':'待老師確認';
    const done=new Set(rows.filter(r=>r.completed).flatMap(r=>pages(r.from,r.to)));
    const status=(pending?'有待訂正教材 · ':'')+(group.current?'進行中 · 下一次 '+rangeLabel(plan.from,plan.to):done.size===10?'此輪練習已完成':rows.length?'已有學習紀錄':group.attempt===1&&group.level===c.level&&c.base>=group.from+9?'已完成（起始進度）':'待安排');
    const collapseKey=getStudent().id+':'+subjectId+':'+group.key;
    const open=group.current||rows.length>0;
    return '<details class="panel unit" data-collapse="'+esc(collapseKey)+'" '+(open&&!closedUnits.has(collapseKey)?'open':'')+'><summary class="unit-summary">'+
      '<div class="unit-head"><div class="unit-title"><span class="level-tag">'+esc(group.level)+'</span><strong>'+rangeLabel(group.from,group.from+9)+'</strong><span class="practice-count">第 '+group.attempt+' 次練習</span>'+icon('down')+'</div><div class="unit-status-row"><p class="state"><strong>目前狀態</strong>　'+esc(status)+'</p><button type="button" class="unit-add" data-action="unit-schedule" data-key="'+esc(group.key)+'" aria-label="安排此單位上課日期與預訂耗時" title="安排此單位上課日期與預訂耗時">⋯</button></div></div></summary>'+
      '<div class="unit-body">'+rows.concat(historyFilter==='all'||historyFilter==='material'?unitSlots(c,group).map(slot=>({...slot,level:group.level,attempt:group.attempt,placeholder:true})):[]).sort((a,b)=>compareRecordRows(a,b,recordOrder,today)).map(row=>row.placeholder?'<div class="record record-placeholder"><span></span><div class="range-cell"><small>'+rangeLabel(row.from,row.to)+'</small></div><span></span><button type="button" class="record-edit" data-action="schedule-slot" data-key="'+esc(group.key)+'" data-from="'+row.from+'" data-to="'+row.to+'" aria-label="安排第 '+row.from+'–'+row.to+' 張上課日期與預訂耗時" title="安排上課時間">⋯</button></div>':renderRecord(row)).join('')+'</div>'+
      '<div class="unit-foot"><span><strong>是否重新練習？</strong>　'+esc(label)+'</span>'+
      button('decision','設定','sliders','ghost compact','data-key="'+esc(group.base)+'"')+'</div></details>';
  }).join('');
}
function renderRecord(row) {
  const duration=durationText(minutes(row.start,row.end));
  const time=row.start&&row.end?esc(row.start+'～'+row.end):row.scheduleMinutes?'預訂耗時':'—';
  const durationLabel=row.start&&row.end?duration+(row.scheduleMinutes?'／預訂耗時 '+durationText(row.scheduleMinutes):''):row.scheduleMinutes?durationText(row.scheduleMinutes):duration;
  return '<div class="record"><time datetime="'+esc(row.date)+'">'+(row.date?dateLabel(row.date):'未排日期')+'</time><div class="range-cell"><span class="type '+(row.type==='home'?'home':'')+'">'+(row.type==='diagnosis'?'學診':row.type==='home'?'回家作業':row.absence?'補課':'上課')+'</span><small>'+(row.type==='diagnosis'?'整個 '+esc(row.level)+' 階段 · '+esc(diagnosisGrade(row))+(row.result==='mastered'?' · 已學會':row.result==='review'?' · 需要加強':''):rangeLabel(row.from,row.to))+(row.completed?'':' · 待完成')+'</small></div><div class="time-cell">'+time+'<strong>'+durationLabel+'</strong></div>'+'<button type="button" class="record-edit" data-action="'+(row.manualSchedule&&!row.completed&&!row.start&&!row.end?'schedule-existing':'edit-record')+'" data-id="'+esc(row.id)+'" aria-label="'+(row.manualSchedule&&!row.completed&&!row.start&&!row.end?'安排上課日期與預訂耗時':'查看／編輯紀錄')+'" title="'+(row.manualSchedule&&!row.completed&&!row.start&&!row.end?'安排上課時間':'查看／編輯')+'">⋯</button></div>';
}
function renderPlanning(c) {
  const plan=coursePlan(c,getHolidays(),today);
  const due=c.homeDays.includes(weekday(today))&&scheduledClass(c,today,getHolidays());
  let line='此階級已完成';
  let note='可在學生資料調整目前階級。';
  if (plan) {
    line=rangeLabel(plan.from,plan.to);
    if (plan.absence?.method==='home') note='請假教材已改為回家作業，待老師確認完成。';
    else if (plan.absence?.method==='makeup') note=plan.date?'補課 '+longDate(plan.date):'待安排補課日期';
    else note=plan.date?longDate(plan.date)+' · '+(plan.type==='home'?'回家作業':plan.repeat?'重新練習':'上課教材'):'請先設定固定上課日。';
  }
  return '<section class="panel panel-pad"><div class="panel-title">'+icon('calendar')+'<h2>下次安排</h2></div><strong>'+esc(line)+'</strong><p>'+esc(note)+'</p>'+
    (c.records.some(row=>row.sheets.some(openCorrection))?'<p class="notice">下次先處理尚未成功的訂正。</p>':'')+
    '<div class="mini">'+(plan?.absence?.method==='makeup'?button('reschedule','設定補課日期','calendar','secondary','data-id="'+esc(plan.absence.date)+'"'):'')+
    (plan&&!plan.repeat&&!plan.absence?button('configuration','設定上課配置','sliders','secondary'):'')+'</div>'+
    '<p class="divider">固定上課　'+esc(daysText(c.days))+'<br>回家作業　'+esc(daysText(c.homeDays))+'</p>'+
    (due?'<span class="badge orange">今天可回家作業</span>':'')+'</section>';
}
const daysText=days=>[...days].sort((a,b)=>a-b).map(day=>'週'+weekdays[day]).join('、')||'未設定';
function renderSuggestion(c) {
  const item=recommend(c)[0];
  return '<section class="panel panel-pad recommend"><div class="panel-title">'+icon('sparkle')+'<h2>作業推薦</h2></div>'+
    (item?'<strong>'+esc(item.level)+'｜'+rangeLabel(item.from,item.to)+'</strong><p>依已完成教材的逐張成績與訂正狀態挑選。</p>'+button('recommend','查看推薦','sparkle','secondary'):'<p>完成一個 10 張單位後，可依成績與訂正紀錄推薦複習範圍。</p>')+'</section>';
}

function modal(title,body,onSubmit,opts={}) {
  dialog.classList.toggle('analysis-dialog',Boolean(opts.wide));
  const wasOpen=dialog.open;
  if (!wasOpen) focusAfterModal=document.activeElement;
  dialog.innerHTML='<form id="modal-form"><header class="modal-head"><h2 id="dialog-title">'+esc(title)+'</h2>'+button('close','關閉','close','ghost compact')+'</header><div class="modal-body">'+body+'<p class="form-error" role="alert" id="form-error"></p></div><footer class="modal-foot">'+
    (opts.remove?button('remove',opts.remove,'','ghost danger delete'):'')+button('close','取消','','secondary')+
    (onSubmit?'<button type="submit" class="btn primary">'+esc(opts.save||'儲存')+'</button>':'')+'</footer></form>';
  if (!wasOpen) dialog.showModal();
  document.querySelector('#modal-form').addEventListener('submit',event=>{
    event.preventDefault();
    const error=onSubmit?.(new FormData(event.currentTarget),event.currentTarget);
    if (typeof error==='string') showError(error);
  });
  return document.querySelector('#modal-form');
}
function showError(error) {
  const target=dialog.querySelector('#form-error');
  if (target) { target.textContent=error; target.scrollIntoView({block:'nearest'}); }
}
function closeModal() { if(dialog.open) dialog.close(); }
dialog.addEventListener('close',()=>{if(focusAfterModal?.isConnected) focusAfterModal.focus();});
const field=(label,html)=>'<label class="field">'+esc(label)+html+'</label>';
const input=(name,type,value,attrs='')=>'<input name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+attrs+'>';
const select=(name,options,attrs='')=>'<select name="'+name+'" '+attrs+'>'+options+'</select>';
const fieldset=(label,html)=>'<div class="form-section"><div class="section-label">'+esc(label)+'</div>'+html+'</div>';
const checkboxDays=(name,values)=>'<div class="pick-days">'+[1,2,3,4,5,6,0].map(day=>'<label><input type="checkbox" name="'+name+'" value="'+day+'" '+(values.includes(day)?'checked':'')+'>週'+weekdays[day]+'</label>').join('')+'</div>';
function deleteStudentDialog(student) {
  const recordCount=Object.values(student.courses||{}).reduce((sum,c)=>sum+(c.records?.length||0),0);
  modal('刪除學生資料',
    '<p>即將刪除學生：<strong>'+esc(student.name)+'</strong>（'+esc(student.grade)+'）</p>'+
    '<p class="notice">將一併刪除此學生所有科目的教材、成績、作答時間、訂正、作業排程、目標、分析與教師決策，以及歷月報表資料。共 '+recordCount+' 份教材／學診紀錄。其他學生不受影響。</p>'+
    '<p class="muted">刪除後無法直接復原。此操作會儲存在目前瀏覽器。</p>'+
    field('請完整輸入學生姓名以確認',input('confirmationName','text','','required autocomplete="off"'))+
    '<label class="plan-check"><input type="checkbox" name="confirmDelete" required>我確認要刪除這位學生及其相關資料</label>',
    fd=>{
      if(!fd.has('confirmDelete'))return '請先勾選確認刪除。';
      const result=deleteStudentData(data,student.id,fd.get('confirmationName'));
      if(result.error)return result.error;
      const previous=data;data=result.data;
      if(!persist()){data=previous;return '儲存失敗，未刪除學生資料。請檢查瀏覽器儲存空間後重試。';}
      search='';studentDay='all';subjectId='math';selectedLevel='';historyFilter='all';reportStudent='all';closedUnits.clear();
      closeModal();render();toast('已刪除學生「'+student.name+'」及相關資料');
    },{save:'確認刪除學生'});
  dialog.querySelector('[type=submit]').className='btn danger';
}

function editStudent(student=null) {
  const form=modal(student?'學生資料':'新增學生',
    '<div class="fields">'+field('學生姓名',input('name','text',student?.name,'required maxlength="40"'))+
    field('年級',input('grade','text',student?.grade,'required maxlength="25" placeholder="例如：國小三年級"'))+'</div>'+
    field('學生備註','<textarea name="note" rows="4" maxlength="2000" placeholder="例如：學習習慣、需要留意的事項、教學提醒">'+esc(student?.note??'')+'</textarea>')+
    fieldset('學習科目','<div class="pick-days">'+Object.entries(subjects).map(([id,name])=>'<label><input type="checkbox" name="enrolled-subject" value="'+id+'" '+(student&&isCourseActive(student.courses[id])?'checked':'')+'>'+name+'</label>').join('')+'</div><p class="muted">勾選後設定該科教材與上課安排。取消勾選會保留原有紀錄。</p>')+
    Object.entries(subjects).map(([id,name])=>{
      const c=student?.courses[id]??makeSubject();
      const currentProgress=progress(c);
      return '<div data-course-config="'+id+'">'+fieldset(name,'<div class="fields">'+field('目前階級',select(id+'-level',levelOptions(c.level,id)))+
        field('已完成到第幾張',input(id+'-base','number',currentProgress,'required min="0" max="200"'))+'</div>'+
        '<span class="muted">固定上課日</span>'+checkboxDays(id+'-days',c.days)+
        '<span class="muted">帶作業回家的星期</span>'+checkboxDays(id+'-home',c.homeDays))+'</div>';
    }).join(''),
    fd=>{
      const name=fd.get('name').trim(),grade=fd.get('grade').trim();
      if (!name||!grade) return '請填寫姓名與年級。';
      const entry=student??{id:uid(),courses:{}};
      entry.name=name;
      entry.grade=grade;
      entry.note=String(fd.get('note')??'').trim();
      const enrolled=fd.getAll('enrolled-subject');
      for (const id of Object.keys(subjects)) {
        const c=entry.courses[id]??makeSubject();
        c.subject=id;
        c.active=enrolled.includes(id);
        entry.courses[id]=c;
        if(!c.active)continue;
        const level=fd.get(id+'-level');
        const mark=Number(fd.get(id+'-base'));
        if (c.level!==level||mark!==progress(c)) c.base=mark;
        c.level=level;
        c.days=fd.getAll(id+'-days').map(Number);
        c.homeDays=fd.getAll(id+'-home').map(Number);
        entry.courses[id]=c;
      }
      if (!student) data.students.push(entry);
      data.selected=entry.id;
      selectedLevel='';
      closeModal();
      commit(student?'學生資料已更新':'已新增學生');
    },{remove:student?'刪除學生':null});
  if(student)form.querySelector('[data-action=remove]').addEventListener('click',event=>{
    event.stopPropagation();deleteStudentDialog(student);
  });
  const updateSubjects=()=>{
    const selected=new Set([...form.querySelectorAll('[name=enrolled-subject]:checked')].map(el=>el.value));
    for(const section of form.querySelectorAll('[data-course-config]')){
      section.hidden=!selected.has(section.dataset.courseConfig);
      for(const el of section.querySelectorAll('input,select'))el.disabled=section.hidden;
    }
  };
  for(const checkbox of form.querySelectorAll('[name=enrolled-subject]'))checkbox.addEventListener('change',updateSubjects);
  updateSubjects();
}
let reportMonth=today.slice(0,7);
let reportShowPending=Boolean(data.reportShowPending);
const reportCount=(total,pending)=>reportShowPending?formatBookCount(total,pending):total;
let reportStudent='all';
function monthlyReportDialog() {
  const all=monthlyReport(data,reportMonth,today);
  const shown=reportStudent==='all'?all:all.filter(s=>s.id===reportStudent);
  const attr=(student,course='',row='',unit='')=>'data-report-student="'+esc(student)+'" data-report-course="'+course+'" data-report-row="'+row+'" data-report-unit="'+unit+'"';
  const entry=(name,type,value,attrs)=>input(name,type,value,attrs);
  let table='';
  for(const student of shown){
    let first=true;
    const total=student.courses.reduce((n,c)=>n+c.rows.length,0);
    for(const c of student.courses)c.rows.forEach((row,i)=>{
      const key=attr(student.id,c.id,i);
      table+='<tr class="'+(first?'report-student-start ':'')+(i===c.rows.length-1?'report-course-end':'')+'">';
      if(first)table+='<td rowspan="'+total+'">'+entry('report-code','text',student.code,attr(student.id)+' maxlength="50" aria-label="'+esc(student.name)+' 學生ID"')+'</td><th scope="rowgroup" rowspan="'+total+'">'+esc(student.name)+'</th><td rowspan="'+total+'">'+entry('report-grade','text',student.grade,attr(student.id)+' maxlength="25" aria-label="'+esc(student.name)+' 學年"')+'</td>';
      if(i===0)table+='<td rowspan="'+c.rows.length+'">'+'<span aria-label="'+esc(student.name+' '+c.name)+' 狀態">'+(c.active?'N':'—')+'</span>'+'</td><td rowspan="'+c.rows.length+'">'+select('report-change',option('','—',c.change)+option('新','新',c.change)+option('退','退',c.change),key+' aria-label="'+esc(student.name+' '+c.name)+' 異動"')+'</td><th scope="rowgroup" rowspan="'+c.rows.length+'">'+c.code+'</th>';
      table+='<td>'+select('report-level',option('','—',row.level)+levelOptions(row.level,c.id),key+' aria-label="'+esc(student.name+' '+c.name)+' 第'+(i+1)+'列階段"')+'</td>'+
        row.counts.map((count,u)=>'<td><div class="report-count-cell">'+entry('report-count','number',count,attr(student.id,c.id,i,u)+' min="0" max="999" step="1" inputmode="numeric" '+(!row.level?'disabled ':'')+'aria-label="'+esc(student.name+' '+c.name+' '+row.level)+' 第'+(u*10+1)+'至'+(u*10+10)+'張使用本數"')+'<span data-report-pending>'+(!reportShowPending||count===''?'':'（'+esc(row.pendingCounts[u])+'）')+'</span></div></td>').join('')+'<td class="report-total">'+esc(row.scheduled)+'</td><td class="report-total" data-report-books>'+esc(reportCount(row.books,row.booksPending))+'</td></tr>';
      first=false;
    });
  }
  const form=modal('當月報表',
    '<div class="fields">'+field('報表月份',input('reportMonth','month',reportMonth,'required aria-label="報表月份"'))+
    field('學生範圍',select('reportStudent',option('all','所有學生',reportStudent)+data.students.map(s=>option(s.id,s.name,reportStudent)).join(''),'aria-label="學生範圍"'))+'</div>'+
    '<p class="muted">N＝有學習此科；新＝新加入；退＝不再學習。每科預留兩列，跨階段分列顯示，超過兩個階段時自動增加列數。</p>'+
    '<p class="muted">上課與回家作業排定日期後即計入，不必登記成績；本月未來已排定的教材也會計算。每格代表 10 張一單位的本數，同份分次安排只計一本，重新練習另計。</p>'+
    '<label class="forecast-line"><input type="checkbox" name="reportShowPending" '+(reportShowPending?'checked':'')+'>顯示未登記／未寫完本數</label><p class="report-count-legend">預設只顯示總本數。勾選後以 3（2）表示共 3 本，其中 2 本尚未全數登記成績。↓ 也算已登記；手動增加且無成績的本數也列入括號。Excel 套用此選擇。</p>'+
    '<p class="muted">安排張數依當月排定的教材張號計算。本數歸於該份教材首次排定的月份，跨月接續安排的張數則歸於各自月份。未排日期的紀錄暫不計入，學診不列入教材本數。</p>'+
    '<p class="muted">學生ID預設使用系統ID，可改填教室編號。狀態依學生資料的科目勾選自動顯示 N 或 —，異動可另外標記。表格修改自動保存在目前瀏覽器，匯出檔案包含所選學生。</p>'+
    '<div>'+button('report-recalculate','依紀錄重新帶入本數','sliders','secondary compact')+'</div><p id="report-save-status" class="report-save-status" role="status" aria-live="polite">已依教材紀錄自動帶入，先前的手動修正會保留。</p>'+
    '<div class="monthly-report-scroll" tabindex="0" aria-label="當月報表，可左右捲動"><table class="monthly-report-table"><thead><tr>'+reportHeaders.map(v=>'<th scope="col">'+esc(v)+'</th>').join('')+'</tr></thead><tbody>'+table+'</tbody></table></div>',
    ()=>{
      const students=monthlyReport(data,reportMonth,today).filter(s=>reportStudent==='all'||s.id===reportStudent);
      if(!students.length)return '目前沒有可匯出的學生。';
      const codes=students.map(s=>s.code.trim());
      if(codes.some(v=>!v)||new Set(codes).size!==codes.length)return '學生ID不可空白或重複，請先修正。';
      for(const s of students)for(const c of s.courses){
        const chosen=c.rows.map(row=>row.level).filter(Boolean);
        if(new Set(chosen).size!==chosen.length)return s.name+'的'+c.name+'階段重複，請將不同階段分列。';
      }
      const submit=form.querySelector('[type=submit]');submit.disabled=true;submit.textContent='產生 Excel…';
      downloadMonthlyReport(students,reportMonth,{showPending:reportShowPending}).then(()=>{
        form.querySelector('#report-save-status').textContent='Excel 已產生並開始下載。';
      }).catch(error=>showError(error.message||'匯出失敗，請重試。')).finally(()=>{submit.disabled=false;submit.textContent='下載 Excel';});
    },{wide:true,save:'下載 Excel'});
  form.elements.reportShowPending.addEventListener('change',()=>{reportShowPending=form.elements.reportShowPending.checked;data.reportShowPending=reportShowPending;persist();monthlyReportDialog();});
  form.elements.reportMonth.addEventListener('change',()=>{
    if(!/^\d{4}-\d{2}$/.test(form.elements.reportMonth.value)||!form.elements.reportMonth.validity.valid)return;
    reportMonth=form.elements.reportMonth.value;monthlyReportDialog();
  });
  form.elements.reportStudent.addEventListener('change',()=>{reportStudent=form.elements.reportStudent.value;monthlyReportDialog();});
  form.querySelector('[data-action=report-recalculate]').addEventListener('click',()=>{
    for(const s of shown){
      const manual=data.monthlyReports?.[reportMonth]?.[s.id];
      if(manual)for(const c of Object.values(manual.courses||{}))for(const row of c.rows||[])if(row)delete row.counts;
    }
    const saved=persist();monthlyReportDialog();
    dialog.querySelector('#report-save-status').textContent=saved?'已依教材紀錄重新計算本數。':'已重新計算，但瀏覽器儲存失敗。';
  });
  const save=event=>{
    const el=event.target;
    if(!el.dataset.reportStudent)return;
    if(!el.validity.valid)return;
    const studentId=el.dataset.reportStudent;
    data.monthlyReports??={};data.monthlyReports[reportMonth]??={};
    const manual=data.monthlyReports[reportMonth][studentId]??={courses:{}};
    manual.courses??={};
    const cId=el.dataset.reportCourse,i=Number(el.dataset.reportRow),u=Number(el.dataset.reportUnit);
    if(el.name==='report-code')manual.code=el.value;
    if(el.name==='report-grade')manual.grade=el.value;
    if(cId){
      const c=manual.courses[cId]??={};
      if(el.name==='report-change')c.change=el.value;
      if(el.name==='report-level'||el.name==='report-count'){
        c.rows??=[];c.rows[i]??={};
        if(el.name==='report-level'){
          c.rows[i].level=el.value;
          c.rows[i].counts=usageForMonth(data.students.find(s=>s.id===studentId).courses[cId],reportMonth,today)[el.value]||Array(20).fill('');
        }else{c.rows[i].counts??={};c.rows[i].counts[u]=el.value===''?'':Number(el.value);}
      }
    }
    const saved=persist();
    if(el.name==='report-count'){
      const updated=monthlyReport(data,reportMonth,today).find(s=>s.id===studentId).courses.find(c=>c.id===cId).rows[i];
      el.closest('tr').querySelector('[data-report-books]').textContent=reportCount(updated.books,updated.booksPending);
      el.closest('td').querySelector('[data-report-pending]').textContent=!reportShowPending||el.value===''?'':'（'+updated.pendingCounts[u]+'）';
    }
    if(el.name==='report-level'||el.name==='report-change')monthlyReportDialog();
    dialog.querySelector('#report-save-status')?.replaceChildren(document.createTextNode(saved?'已儲存在此瀏覽器':'儲存失敗，請保留此頁並稍後重試。'));
  };
  form.addEventListener('input',save);
  form.addEventListener('change',event=>{if(event.target.tagName==='SELECT')save(event);});
}
function holidayDialog() {
  const dates={...getHolidays()};
  for(let offset=0;offset<90;offset++) {
    const date=addDays(today,offset);
    const name=holidayName(date,getHolidays());
    if(name)dates[date]=name;
  }
  const future=Object.entries(dates).filter(([date,name])=>date>=today&&name).sort(([a],[b])=>a.localeCompare(b)).slice(0,12);
  const form=modal('休假日設定',
    '<p class="muted">休假當天停課，教材依原順序往後排。預設休假為所有週六、週日，以及 2026、2027 年的國定假日與補假。學生若有固定六日排課，週末依該生課表上課；另設的停課日仍會停課。可新增停課日或將指定日期改為照常上課。</p><div class="fields">'+
    field('休假日期',input('date','date',today,'required'))+field('名稱',input('name','text','','required maxlength="40" placeholder="例如：教室休假"'))+
    '</div>'+fieldset('接下來的休假日',future.map(([date,name])=>'<div class="holiday-row"><span>'+esc(longDate(date)+' · '+name)+'</span>'+button('restore-holiday','照常上課','','ghost compact','data-date="'+date+'"')+'</div>').join('')||'<p class="empty">尚無排定休假。</p>'),
    fd=>{
      const name=fd.get('name').trim();
      if (!name) return '請輸入休假日名稱。';
      data.holidays[fd.get('date')]=name;
      for(const student of data.students)for(const entry of Object.values(student.courses))reflowDrafts(entry,getHolidays(),today);
      closeModal();
      commit('休假日已儲存');
    });
  if(form) form.elements.name.focus();
}
function configure() {
  const c=course();
  const plan=nextRange(c);
  if (!plan||plan.repeat||coursePlan(c,getHolidays(),today)?.absence) return;
  const key=unitKey(plan.level,plan.from);
  modal('上課配置',
    '<p>'+esc(c.level)+'｜'+rangeLabel(unitStart(plan.from),unitStart(plan.from)+9)+'</p>'+
    field('每次上課張數',select('pattern',patternOptions(plan.pattern))),
    fd=>{
      c.configs[key]=Number(fd.get('pattern'));
      closeModal();
      commit('上課配置已更新');
    });
}
function unitDecision(key) {
  const c=course();
  const [level,raw]=key.split(':');
  const from=Number(raw);
  const previous=c.decisions[key];
  const form=modal('是否重新練習？',
    '<p>'+esc(level)+'｜'+rangeLabel(from,from+9)+'</p>'+
    field('老師判斷',select('decision',option('pending','待判斷',previous?.value)+option('no','否，接續新進度',previous?.value)+option('yes','是，重新練習完整 10 張',previous?.value)))+
    '<div id="decision-config" '+(previous?.value==='yes'?'':'hidden')+'>'+field('重新練習的上課配置',select('pattern',patternOptions(previous?.pattern??0)))+'</div>',
    fd=>{
      const value=fd.get('decision');
      if (value==='yes'&&level!==c.level) return '請先在學生資料切換至這個教材階級。';
      if (value==='yes'&&progress(c)<from+9) return '完成此單位的原定進度後，就可以安排整個單位重新練習。';
      const active=activeRepeat(c);
      if (value==='yes'&&active&&active.decision.id!==previous?.id) return '請先完成目前正在進行的重新練習。';
      if (value==='yes') {
        c.decisions[key]={value,id:previous?.value==='yes'&&active?.decision.id===previous.id?previous.id:uid(),pattern:Number(fd.get('pattern'))};
      } else if (value==='no') c.decisions[key]={value};
      else delete c.decisions[key];
      closeModal();
      commit('重新練習設定已儲存');
    });
  form.elements.decision.addEventListener('change',()=>{form.querySelector('#decision-config').hidden=form.elements.decision.value!=='yes';});
}
function absenceDialog(absenceDate=today) {
  const student=getStudent();
  const all=Object.entries(student.courses).filter(([,c])=>isCourseActive(c))
    .map(([id,c])=>({id,c,range:nextRange(c),existing:c.absences[absenceDate],pending:coursePlan(c,getHolidays(),absenceDate)?.absence}))
    .filter(row=>row.existing||(row.range&&!row.pending&&regularClass(row.c,absenceDate,getHolidays())));
  const form=modal('請假與教材處理',
    '<p class="muted">'+esc(student.name)+'。可逐科設定或更改教材處理方式。</p>'+
    field('請假日期',input('absenceDate','date',absenceDate,'required'))+
    (all.length?'':'<p class="muted">這一天沒有可登記請假的課程。</p>')+
    all.map(({id,range,existing})=>{
      const actual=existing??range;
      return fieldset(subjects[id]+' '+actual.level+'｜'+rangeLabel(actual.from,actual.to),
        field('處理方式',select(id,option('','選擇處理方式',existing?.method??'')+
          Object.entries(absenceLabels).map(([key,label])=>option(key,label,existing?.method)).join('')))+
        '<div id="makeup-'+id+'" class="fields" '+(existing?.method==='makeup'?'':'hidden')+'>'+
        field('補課日期',input(id+'-date','date',existing?.makeup,'min="'+absenceDate+'"'))+'</div>'+
        (existing?.resolved?'<p class="muted">教材已有完成紀錄，修改處理方式後保留原作答紀錄。</p>':''));
    }).join(''),
    all.length?fd=>{
      const edits=all.filter(({id,existing})=>fd.get(id)&&(!existing||fd.get(id)!==existing.method||
        fd.get(id)==='makeup'&&fd.get(id+'-date')!==(existing.makeup||'')));
      if(!edits.length){closeModal();return;}
      for(const {id,c} of edits) {
        const date=fd.get(id+'-date');
        if(fd.get(id)==='makeup'&&date&&(date<absenceDate||classHoliday(c,date,getHolidays())))return '請選擇請假日之後可上課的補課日期。';
      }
      for(const {id,c,range,existing} of edits) {
        const actual=existing??range;
        setAbsenceHandling(c,absenceDate,{level:actual.level,from:actual.from,to:actual.to,pattern:actual.pattern,progress:actual.progress,repeat:actual.repeat},
          fd.get(id),fd.get(id+'-date')||'',getHolidays());
      }
      closeModal();commit('請假處理方式已更新');
    }:null);
  form.elements.absenceDate.addEventListener('change',()=>absenceDialog(form.elements.absenceDate.value));
  for(const {id} of all)form.elements[id].addEventListener('change',()=>{
    form.querySelector('#makeup-'+id).hidden=form.elements[id].value!=='makeup';
  });
}
function reschedule(absenceDate) {
  const c=course();
  const absence=c.absences[absenceDate];
  if (!absence||absence.resolved) return;
  modal('設定補課日期',
    '<p>'+esc(absence.level)+'｜'+rangeLabel(absence.from,absence.to)+'</p><div class="fields">'+
    field('補課日期',input('date','date',absence.makeup,'required'))+'</div>',
    fd=>{
      const date=fd.get('date');
      if (date<absenceDate) return '補課日期須在請假日當天或之後。';
      if (classHoliday(c,date,getHolidays())) return '補課日期是休假日，請另選日期。';
      setAbsenceHandling(c,absenceDate,absence,'makeup',date,getHolidays());
      closeModal();
      commit('補課日期已儲存');
    });
}
const blankSheet=page=>({page,value:'',correction:'',done:false});
function portionOptions(pattern,from,to) {
  const current=from+':'+to;
  let first=unitStart(from);
  return option('','自訂範圍','')+patterns[pattern].map(count=>{
    const last=first+count-1;
    const html=option(first+':'+last,rangeLabel(first,last),current);
    first=last+1;
    return html;
  }).join('');
}
function sheetInput(sheet) {
  return '<div class="sheet" data-page="'+sheet.page+'"><strong>第 '+sheet.page+' 張</strong>'+
    '<div class="score-box"><input type="number" min="80" max="100" step="1" name="score-'+sheet.page+'" aria-label="第 '+sheet.page+' 張分數" value="'+esc(sheet.value==='low'?'':sheet.value)+'" '+(sheet.value==='low'?'disabled':'')+'>'+
    button('low','↓','','chip '+(sheet.value==='low'?'active':''),'aria-label="第 '+sheet.page+' 張低於 80 分" aria-pressed="'+(sheet.value==='low')+'"')+
    '<span data-mark>'+esc(sheet.value==='low'?'':scoreMark(sheet.value))+'</span></div>'+
    select('correction-'+sheet.page,correctionsOptions(sheet.correction),'aria-label="第 '+sheet.page+' 張第一次訂正"')+
    '<label class="done" '+(sheet.correction==='triangle'?'':'hidden')+'><input type="checkbox" name="done-'+sheet.page+'" '+(sheet.done?'checked':'')+'>已訂正</label></div>';
}
function editRecord(initial={},existing=false) {
  const c=course();
  const planned=coursePlan(c,getHolidays(),today);
  const isRegular=!existing && !initial.type;
  const planAsDraft=isRegular ? planned : null;
  if (isRegular && planned?.absence?.method==='home') {
    const row=c.records.find(record=>record.absence===planned.absence.date&&record.type==='home');
    if (row) return editRecord(row,true);
  }
  if (isRegular && planned?.absence?.method==='makeup' && !planned.date) {
    return reschedule(planned.absence.date);
  }
  if(isRegular&&planned?.record) return editRecord(planned.record,true);
  const type=initial.type??'class';
  const chosenLevel=initial.level??planAsDraft?.level??c.level;
  const fallback=type==='home'?(recommend(c).find(idea=>idea.level===chosenLevel)?.from??unitStart(Math.max(1,progress(c)))):unitStart(Math.min(200,progress(c)+1));
  const from=initial.from??planAsDraft?.from??fallback;
  const to=initial.to??planAsDraft?.to??(unitStart(from)+9);
  const chosenDate=initial.date??planAsDraft?.date??today;
  const lockRange=Boolean(initial.absence) || Boolean(planAsDraft?.absence?.method==='makeup');
  const configs=initial.config??0;
  const cached=new Map((initial.sheets??[]).map(sheet=>[sheet.page,{...sheet}]));
  let attemptEdited=existing;
  const form=modal(existing?'查看／編輯紀錄':type==='home'?'新增回家作業':'新增上課紀錄',
    '<div class="fields">'+field('類型',select('type',option('class','上課',type)+option('home','回家作業',type),lockRange?'disabled':''))+
    field('作答日期（可稍後安排）',input('date','date',chosenDate))+'</div>'+
    field('練習次數',input('attempt','number',initial.attempt??suggestedAttempt(c,chosenLevel,from,to,planAsDraft?.repeat),'required min="1" max="999"'))+'<div class="fields three">'+field('教材階級',select('level',levelOptions(chosenLevel),lockRange?'disabled':''))+
    field('從第幾張',input('from','number',from,'required min="1" max="200" '+(lockRange?'readonly':'')))+
    field('到第幾張',input('to','number',to,'required min="1" max="200" '+(lockRange?'readonly':'')))+'</div>'+
    '<div id="home-config" '+(type==='home'&&!lockRange?'':'hidden')+'><div class="fields">'+field('作業配置',select('config',patternOptions(configs)))+
    field('本次發出哪一段',select('portion',portionOptions(configs,from,to)))+'</div>'+
    '<p class="muted">一份作業記本次發出的張數與一組作答時間。也可以自訂起訖張號。</p></div>'+
    field('預訂耗時（分鐘）',input('scheduleMinutes','number',initial.scheduleMinutes,'min="1" step="1" inputmode="numeric"'))+
    '<div class="fields">'+field('開始時間（幾點幾分）',input('start','time',initial.start))+
    field('結束時間（幾點幾分）',input('end','time',initial.end))+'</div><p class="duration" id="duration"></p>'+
    fieldset('逐張成績與第一次訂正','<p class="muted">分數達 80 分時輸入數字。低於 80 分時，直接點 ↓。</p><div id="sheets" class="grade-grid"></div>'),
    fd=>{
      stashSheets();
      const a=Number(fd.get('from')), b=Number(fd.get('to'));
      if (!validRange(a,b)) return '請輸入同一個 10 張單位內的起訖張號，例如第 31–35 張。';
      const scheduleMinutes=fd.get('scheduleMinutes')===''?null:Number(fd.get('scheduleMinutes'));
      if(scheduleMinutes!==null&&(!Number.isInteger(scheduleMinutes)||scheduleMinutes<=0))return '預訂耗時請輸入大於 0 的整數分鐘數。';
      const start=fd.get('start'), end=fd.get('end');
      if (Boolean(start)!==Boolean(end)) return '開始和結束時間都要填寫，或都先留空。';
      if (minutes(start,end)<0) return '結束時間需在開始時間之後。同一筆作答時間以同一天計算。';
      const rowType=fd.get('type')??type;
      const date=fd.get('date');
      const level=fd.get('level')??chosenLevel;
      const sheets=pages(a,b).map(page=>cached.get(page)??blankSheet(page));
      const completed=Boolean(date&&start&&end&&sheets.every(sheet=>sheet.value!==''));
      const canMatch=planned&&planned.level===level&&planned.from===a;
      if(!existing&&rowType==='class'&&canMatch&&planned.record) return '這段進度已有待完成紀錄，請編輯原有紀錄。';
      const belongsToMakeup=planAsDraft?.absence?.method==='makeup';
      if (rowType==='class'&&date&&classHoliday(c,date,getHolidays())) return '這天是休假日，請選擇實際上課的日期。';
      if (rowType==='class'&&c.absences[date]&&!belongsToMakeup&&initial.absence!==date) return '這天已登記請假，請選擇新的上課日期或改為回家作業。';
      if (belongsToMakeup&&date!==planned.date) return '請先調整補課日期，再登錄該次上課紀錄。';
      const absenceDate=initial.absence??(belongsToMakeup?planned.absence.date:undefined);
      const changesPlan=canMatch&&rowType==='class'&&(!planned.absence||belongsToMakeup);
      const matchesExisting=existing&&(initial.progress||initial.repeat)&&initial.type===rowType&&initial.level===level&&a===initial.from&&b===initial.to;
      const entry={
        id:initial.id??uid(),type:rowType,level,from:a,to:b,date,start,end,sheets,completed,attempt:Number(fd.get('attempt')),goal:initial.goal,
        config:Number(fd.get('config')),updated:Date.now(),scheduleMinutes,manualSchedule:initial.manualSchedule,
        progress:Boolean(matchesExisting&&initial.progress||changesPlan&&planned.progress),
        repeat:matchesExisting?initial.repeat:changesPlan?planned.repeat:undefined,
        absence:absenceDate
      };
      if (absenceDate&&c.absences[absenceDate]) c.absences[absenceDate].resolved=completed;
      if (existing) c.records=c.records.map(row=>row.id===entry.id?entry:row);
      else c.records.push(entry);
      if (selectedLevel && selectedLevel!=='*'&&selectedLevel!==level) selectedLevel=level;
      if (level!==c.level&&!selectedLevel) selectedLevel=level;
      if (['class','home'].includes(historyFilter)&&historyFilter!==rowType) historyFilter='all';
      closeModal();
      commit(completed?'紀錄已儲存':'已儲存，待補齊作答時間與成績');
    },
    {remove:existing?'刪除紀錄':null});
  form.querySelector('[data-action=remove]')?.addEventListener('click',()=>{
    if (!confirm('確定刪除這筆紀錄？相關進度會重新計算。')) return;
    if (initial.absence&&c.absences[initial.absence]) {
      const entry=c.absences[initial.absence];
      entry.resolved=false;
      if (entry.method==='home') entry.method='delay';
    }
    c.records=c.records.filter(row=>row.id!==initial.id);
    closeModal();
    commit('紀錄已刪除');
  });
  function validRange(a,b) { return Number.isInteger(a)&&Number.isInteger(b)&&a>=1&&b<=200&&a<=b&&unitStart(a)===unitStart(b); }
  function stashSheets() {
    for (const el of form.querySelectorAll('.sheet')) {
      const page=Number(el.dataset.page);
      const score=form.elements['score-'+page];
      const correction=form.elements['correction-'+page].value;
      cached.set(page,{page,value:score.disabled?'low':score.value,correction,done:correction==='triangle'&&form.elements['done-'+page].checked});
    }
  }
  function updateSheets() {
    stashSheets();
    const a=Number(form.elements.from.value), b=Number(form.elements.to.value);
    form.querySelector('#sheets').innerHTML=validRange(a,b)?pages(a,b).map(page=>sheetInput(cached.get(page)??blankSheet(page))).join('')
      : '<p class="muted">請輸入同一個 10 張單位內的張號。</p>';
  }
  function updateTime() {
    const elapsed=minutes(form.elements.start.value,form.elements.end.value);
    form.querySelector('#duration').textContent=elapsed===null?'作答耗時　填入開始與結束時間後自動計算':elapsed<0?'作答耗時　請確認結束時間在開始之後':'作答耗時　'+durationText(elapsed);
  }
  form.addEventListener('input',event=>{
    const {name}=event.target;
    if (name==='start'||name==='end') updateTime();
    if (name?.startsWith('score-')) {
      event.target.closest('.sheet').querySelector('[data-mark]').textContent=event.target.validity.valid?scoreMark(event.target.value):'';
    }
  });
  form.addEventListener('change',event=>{
    const {name,value}=event.target;
    if(name==='attempt')attemptEdited=true;
    if (name==='from'||name==='to'||name==='level') {
      if(!attemptEdited) form.elements.attempt.value=suggestedAttempt(c,form.elements.level.value,Number(form.elements.from.value),Number(form.elements.to.value));
      updateSheets();
      form.elements.portion.innerHTML=portionOptions(Number(form.elements.config.value),Number(form.elements.from.value)||1,Number(form.elements.to.value));
    }
    if (name==='type') form.querySelector('#home-config').hidden=value!=='home';
    if (name==='config') {
      const a=unitStart(Number(form.elements.from.value)||1);
      const last=a+patterns[Number(value)][0]-1;
      form.elements.portion.innerHTML=portionOptions(Number(value),a,last);
      form.elements.from.value=a;
      form.elements.to.value=last;
      updateSheets();
    }
    if (name==='portion'&&value) {
      [form.elements.from.value,form.elements.to.value]=value.split(':');
      updateSheets();
    }
    if (name?.startsWith('correction-')) {
      const el=event.target.closest('.sheet');
      el.querySelector('.done').hidden=value!=='triangle';
      if (value!=='triangle') el.querySelector('.done input').checked=false;
    }
  });
  form.addEventListener('click',event=>{
    const btn=event.target.closest('[data-action=low]');
    if (!btn) return;
    const box=btn.closest('.score-box');
    const score=box.querySelector('input');
    score.disabled=!score.disabled;
    btn.classList.toggle('active',score.disabled);
    btn.setAttribute('aria-pressed',String(score.disabled));
    box.querySelector('[data-mark]').textContent=score.disabled?'':scoreMark(score.value);
    if (!score.disabled) score.focus();
  });
  updateSheets();
  updateTime();
}
function recommendationDialog() {
  const candidates=recommend(course()).slice(0,8);
  modal('回家作業推薦',
    '<p class="muted">依每張最近一次的成績與訂正紀錄排序。老師可以挑選其中一個單位，再調整實際發出的張數。</p>'+
    candidates.map(item=>{
      const detail=[item.low?item.low+' 張為 ↓':'',item.pending?item.pending+' 張仍待訂正':'',item.weaker?item.weaker+' 張為 －':''].filter(Boolean).join('、');
      return '<div class="holiday-row"><div><strong>'+esc(item.level)+'｜'+rangeLabel(item.from,item.to)+'</strong><p class="muted">'+esc(detail)+'</p></div>'+
        button('use-recommendation','選用','','secondary','data-level="'+item.level+'" data-from="'+item.from+'"')+'</div>';
    }).join(''),null);
}
root.addEventListener('input',event=>{
  if (event.target.id==='search') {
    search=event.target.value;
    root.querySelector('.student-list').innerHTML=studentList();
  }
});
root.addEventListener('change',event=>{
  if(event.target.id==='history-order'&&recordOrders.some(([value])=>value===event.target.value)){recordOrder=event.target.value;data.recordOrder=recordOrder;persist();render();}
  if(event.target.id==='student-day'){studentDay=event.target.value;render();}
  if(event.target.id==='history-month'){selectedMonth=event.target.value;render();}
  if (event.target.id==='history-level') {
    selectedLevel=event.target.value;
    render();
  }
});
root.addEventListener('toggle',event=>{
  const key=event.target.dataset?.collapse;
  if (!key || !event.target.isConnected) return;
  if (event.target.open) closedUnits.delete(key);
  else closedUnits.add(key);
},true);
function handleClick(event) {
  const btn=event.target.closest('button[data-action]');
  if (!btn) return;
  const {action,id,key,date,level,from}=btn.dataset;
  switch(action) {
    case 'student':
      data.selected=id; subjectId='math'; selectedLevel=''; historyFilter='all'; persist(); render(); break;
    case 'subject':
      subjectId=id; selectedLevel=''; historyFilter='all'; render(); break;
    case 'filter':
      historyFilter=id; render(); break;
    case 'share-site': shareDialog(); break;
    case 'new-student': editStudent(); break;
    case 'edit-student': editStudent(getStudent()); break;
    case 'holidays': holidayDialog(); break;
    case 'monthly-report': monthlyReportDialog(); break;
    case 'restore-holiday':
      confirmHoliday(date); break;
    case 'absence': absenceDialog(); break;
    case 'reschedule': reschedule(id); break;
    case 'configuration': configure(); break;
    case 'decision': unitDecision(key); break;
    case 'new-record': recordChooser(); break;
    case 'goal': goalDialog(); break;
    case 'analysis': analysisDialog(); break;
    case 'forecast-progress': forecastDialog(); break;
    case 'month-prev': changeCalendar(-1); break;
    case 'month-next': changeCalendar(1); break;
    case 'calendar-day': calendarDay(date); break;
    case 'record-type':
      if(id==='diagnosis')diagnosisRecord(null,recordContext.level);
      else editRecord(Object.keys(recordContext).length?{...recordContext,type:id}:id==='class'?{}:{type:'home'});
      break;
    case 'unit-schedule':
      event.preventDefault();event.stopPropagation();
      scheduleDialog(key);
      break;
    case 'schedule-slot':
      scheduleDialog(key,Number(btn.dataset.from),Number(btn.dataset.to));
      break;
    case 'schedule-existing': {
      const group=getGroups(course()).find(group=>group.rows.some(row=>row.id===id));
      const row=course().records.find(row=>row.id===id);
      if(group&&row)row.type==='diagnosis'?diagnosisSchedule(row):scheduleDialog(group.key,row.from,row.to);
      break;
    }
    case 'edit-absence': absenceDialog(date);break;
    case 'schedule-diagnosis': {
      const row=course().records.find(row=>row.id===id);
      if(row)diagnosisSchedule(row);
      break;
    }
    case 'new-home': editRecord({type:'home'}); break;
    case 'view-record': {
      const row=course().records.find(item=>item.id===id);
      if(row)viewRecord(row);
      break;
    }
    case 'edit-record': {
      const row=course().records.find(item=>item.id===id);
      if (row) row.type==='diagnosis'?diagnosisRecord(row):editRecord(row,true);
      break;
    }
    case 'recommend': recommendationDialog(); break;
    case 'use-recommendation': editRecord({type:'home',level,from:Number(from),to:Number(from)+9}); break;
    case 'close': closeModal(); break;
  }
}
root.addEventListener('click',handleClick);
dialog.addEventListener('click',handleClick);
render();

function recordChooser(context={}) {
  recordContext=context;
  modal('新增紀錄',
    '<p class="muted">'+esc(getStudent().name)+' · '+subjects[subjectId]+'</p><div class="record-choices">'+
    [['class','上課','記錄本次教材、成績與訂正'],['home','回家作業','選擇帶回教材與配置'],['diagnosis','學診','檢測整個階段是否學會']].map(([id,name,note])=>
      '<button type="button" class="choice" data-action="record-type" data-id="'+id+'"><strong>'+name+'</strong><span>'+note+'</span></button>').join('')+'</div>',null);
}
function diagnosisRecord(row=null,initialLevel=null) {
  const c=course();
  const form=modal(row?'查看／編輯學診':'新增學診',
    field('檢測階級',select('level',levelOptions(row?.level??initialLevel??c.level)))+
    field('作答日期（可稍後安排）',input('date','date',row?.date??today))+
    field('預訂耗時（分鐘）',input('scheduleMinutes','number',row?.scheduleMinutes,'min="1" step="1" inputmode="numeric"'))+
    '<div class="fields">'+field('開始時間',input('start','time',row?.start))+
    field('結束時間',input('end','time',row?.end))+'</div><p class="duration" id="diagnosis-duration"></p>'+
    '<div class="fields">'+field('成績表示方式',select('metric',option('score','分數',row?.metric??'score')+option('count','題數',row?.metric)))+
    field('分數',input('grade','text',row?.grade,'maxlength="60" placeholder="例如：85"'))+'</div>'+
    '<div class="fields" id="diagnosis-count">'+field('答對題數',input('correct','number',row?.correct??legacyCounts(row)[0],'min="0" step="1"'))+
    field('總題數',input('total','number',row?.total??legacyCounts(row)[1],'min="1" step="1"'))+'</div><p class="duration" id="diagnosis-rate"></p>'+
    field('教師判斷',select('result',option('','待判斷',row?.result)+option('mastered','已學會',row?.result)+option('review','需要加強',row?.result)))+
    field('備註',input('note','text',row?.note,'maxlength="500" placeholder="可記錄需要加強的內容"')),
    fd=>{
      const scheduleMinutes=fd.get('scheduleMinutes')===''?null:Number(fd.get('scheduleMinutes'));
      if(scheduleMinutes!==null&&(!Number.isInteger(scheduleMinutes)||scheduleMinutes<=0))return '預訂耗時請輸入大於 0 的整數分鐘數。';
      const start=fd.get('start'),end=fd.get('end'),date=fd.get('date');
      if(Boolean(start)!==Boolean(end)) return '請一起填寫開始與結束時間，或都先留空。';
      if(minutes(start,end)<0) return '結束時間需在開始時間之後。';
      const metric=fd.get('metric'),correct=fd.get('correct'),total=fd.get('total');
      if(metric==='count'&&Boolean(correct!=='')!==Boolean(total!==''))return '請一起填入答對題數與總題數。';
      if(metric==='count'&&correct!==''&&(!Number.isInteger(Number(correct))||!Number.isInteger(Number(total))||Number(total)<=0||Number(correct)<0||Number(correct)>Number(total)))return '答對題數需介於 0 與總題數之間，並以整數填寫。';
      const grade=metric==='count'?(correct!==''?correct+'／'+total:''):fd.get('grade').trim();
      const entry={id:row?.id??uid(),type:'diagnosis',level:fd.get('level'),date,start,end,metric,grade,
        ...(metric==='count'?{correct:correct===''?'':Number(correct),total:total===''?'':Number(total)}:{}),result:fd.get('result'),note:fd.get('note'),sheets:[],
        completed:Boolean(date&&start&&end&&grade),updated:Date.now(),scheduleMinutes,manualSchedule:row?.manualSchedule};
      if(row)c.records=c.records.map(r=>r.id===row.id?entry:r);
      else c.records.push(entry);
      selectedLevel=entry.level;
      historyFilter='all';
      closeModal();commit('學診已儲存');
    });
  const update=()=>{
    const elapsed=minutes(form.elements.start.value,form.elements.end.value);
    form.querySelector('#diagnosis-duration').textContent='作答耗時　'+durationText(elapsed);
    const count=form.elements.metric.value==='count';
    form.elements.grade.closest('label').hidden=count;
    form.querySelector('#diagnosis-count').hidden=!count;
    form.querySelector('#diagnosis-rate').hidden=!count;
    form.elements.correct.disabled=!count;
    form.elements.total.disabled=!count;
    form.querySelector('#diagnosis-rate').textContent=diagnosisGrade({metric:'count',correct:form.elements.correct.value,total:form.elements.total.value,grade:''});
  };
  form.addEventListener('input',update);
  form.addEventListener('change',update);
  update();
}
function confirmHoliday(date) {
  modal('確認照常上課',
    '<p><strong>'+esc(longDate(date))+'</strong></p><p>這一天原本是 '+esc(holidayName(date,getHolidays()))+'。確定要改為照常上課嗎？</p><p class="muted">確認後，系統會依學生原有的星期設定安排上課。</p>',
    ()=>{
      data.holidays[date]=null;
      commit('已設為照常上課');
      holidayDialog();
    },{save:'確定照常上課'});
}
function changeCalendar(offset) {
  const date=new Date(calendarMonth+'-01T12:00:00Z');
  date.setUTCMonth(date.getUTCMonth()+offset);
  calendarMonth=date.toISOString().slice(0,7);
  render();
}
function dayInfo(c,date) {
  const holiday=classHoliday(c,date,getHolidays());
  const makeup=Object.values(c.absences).find(a=>a.method==='makeup'&&a.makeup===date);
  const rows=c.records.filter(r=>r.date===date);
  const classDay=Boolean(!holiday&&(scheduledClass(c,date,getHolidays())||makeup))||rows.some(r=>r.type==='class');
  const home=rows.some(r=>r.type==='home')||Boolean(!holiday&&!c.absences[date]&&c.homeDays.includes(weekday(date)));
  const red=[0,6].includes(weekday(date))||Boolean(officialHolidays[date])||Boolean(holiday);
  return {holiday,red,makeup,rows,classDay,home,leave:c.absences[date]};
}
function renderCalendar(c) {
  const dates=monthDays(calendarMonth);
  const offset=weekday(dates[0]);
  const [year,month]=calendarMonth.split('-');
  return '<section class="panel panel-pad calendar"><div class="calendar-heading">'+button('month-prev','上個月','','ghost compact')+
    '<h2>'+year+' 年 '+Number(month)+' 月</h2>'+button('month-next','下個月','','ghost compact')+'</div>'+
    '<div class="calendar-grid">'+weekdays.map((day,index)=>'<span class="calendar-week '+([0,6].includes(index)?'weekend':'')+'">'+day+'</span>').join('')+
    '<span class="calendar-blank" style="grid-column:span '+(offset||1)+'" '+(offset?'':'hidden')+'></span>'+
    dates.map(date=>{
      const state=dayInfo(c,date);
      const title=longDate(date)+(state.holiday?' · '+state.holiday:'')+(state.classDay?' · 上課':'')+(state.home?' · 有作業':'')+(state.leave?' · 請假':'');
      return '<button type="button" class="calendar-date '+(date===today?'today ':'')+(state.classDay?'has-class ':'')+(state.home?'has-home ':'')+
        (state.red?'holiday ':'')+(state.leave?'leave':'')+'" data-action="calendar-day" data-date="'+date+'" aria-label="'+esc(title)+'"><span>'+Number(date.slice(-2))+'</span></button>';
    }).join('')+'</div><p class="calendar-legend"><span>◯ 上課</span><span class="home-legend">有作業</span><span>紅字為六日及國定假日</span></p></section>';
}
function calendarDay(date) {
  const c=course();
  const state=dayInfo(c,date);
  const typeName={class:'上課',home:'回家作業',diagnosis:'學診'};
  modal(longDate(date),
    '<p>'+esc(subjects[subjectId]+' · '+getStudent().name)+'</p>'+
    (state.holiday?'<p class="notice">'+esc(state.holiday)+' · 停課，教材順延。</p>':'')+
    (state.leave?'<p>請假處理　'+esc(absenceLabels[state.leave.method])+'</p>'+button('edit-absence','更改請假處理','','secondary','data-date="'+date+'"'):'')+
    (state.makeup?'<p>已安排補課。</p>':'')+
    (state.classDay&&!state.rows.some(r=>r.type==='class')?'<p>已安排上課。</p>':'')+
    (state.home&&!state.rows.some(r=>r.type==='home')?'<p>依設定，這一天需帶作業回家。教材待老師選擇。</p>':'')+
    state.rows.map(row=>'<div class="holiday-row"><span>'+esc(typeName[row.type]+' · '+row.level+' · '+(row.type==='diagnosis'?'階段學習檢測':rangeLabel(row.from,row.to)))+'</span>'+
      button('edit-record','查看／編輯','','secondary compact','data-id="'+esc(row.id)+'"')+'</div>').join('')+
    (!state.classDay&&!state.home&&!state.holiday&&!state.leave&&!state.rows.length?'<p class="muted">當天沒有排定的課程或作業。</p>':''),null);
}
function goalDialog(withAnalysis=false) {
  const c=course(),restored=restoreGoalPlan(c,getHolidays()),saved=restored?.goal??c.goal?.goal;
  const idea=recommend(c)[0];
  let preview=restored;
  const currentLevel=saved?.currentLevel??c.level,currentPage=saved?.currentPage??progress(c);
  const homeFrom=saved?.homeFrom??idea?.from??unitStart(Math.max(1,currentPage));
  const form=modal(withAnalysis?'表現分析與目標安排':'目標設定',
    '<p class="muted">'+esc(getStudent().name)+' · '+subjects[subjectId]+'</p>'+
    (withAnalysis?analysisControls(c)+'<div class="analysis-chart-actions">'+button('generate-analysis-charts','分析圖表','sliders','primary')+'<span id="chart-status" role="status" aria-live="polite">選擇期間與階級後，點選產生圖表。</span></div><div id="performance-report">'+renderPerformance(c,{days:30,level:c.level})+'</div><div id="learning-agent"></div><h3 class="report-heading">目標與安排</h3>':'')+
    '<div data-plan-options>'+fieldset('目前進度','<div class="fields">'+field('目前階級',select('currentLevel',levelOptions(currentLevel)))+field('已完成到第幾張',input('currentPage','number',currentPage,'required min="0" max="200" step="1"'))+'</div><p class="muted">填 0 表示從第 1 張開始。採用進度表時會同步更新這個起點，既有作答紀錄會保留。</p>')+
    '<div class="fields">'+field('開始日期',input('start','date',saved?.start??today,'required'))+field('目標日期',input('deadline','date',saved?.deadline??addDays(today,30),'required'))+'</div>'+
    '<div class="fields">'+field('目標階級',select('targetLevel',levelOptions(saved?.targetLevel??c.level)))+field('目標做到第幾張',input('targetPage','number',saved?.targetPage??Math.min(200,Math.ceil((progress(c)+20)/10)*10),'required min="1" max="200" step="1"'))+'</div>'+
    fieldset('上課教材','<label class="plan-check"><input type="checkbox" name="includeClass" '+(saved?.includeClass===false?'':'checked')+'>安排上課教材</label><div data-class-options><span class="muted">上課星期</span>'+checkboxDays('classDays',saved?.classDays??c.days)+field('每個 10 張單位的上課配置',select('schedulePattern',option('auto','依近期作答量與目標安排',saved?.pattern??'auto')+patterns.map((p,i)=>option(i,p.join('／')+' 張',saved?.pattern??'auto')).join('')))+field('是否先安排複習？',select('review',option('no','否，安排新進度',saved?.review?'yes':'no')+option('yes','是，先安排建議複習單位',saved?.review?'yes':'no')))+'</div>')+
    fieldset('回家作業','<label class="plan-check"><input type="checkbox" name="includeHome" '+((saved?.includeHome??Boolean(c.homeDays.length))?'checked':'')+'>安排回家作業</label><div data-home-options><span class="muted">回家作業星期</span>'+checkboxDays('homeDays',saved?.homeDays??c.homeDays)+field('作業內容',select('homeMode',option('review','複習指定教材',saved?.homeMode??'review')+option('new','接續新進度，納入目標',saved?.homeMode??'review')))+field('每個 10 張單位的作業配置',select('homePattern',patternOptions(saved?.homePattern??0)))+'<div data-home-review><div class="fields three">'+field('作業複習階級',select('homeLevel',levelOptions(saved?.homeLevel??idea?.level??c.level)))+field('作業從第幾張',input('homeFrom','number',homeFrom,'required min="1" max="200" step="1"'))+field('作業到第幾張',input('homeTo','number',saved?.homeTo??homeFrom+9,'required min="1" max="200" step="1"'))+'</div><p class="muted">依配置拆成每次作業，完成此範圍後再循環複習；每份作業各記一組作答時間。</p></div></div>')+
    '<p class="muted">日期會避開休假日與請假。採用時會更新原目標尚未作答的安排，保留已有作答資料及其他既有紀錄。</p></div>'+
    button('preview-goal','預覽完整進度表','calendar','secondary')+'<div id="goal-preview"></div>',
    ()=>{
      if(!preview)return '請先預覽完整進度表。';
      const error=applyGoalPlan(c,getHolidays(),preview);
      if(error)return error;
      historyFilter='all';selectedLevel='*';closeModal();commit('上課與回家作業目標進度表已採用');
    },{save:'採用進度表',wide:true});
  const previewBox=form.querySelector('#goal-preview');
  function options(){
    const fd=new FormData(form);
    return {subject:subjectId,currentLevel:fd.get('currentLevel'),currentPage:Number(fd.get('currentPage')),start:fd.get('start'),deadline:fd.get('deadline'),targetLevel:fd.get('targetLevel'),targetPage:Number(fd.get('targetPage')),
      includeClass:fd.has('includeClass'),includeHome:fd.has('includeHome'),classDays:fd.getAll('classDays').map(Number),homeDays:fd.getAll('homeDays').map(Number),review:fd.get('review')==='yes',
      pattern:fd.get('schedulePattern')==='auto'||!fd.get('schedulePattern')?null:Number(fd.get('schedulePattern')),homeMode:fd.get('homeMode')||'review',homePattern:Number(fd.get('homePattern')||0),homeLevel:fd.get('homeLevel')||c.level,homeFrom:Number(fd.get('homeFrom')),homeTo:Number(fd.get('homeTo'))};
  }
  function toggleOptions(){
    const show=(selector,enabled)=>{const box=form.querySelector(selector);box.hidden=!enabled;for(const el of box.querySelectorAll('input,select'))el.disabled=!enabled;};
    show('[data-class-options]',form.elements.includeClass.checked);
    show('[data-home-options]',form.elements.includeHome.checked);
    show('[data-home-review]',form.elements.includeHome.checked&&form.elements.homeMode.value==='review');
  }
  function updateSummary(){
    if(!preview)return;
    const status=validateGoalPlan(c,getHolidays(),preview);Object.assign(preview,status);
    const rows=preview.rows.filter(r=>!r.idle),scheduled=rows.filter(r=>!r.locked);
    previewBox.querySelector('#goal-summary').textContent='完整列出 '+preview.goal.start+' 至 '+preview.goal.deadline+'，共 '+preview.rows.length+' 筆。可編輯安排 '+scheduled.length+' 筆，上課 '+scheduled.filter(r=>r.type==='class').length+' 筆，回家作業 '+scheduled.filter(r=>r.type==='home').length+' 筆。';
    const result=previewBox.querySelector('#goal-result');result.className=status.fits?'duration':'notice';result.textContent=status.fits?'已完整安排到目標，可繼續人工調整後採用。':status.warning||'請調整進度表。';
    previewBox.querySelector('#goal-result').setAttribute('role','status');
  }
  function draw(){
    if(!preview)return;
    const controls=(row,name,html)=>html.replace(/<(input|select)\b/,'<$1 data-plan-field="'+name+'" '+(row.locked?'disabled ':''));
    previewBox.innerHTML='<div class="goal-preview-heading"><h3>完整進度表</h3><div>'+button('goal-add-row','新增一筆安排','plus','secondary compact')+button('goal-sort','依日期排序','calendar','ghost compact')+'</div></div><p id="goal-summary" class="muted"></p><p id="goal-result"></p><p class="muted">可直接修改日期、類型、階級、張號、用途及預訂耗時。尚未安排的日期可選階級後填入教材；不需要的安排可移除。已有作答或其他既有紀錄會標示保留。</p><div class="goal-editor-scroll" tabindex="0" aria-label="完整目標進度表，可上下左右捲動"><table class="goal-table goal-editor"><thead><tr><th>日期</th><th>類型</th><th>階級</th><th>從第幾張</th><th>到第幾張</th><th>用途</th><th>預訂耗時／分鐘</th><th>狀態</th><th>操作</th></tr></thead><tbody>'+
      preview.rows.map((row,i)=>'<tr data-plan-key="'+esc(row.key)+'" class="'+(row.locked?'goal-locked':'')+'"><td>'+controls(row,'date',input('plan-date-'+i,'date',row.date,'aria-label="第 '+(i+1)+' 筆日期"'))+'</td><td>'+controls(row,'type',select('plan-type-'+i,option('class','上課',row.type)+option('home','回家作業',row.type)+(row.type==='diagnosis'?option('diagnosis','學診',row.type):''),'aria-label="第 '+(i+1)+' 筆類型"'))+'</td><td>'+controls(row,'level',select('plan-level-'+i,option('','待安排',row.level??'')+levelOptions(row.level),'aria-label="第 '+(i+1)+' 筆階級"'))+'</td><td>'+controls(row,'from',input('plan-from-'+i,'number',row.from,'min="1" max="200" step="1" aria-label="第 '+(i+1)+' 筆開始張號"'))+'</td><td>'+controls(row,'to',input('plan-to-'+i,'number',row.to,'min="1" max="200" step="1" aria-label="第 '+(i+1)+' 筆結束張號"'))+'</td><td>'+controls(row,'intent',select('plan-intent-'+i,option('new','新進度',row.intent??'new')+option('review','複習',row.intent??'new'),'aria-label="第 '+(i+1)+' 筆用途"'))+'</td><td>'+controls(row,'scheduleMinutes',input('plan-minutes-'+i,'number',row.scheduleMinutes,'min="1" step="1" aria-label="第 '+(i+1)+' 筆預訂耗時"'))+'</td><td class="goal-row-state">'+esc(row.locked?(hasGoalActivity(row)?'已有作答，保留':'既有安排，保留'):row.idle?row.note||'待安排':'可調整')+'</td><td>'+(row.locked?'—':button('goal-remove-row','移除','','ghost compact','data-key="'+esc(row.key)+'" aria-label="移除第 '+(i+1)+' 筆安排"'))+'</td></tr>').join('')+'</tbody></table></div>';
    updateSummary();
  }
  form.querySelector('[data-action=preview-goal]').addEventListener('click',()=>{
    if(!form.reportValidity())return;
    const plan=buildGoalPlan(c,getHolidays(),options());
    if(plan.error){showError(plan.error);preview=null;previewBox.innerHTML='';return;}
    form.querySelector('#form-error').textContent='';preview=plan;draw();
  });
  previewBox.addEventListener('input',event=>{
    const el=event.target,name=el.dataset.planField;if(!name||!preview)return;
    const row=preview.rows.find(r=>r.key===el.closest('[data-plan-key]').dataset.planKey);if(!row||row.locked)return;
    row[name]=['from','to','scheduleMinutes'].includes(name)?(el.value===''?'':Number(el.value)):el.value;
    if(name==='level'){
      if(!el.value){row.idle=true;row.from='';row.to='';}
      else{row.idle=false;if(!row.from)row.from=1;if(!row.to)row.to=10;}
      const tr=el.closest('tr');tr.querySelector('[data-plan-field=from]').value=row.from;tr.querySelector('[data-plan-field=to]').value=row.to;
    }
    if(['from','to'].includes(name)&&row.level)row.idle=false;
    el.closest('tr').querySelector('.goal-row-state').textContent=row.idle?'待安排':'已人工調整';
    updateSummary();
  });
  previewBox.addEventListener('click',event=>{
    const btn=event.target.closest('[data-action]');if(!btn||!preview)return;
    if(btn.dataset.action==='goal-remove-row')preview.rows=preview.rows.filter(r=>r.key!==btn.dataset.key||r.locked);
    else if(btn.dataset.action==='goal-sort')preview.rows.sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999')||levels.indexOf(a.level)-levels.indexOf(b.level)||(a.from||0)-(b.from||0));
    else if(btn.dataset.action==='goal-add-row'){
      let level=preview.goal.currentLevel,from=preview.goal.currentPage+1;
      if(from>200){level=levelsForSubject(subjectId)[levelsForSubject(subjectId).indexOf(level)+1]||level;from=1;}
      preview.rows.push({key:uid(),date:preview.goal.start,type:preview.goal.includeClass?'class':'home',level,from,to:Math.min(unitStart(from)+9,200),intent:'new',scheduleMinutes:'',pattern:preview.pattern,practiceGroup:uid()});
    }else return;
    draw();
  });
  form.addEventListener('change',event=>{
    if(event.target.closest('[data-plan-options]')){toggleOptions();preview=null;previewBox.innerHTML='<p class="muted">設定已變更，請重新預覽完整進度表。重新預覽會依新條件重排。</p>';}
    if(withAnalysis&&['analysisLevel','analysisDays'].includes(event.target.name)){
      form.querySelector('#performance-report').innerHTML=renderPerformance(c,{level:form.elements.analysisLevel.value,days:form.elements.analysisDays.value});
      form.querySelector('#chart-status').textContent='分析範圍已變更，請點選「分析圖表」。';
    }
  });
  if(withAnalysis)form.querySelector('[data-action=generate-analysis-charts]').addEventListener('click',()=>{
    const options={level:form.elements.analysisLevel.value,days:form.elements.analysisDays.value,showCharts:true};
    form.querySelector('#performance-report').innerHTML=renderPerformance(c,options);
    form.querySelector('#chart-status').textContent='圖表已產生，可依目前範圍重新產生。';
  });
  if(withAnalysis)mountLearningAgent(form.querySelector('#learning-agent'),{course:c,today,holidays:getHolidays(),scope:()=>({days:form.elements.analysisDays.value,level:form.elements.analysisLevel.value}),save:mutate=>{
    const backup=structuredClone(c),error=mutate();if(error)return error;
    if(!persist()){for(const key of Object.keys(c))delete c[key];Object.assign(c,backup);return '無法儲存，這次操作已撤回。請先匯出備份或檢查瀏覽器儲存空間。';}
    render();return '';
  }});
  toggleOptions();
  if(preview)draw();else if(withAnalysis)form.querySelector('[data-action=preview-goal]').click();
}

function viewRecord(row) {
  const typeName={class:'上課',home:'回家作業',diagnosis:'學診'};
  for(const menu of root.querySelectorAll('.record-menu[open]'))menu.open=false;
  const title=row.level+' · '+typeName[row.type]+' · '+(row.type==='diagnosis'?'階段檢測':rangeLabel(row.from,row.to));
  const time=row.start&&row.end?row.start+'～'+row.end+'（'+durationText(minutes(row.start,row.end))+(row.scheduleMinutes?'／預訂耗時 '+durationText(row.scheduleMinutes):'')+'）':'待登錄';
  let body='<p>'+esc(row.date?longDate(row.date):'未安排日期')+'</p><p><strong>作答時間</strong>　'+esc(time)+'</p>';
  if(row.type==='diagnosis') {
    body+='<p><strong>成績表示方式</strong>　'+(row.metric==='count'?'題數':'分數')+'</p><p><strong>成績</strong>　'+esc(diagnosisGrade(row))+'</p>'+
      '<p><strong>教師判斷</strong>　'+(row.result==='mastered'?'已學會':row.result==='review'?'需要加強':'待判斷')+'</p>'+
      (row.note?'<p><strong>備註</strong>　'+esc(row.note)+'</p>':'');
  } else {
    body+='<table class="goal-table"><thead><tr><th>教材</th><th>成績</th><th>第一次訂正</th><th>目前狀態</th></tr></thead><tbody>'+
      row.sheets.map(sheet=>'<tr><td>第 '+sheet.page+' 張</td><td>'+esc(sheet.value==='low'?'↓':sheet.value===''?'待登錄':sheet.value+' '+scoreMark(sheet.value))+
        '</td><td>'+esc(sheet.correction==='circle'?'⭕️':sheet.correction==='triangle'?'🔺':'—')+'</td><td>'+
        (openCorrection(sheet)?'待訂正':sheet.value===''?'待作答':'已完成')+'</td></tr>').join('')+'</tbody></table>';
  }
  modal(title,body,null);
}

function forecastDialog(){
  const student=getStudent(),saved=student.forecastSettings||{},available=Object.keys(subjects).filter(id=>isCourseActive(student.courses[id]));
  let forecastSubject=available.includes(saved.subject)?saved.subject:subjectId;
  const referenceMonth=saved.referenceMonth||today.slice(0,7),startMonth=saved.startMonth||academicYear(referenceMonth)+'-08';
  const stage=saved.grade??parseStage(student.grade);
  const form=modal('進度預測表',
    '<p class="muted">'+esc(student.name)+' · '+esc(student.grade)+'。每位學生保留自己的圖表設定。</p><div>'+button('forecast-export','下載 Excel','','primary compact')+'</div><p class="muted">Excel 包含已勾選線段的可編輯圖表、逐月數據與學年基準。左側以教材階段與各階段張號顯示。可匯入 Google 試算表共同編輯，修改不會自動回寫網站。</p>'+
    '<div class="fields three">'+field('科目',select('forecastSubject',available.map(id=>option(id,subjects[id],forecastSubject)).join(''),'aria-label="預測表科目"'))+
    field('參照月份',input('forecastReference','month',referenceMonth,'required aria-label="參照月份"'))+
    field('參照月份的年齡／學年',select('forecastGrade',option('','請選擇',stage??'')+schoolStages.map((name,i)=>option(i,name,stage)).join(''),'aria-label="參照月份的年齡與學年"'))+'</div>'+
    '<div class="fields">'+field('圖表起始月份',input('forecastStart','month',startMonth,'required aria-label="圖表起始月份"'))+
    field('顯示期間',select('forecastMonths',[12,24,36,48].map(n=>option(n,n+' 個月',saved.months||36)).join(''),'aria-label="預測表顯示期間"'))+'</div>'+
    '<p class="muted">以圖片的 1 月底、7 月底為基準點，其他月份用線段連接。學年以 8 月銜接（實線位於 7、8 月之間）；參照月份與學年可由老師確認。超越一學年採下一年齡段的大格，兩、三學年採圖片側欄標準。</p>'+
    '<div class="forecast-layout"><aside class="forecast-options" aria-label="進度線選擇"><h3>顯示線段</h3>'+forecastSeries.map(line=>'<label class="forecast-line"><input type="checkbox" name="forecastLine" value="'+line.id+'" '+((student.courses[forecastSubject].forecastLines||forecastSeries.map(l=>l.id)).includes(line.id)?'checked':'')+'><span class="forecast-swatch" style="--forecast-color:'+line.color+'"></span>'+line.name+'</label>').join('')+'<p id="forecast-current" class="forecast-current"></p><p class="muted">可勾選多條線比較，圖表可上下左右捲動。</p></aside><section class="forecast-chart-area"><p id="forecast-status" class="forecast-status" role="status" aria-live="polite"></p><div id="forecast-chart" class="forecast-chart-scroll" tabindex="0" aria-label="進度預測格線圖，可上下左右捲動"></div></section></div>'+
    '<p class="muted">目前進度以紅點標示，有已完成的新進度紀錄時連成歷史進度線，線段只到目前日期為止；未完成排程與重複練習不當作已完成進度。圖片未提供的標準會留空。</p>'+
    '<details class="forecast-reference"><summary>查看各學年基準數值</summary><p class="muted">資料依老師提供的「超越學年進度一覽表刊載基準」（2405）轉錄。國語 AI／AII、BI／BII、CI／CII 各自 200 張。</p><div class="table-scroll" id="forecast-reference-table"></div></details>',null,{wide:true});
  form.querySelector('.modal-foot [data-action=close]').textContent='關閉';
  function draw(focus=false){
    const gradeValue=form.elements.forecastGrade.value,ref=form.elements.forecastReference.value,start=form.elements.forecastStart.value,months=Number(form.elements.forecastMonths.value);
    const holder=form.querySelector('#forecast-chart'),status=form.querySelector('#forecast-status'),oldTop=holder.scrollTop,oldLeft=holder.scrollLeft;
    if(gradeValue===''||!/^\d{4}-\d{2}$/.test(ref)||!/^\d{4}-\d{2}$/.test(start)){
      holder.innerHTML='';status.textContent='請先確認參照月份、年齡／學年及圖表起始月份，才能繪製基準線。';return;
    }
    const settings={grade:Number(gradeValue),referenceMonth:ref,startMonth:start,months,subject:forecastSubject};
    const selected=[...form.querySelectorAll('[name=forecastLine]:checked')].map(el=>el.value);
    const c=student.courses[forecastSubject],chart=renderForecastChart(c,forecastSubject,settings,today,selected);
    holder.innerHTML=chart.svg;
    form.querySelector('#forecast-current').textContent=subjects[forecastSubject]+'目前進度：'+c.level+' 第 '+progress(c)+' 張';
    status.textContent=subjects[forecastSubject]+'｜'+start+' 至 '+shiftMonth(start,months-1)+(chart.emptyLines.length?'。'+chart.emptyLines.join('、')+'在此期間沒有完整基準點，相關區段不延伸。':'');
    form.querySelector('#forecast-reference-table').innerHTML='<table class="goal-table"><thead><tr><th>年齡／學年</th><th>1月底大格</th><th>7月底大格</th><th>一學年1月</th><th>一學年7月</th><th>兩學年1月</th><th>兩學年7月</th><th>三學年1月</th><th>三學年7月</th></tr></thead><tbody>'+schoolStages.map((name,i)=>'<tr><th>'+name+'</th>'+['base','one','two','three'].map(line=>['jan','jul'].map(half=>'<td>'+esc(benchmark(forecastSubject,i,half,line)||'—')+'</td>').join('')).join('')+'</tr>').join('')+'</tbody></table>';
    student.forecastSettings=settings;c.forecastLines=selected;
    if(!persist())status.textContent+=' 圖表已顯示，但瀏覽器儲存失敗。';
    requestAnimationFrame(()=>{holder.scrollLeft=oldLeft;holder.scrollTop=focus?Math.max(0,chart.currentY-holder.clientHeight/2):oldTop;});
  }
  form.addEventListener('change',event=>{
    if(event.target.name==='forecastSubject'){
      forecastSubject=event.target.value;
      const selected=student.courses[forecastSubject].forecastLines||forecastSeries.map(line=>line.id);
      for(const checkbox of form.querySelectorAll('[name=forecastLine]'))checkbox.checked=selected.includes(checkbox.value);
    }
    draw(event.target.name!=='forecastLine');
  });
  form.querySelector('[data-action=forecast-export]').addEventListener('click',async event=>{
    const grade=form.elements.forecastGrade.value,selected=[...form.querySelectorAll('[name=forecastLine]:checked')].map(el=>el.value);
    if(grade===''){showError('請先選擇參照月份的年齡／學年。');return;}
    const settings={grade:Number(grade),referenceMonth:form.elements.forecastReference.value,startMonth:form.elements.forecastStart.value,months:Number(form.elements.forecastMonths.value)};
    const btn=event.currentTarget;btn.disabled=true;btn.textContent='產生 Excel…';
    try{await downloadForecast(student,forecastSubject,settings,today,selected);form.querySelector('#forecast-status').textContent='Excel 已產生並開始下載。包含目前勾選線段、數據與學年基準。';}
    catch(error){showError(error.message||'匯出失敗，請重試。');}
    finally{btn.disabled=false;btn.textContent='下載 Excel';}
  });
  draw(true);
}
function analysisDialog() { goalDialog(true); }
function analysisControls(c) {
  return '<div class="fields">'+field('分析期間',select('analysisDays',option('30','最近 30 天','30')+option('60','最近 60 天','30')+option('all','全部歷史','30')))+
    field('分析階級',select('analysisLevel',option('*','所有階級',c.level)+[...new Set([c.level,...c.records.map(row=>row.level)])].map(level=>option(level,level,c.level)).join('')))+'</div>';
}
function renderPerformance(c,options) {
  const report=performanceReport(c,{today,...options});
  const groups=[['100 分','score-full'],['90–99 分','score-high'],['80–89 分','score-mid'],['↓ 低於 80 分','score-low']];
  const chartDates=report.charts.slice(-12);
  const title=report.since==='0000-01-01'?'全部已完成紀錄':report.since.replaceAll('-','/')+'～'+today.replaceAll('-','/');
  const stats='<div class="performance-stats">'+[
    ['已登錄成績',report.total+' 張'],['低於 80 分',report.low+' 張'],['第一次訂正',report.circle+' ⭕️ ／ '+report.triangle+' 🔺']
  ].map(([label,value])=>'<div><span>'+label+'</span><strong>'+esc(value)+'</strong></div>').join('')+'</div>';
  const scoreChart=chartDates.length?
    '<div class="chart-scroll"><div class="score-chart">'+chartDates.map(date=>
      '<div class="score-column"><div class="score-stack" role="img" aria-label="'+esc(date.date+'，'+date.total+' 張，'+groups.map(([label],i)=>label+' '+date.bins[i]+' 張').join('、'))+'">'+
      date.bins.map((count,i)=>count?'<span class="'+groups[i][1]+'" style="height:'+(100*count/date.total)+'%" title="'+esc(groups[i][0]+' '+count+' 張')+'">'+count+'</span>':'').join('')+
      '</div><span class="score-date">'+dateLabel(date.date)+'</span><span class="score-total">'+date.total+' 張</span></div>'
    ).join('')+'</div></div><div class="score-legend">'+groups.map(([label,className])=>'<span><i class="'+className+'"></i>'+label+'</span>').join('')+'</div>'+
    '<p class="chart-note">每根柱代表當天已登錄成績的比例，柱內數字為張數。'+(report.charts.length>12?'圖表顯示最近 12 個有紀錄的日期。':'')+'↓ 保留低於 80 分的分類。</p>'+
    '<details class="chart-data"><summary>查看圖表數據</summary><div class="table-scroll"><table class="goal-table"><thead><tr><th>日期</th>'+groups.map(([label])=>'<th>'+label+'</th>').join('')+'</tr></thead><tbody>'+
    chartDates.map(date=>'<tr><td>'+esc(date.date)+'</td>'+date.bins.map(count=>'<td>'+count+' 張</td>').join('')+'</tr>').join('')+'</tbody></table></div></details>':
    '<p class="empty">這個期間與階級還沒有可分析的成績。登錄作答紀錄後，圖表會自動更新。</p>';
  const timing=report.timed.slice(-8);
  const maximum=Math.max(1,...timing.map(row=>row.perSheet));
  const timeChart=timing.length?'<div class="timing-chart">'+timing.map(row=>
    '<div class="timing-row"><span>'+dateLabel(row.date)+' · '+(row.type==='home'?'作業':'上課')+'<small>'+esc(row.level+' '+rangeLabel(row.from,row.to))+'</small></span>'+
    '<div class="timing-track" role="img" aria-label="'+esc(row.date+'，'+row.to+' 張止，整份 '+row.elapsed+' 分鐘，平均每張 '+row.perSheet.toFixed(1)+' 分鐘')+'"><i style="width:'+(100*row.perSheet/maximum)+'%"></i></div><strong>'+row.perSheet.toFixed(1)+'<small>分／張</small></strong></div>'
  ).join('')+'</div><p class="chart-note">最近最多 8 份紀錄。以整份耗時除以張數，呈現平均作答速度。</p>':
    '<p class="empty">完成起訖時間登錄後，這裡會顯示作答速度。</p>';
  const correctionTotal=report.circle+report.triangle;
  const correctionChart=correctionTotal?
    '<div class="correction-chart">'+[[report.circle,'⭕️ 第一次訂正成功','score-high'],[report.triangle,'🔺 第一次訂正未成功','score-low']].map(([count,label,className])=>
      '<div class="correction-row"><span>'+label+'</span><div class="correction-track" role="img" aria-label="'+esc(label+' '+count+' 張，占 '+(100*count/correctionTotal).toFixed(1)+'%')+'"><i class="'+className+'" style="width:'+(100*count/correctionTotal)+'%"></i></div><strong>'+count+' 張 · '+(100*count/correctionTotal).toFixed(1)+'%</strong></div>').join('')+
      '</div><p class="chart-note">以有第一次訂正紀錄的教材張數計算，每次練習各算一次。</p>':
    '<p class="empty">這個期間尚無第一次訂正紀錄。</p>';
  const recommendation=recommend(c).find(item=>report.level==='*'||item.level===report.level);
  const next=nextRange(c);
  const suggestions=[
    {title:'建議配置',text:patterns[report.pattern].join('／')+' 張。'+report.patternReason},
    {title:'下次上課',text:(report.pending?'先處理目前仍待訂正的教材。':'')+(next?'新進度從 '+next.level+' '+rangeLabel(next.from,next.to)+' 接續，實際範圍由老師依配置決定。':'目前階級已完成，可參考學診結果決定下一階段。')},
    {title:'複習選擇',text:recommendation?'可考慮 '+recommendation.level+' '+rangeLabel(recommendation.from,recommendation.to)+' 作為完整 10 張複習。是否複習及配置由老師決定。':'目前沒有足夠的完整單位紀錄可推薦複習，可先累積作答紀錄。'}
  ];
  const diagnoses=report.diagnoses.length?'<section class="analysis-section"><h3>學診紀錄</h3><div class="table-scroll"><table class="goal-table"><thead><tr><th>日期</th><th>階級</th><th>成績</th><th>耗時</th><th>教師判斷</th></tr></thead><tbody>'+
    report.diagnoses.slice(-6).map(row=>'<tr><td>'+dateLabel(row.date)+'</td><td>'+esc(row.level)+'</td><td>'+esc(diagnosisGrade(row))+'</td><td>'+durationText(minutes(row.start,row.end))+'</td><td>'+(row.result==='mastered'?'已學會':row.result==='review'?'需要加強':'待判斷')+'</td></tr>').join('')+'</tbody></table></div></section>':'';
  const planned=c.records.filter(row=>row.goal&&row.type==='class'&&!row.completed).sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999'));
  return '<div class="report-heading-row"><h3 class="report-heading">學習表現</h3><span class="muted">'+esc(title)+'</span></div>'+
    '<p class="chart-note">本報告統計已完成的上課與回家作業，每次練習各算一次。</p>'+stats+
    (options.showCharts?'<div class="analysis-charts" aria-label="分析圖表結果"><section class="analysis-section"><h3>成績分布</h3>'+scoreChart+'</section>'+
    '<section class="analysis-section"><h3>作答速度</h3>'+timeChart+'</section></div><section class="analysis-section"><h3>第一次訂正結果</h3>'+correctionChart+'</section>':'')+
    '<section class="analysis-section"><h3>建議安排</h3><div class="arrangement-list">'+suggestions.map(item=>'<div><strong>'+item.title+'</strong><p>'+esc(item.text)+'</p></div>').join('')+'</div></section>'+diagnoses+
    (planned.length?'<section class="analysis-section"><h3>已採用的待完成進度表</h3>'+reportScheduleTable(planned)+'</section>':'');
}
function reportScheduleTable(rows) {
  return '<div class="table-scroll"><table class="goal-table"><thead><tr><th>日期</th><th>教材</th><th>內容</th></tr></thead><tbody>'+
    rows.map(row=>'<tr><td>'+esc(row.date?longDate(row.date):'未排日期')+'</td><td>'+esc(row.level+' '+rangeLabel(row.from,row.to))+'</td><td>'+(row.review||row.repeat?'複習':'新進度')+'</td></tr>').join('')+'</tbody></table></div>';
}

function legacyCounts(row) {
  const match=String(row?.grade??'').match(/(\d+)\s*[／/]\s*(\d+)/);
  return match?[match[1],match[2]]:['',''];
}

function scheduleDialog(key,from=null,to=null) {
  const c=course();
  const group=getGroups(c).find(group=>group.key===key);
  if(!group||group.diagnosis)return;
  const entries=scheduleEntries(c,group).filter(entry=>from===null||entry.from===from&&entry.to===to);
  if(!entries.length)return;
  modal(from===null?'安排單位上課時間':'安排上課時間',
    '<p><strong>'+esc(group.level)+' · '+rangeLabel(group.from,group.from+9)+' · 第 '+group.attempt+' 次練習</strong></p>'+
    '<p class="muted">為各段教材選擇日期與預訂耗時。作答後的實際開始、結束時間另在紀錄中登錄。</p>'+
    entries.map((entry,index)=>{
      const disabled=entry.completed?'disabled':'';
      return fieldset(rangeLabel(entry.from,entry.to)+(entry.completed?' · 已完成':''),
        '<div class="fields">'+field('上課日期',input('date-'+index,'date',entry.date,disabled))+
        field('預訂耗時（分鐘）',input('minutes-'+index,'number',entry.scheduleMinutes,'min="1" step="1" inputmode="numeric"'))+'</div>'+
        (entry.completed?'<p class="muted">這段教材已有作答紀錄。</p>':''));
    }).join('')+(entries.length===1&&entries[0].existingId?button('edit-record','登錄作答','','secondary','data-id="'+esc(entries[0].existingId)+'"'):''),
    fd=>{
      const updates=entries.map((entry,index)=>({...entry,date:entry.completed?entry.date:fd.get('date-'+index),scheduleMinutes:fd.get('minutes-'+index)}));
      const error=saveSchedule(c,group,updates,getHolidays());
      if(error)return error;
      closeModal();commit('上課時間已安排');
    },{save:'儲存排程'});
}

function diagnosisSchedule(row) {
  modal('安排學診時間',
    '<p><strong>'+esc(row.level)+' · 學診</strong></p>'+
    '<div class="fields">'+field('學診日期',input('date','date',row.date,row.completed?'disabled':''))+
    field('預訂耗時（分鐘）',input('minutes','number',row.scheduleMinutes,'min="1" step="1" inputmode="numeric"'))+'</div>'+
    (row.completed?'<p class="muted">這份學診已有完成紀錄。</p>':button('edit-record','登錄作答','','secondary','data-id="'+esc(row.id)+'"')),
    fd=>{
      const update={...row,existingId:row.id,date:row.completed?row.date:fd.get('date'),scheduleMinutes:fd.get('minutes')};
      const error=saveSchedule(course(),{level:row.level,attempt:1},[update],getHolidays());
      if(error)return error;
      closeModal();commit('學診時間已安排');
    },{save:'儲存排程'});
}

const siteShareUrl=new URL('./',window.location.href).href;
function shareDialog() {
  if(!window.location.hostname.endsWith('.chatgpt.site')) {
    const form=modal('分享網站',field('網站網址','<input id="share-url" type="url" readonly value="'+esc(siteShareUrl)+'">')+
      '<div>'+button('copy-external-site-url','複製網站網址','','primary')+'</div>'+
      '<p class="muted">此版本尚未串接教師登入或雲端共用資料。分享網址後，每位老師仍使用自己瀏覽器中的資料。</p>'+
      '<p id="external-share-status" role="status" aria-live="polite"></p>',null);
    form.querySelector('[data-action=copy-external-site-url]').addEventListener('click',async()=>{
      const input=form.querySelector('#share-url'),status=form.querySelector('#external-share-status');
      try{await navigator.clipboard.writeText(input.value);status.textContent='網站網址已複製。';}
      catch{input.focus();input.select();status.textContent='請長按已選取的網址並複製。';}
    });
    return;
  }
  const form=modal('分享／邀請老師',
    field('網站網址','<input id="share-url" type="url" readonly value="'+esc(siteShareUrl)+'">')+
    '<div>'+button('copy-site-url','複製網站網址','','secondary')+'</div>'+
    fieldset('邀請老師',
      field('老師登入 ChatGPT 的 Email',input('teacherEmail','email','','required autocomplete="email" placeholder="teacher@example.com"'))+
      '<p class="muted">填入 Email 後產生邀請申請，複製並貼回這段 ChatGPT 對話送出，由網站擁有者開通存取權限。</p>')+
    '<div id="invitation-request" hidden><label class="field">邀請申請文字<textarea id="invitation-text" rows="5" readonly></textarea></label><div class="share-copy-actions">'+
      button('copy-invitation','複製邀請申請','','primary')+'</div><p class="notice">待開通。產生申請後，請回到 ChatGPT 貼上並送出。</p></div>'+
    '<p class="muted">其他老師獲准登入後可使用網站。學生資料目前儲存在各自瀏覽器，共用資料同步功能尚待建置。</p>'+
    '<p class="share-feedback" id="share-feedback" role="status" aria-live="polite"></p>',
    fd=>{
      const email=fd.get('teacherEmail').trim();
      if(!email)return '請填入老師登入 ChatGPT 的 Email。';
      form.querySelector('#invitation-text').value='請邀請 '+email+' 使用「學習進度簿」，將此帳號加入可存取網站的老師名單，並保留原有訪客。網站網址為 '+siteShareUrl;
      form.querySelector('#invitation-request').hidden=false;
      form.querySelector('#share-feedback').textContent='申請文字已產生。請複製後回到這段對話貼上送出，以開通帳號。';
    },{save:'產生邀請申請'});
  const feedback=form.querySelector('#share-feedback');
  async function copyField(selector,success) {
    const target=form.querySelector(selector);
    try {
      if(!navigator.clipboard?.writeText)throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(target.value);
      feedback.textContent=success;
    } catch {
      target.focus();
      target.select();
      feedback.textContent='請長按已選取的文字，選擇「複製」。';
    }
  }
  form.querySelector('[data-action=copy-site-url]').addEventListener('click',()=>copyField('#share-url','網址已複製。受邀老師需使用獲准帳號登入。'));
  form.querySelector('[data-action=copy-invitation]').addEventListener('click',()=>copyField('#invitation-text','邀請申請已複製。請回到這段 ChatGPT 對話貼上送出。'));
  form.elements.teacherEmail.addEventListener('input',()=>{
    form.querySelector('#invitation-request').hidden=true;
    feedback.textContent='';
  });
}
