import {addDays,minutes,progress,unitStart,unitKey,levelsForSubject,patterns,pages,uid,weekday,classHoliday,suggestedAttempt} from './model.js';
export const AGENT_VERSION='rules-1';
export const fingerprint=c=>JSON.stringify([c.level,c.base,c.records,c.goal,c.days,c.homeDays,c.absences]);
const graded=s=>s.value==='low'||(s.value!==''&&s.value!=null&&Number.isFinite(Number(s.value))&&Number(s.value)>=0&&Number(s.value)<=100);
const low=s=>s.value==='low'||Number(s.value)<80;
const ratio=s=>s.length?s.filter(low).length/s.length:null;
const percent=n=>Math.round(n*100)+'%';
export function analyzeLearning(c,{today,days=30,level='*',holidays={}}){
 const since=days==='all'?'0000-01-01':addDays(today,1-Number(days));
 const history=(c.records||[]).filter(r=>r.date&&r.date<=today).sort((a,b)=>a.date.localeCompare(b.date)||(a.updated||0)-(b.updated||0));
 const rows=history.filter(r=>r.date>=since&&(level==='*'||r.level===level));
 const sessions=rows.filter(r=>['class','home'].includes(r.type)&&((r.sheets||[]).some(s=>graded(s)||s.correction)||r.start||r.end));
 const sheets=sessions.flatMap(r=>(r.sheets||[]).filter(graded));
 const units=new Map(),latest=new Map();
 for(const r of history.filter(r=>['class','home'].includes(r.type)))for(const s of r.sheets||[])if(graded(s)||s.correction)latest.set(r.level+':'+s.page,{...s,level:r.level,date:r.date});
 for(const r of sessions){const key=unitKey(r.level,r.from);let u=units.get(key);if(!u)units.set(key,u={level:r.level,from:unitStart(r.from),scores:[],ids:[],attempts:new Set()});u.ids.push(r.id);u.attempts.add(r.attempt||1);u.scores.push(...(r.sheets||[]).filter(graded));}
 const weak=[...units.values()].map(u=>({...u,attempts:u.attempts.size,pending:[...latest.values()].filter(s=>s.level===u.level&&unitStart(s.page)===u.from&&s.correction==='triangle'&&!s.done).length,low:u.scores.filter(low).length})).filter(u=>u.low||u.pending).sort((a,b)=>(b.pending*3+b.low)-(a.pending*3+a.low));
 const timed=sessions.map(r=>({id:r.id,date:r.date,level:r.level,perSheet:minutes(r.start,r.end)/(r.to-r.from+1)})).filter((r,i)=>minutes(sessions[i].start,sessions[i].end)>0&&r.perSheet>0);
 const comparable=sessions.filter(r=>r.level===c.level&&(r.sheets||[]).some(graded));
 const half=Math.floor(comparable.length/2),before=comparable.slice(0,half).flatMap(r=>(r.sheets||[]).filter(graded)),after=comparable.slice(half).flatMap(r=>(r.sheets||[]).filter(graded));
 const enough=half>=2&&before.length>=5&&after.length>=5;
 const change=enough?ratio(after)-ratio(before):null;
 const trend=!enough?'資料不足：同階級至少需 4 份有成績的紀錄，前後各至少 5 張。':`目前階級 ${c.level} 前半期 ↓ ${percent(ratio(before))}，後半期 ↓ ${percent(ratio(after))}；${change<=-.1?'低分比例下降':change>=.1?'低分比例上升':'表現大致穩定'}。不同階級不直接比較。`;
 const avg=timed.length?timed.reduce((n,r)=>n+r.perSheet,0)/timed.length:null;
 const timeCurrent=timed.filter(r=>r.level===c.level),tm=Math.floor(timeCurrent.length/2);
 const speed=tm>=2?(()=>{const mean=a=>a.reduce((n,r)=>n+r.perSheet,0)/a.length;return `同階級前半期每張 ${mean(timeCurrent.slice(0,tm)).toFixed(1)} 分鐘，後半期 ${mean(timeCurrent.slice(tm)).toFixed(1)} 分鐘；速度須搭配成績判讀。`;})():'同階級計時不足 4 份，暫不判斷速度趨勢。';
 const prior=(c.assistantAnalyses||[]).flatMap(a=>a.suggestions.filter(s=>s.decision).map(s=>({at:s.decision.at,title:s.title,status:s.decision.status,note:s.decision.note,level:s.level,from:s.from}))).sort((a,b)=>b.at.localeCompare(a.at)).slice(0,10);
 const draft=(title,type,material,reason,intent)=>{let date='';for(let n=1;n<=90;n++){let d=addDays(today,n),days=type==='home'?c.homeDays:c.days;if(days?.includes(weekday(d))&&!classHoliday({...c,days},d,holidays)&&!c.absences?.[d]&&!c.records.some(r=>r.date===d&&r.level===material.level&&r.type!=='diagnosis'&&r.from<=material.to&&r.to>=material.from)){date=d;break;}}return {id:uid(),title,type,...material,intent,pattern:weak.length?2:1,date,scheduleMinutes:avg?Math.max(1,Math.round(avg*5)):null,reasons:reason,status:'pending'};};
 const suggestions=[];
 if(weak.length){const u=weak[0],material={level:u.level,from:u.from,to:u.from+9};const reasons=[`本期此單位 ${u.scores.length} 張已登記成績，其中 ${u.low} 張 ↓；最新紀錄仍有 ${u.pending} 張第一次訂正未成功。`,`已記錄 ${u.attempts} 輪練習；紀錄 ID：${[...new Set(u.ids)].join('、')}。`];
  const previous=prior.find(p=>p.level===u.level&&p.from===u.from);if(previous)reasons.push(`上次教師決策：${previous.status==='rejected'?'拒絕':previous.status==='modified'?'修改後採用':'採用'}${previous.note?'，'+previous.note:''}；本次仍由教師判斷。`);
  suggestions.push(draft('回家複習較弱單位','home',material,reasons,'review'));
  suggestions.push(draft('下次上課重新練習（另一個選擇）','class',material,[...reasons,'與回家複習為替代選項，通常擇一；重新練習以完整 10 張安排。7A、6A 亦可由教師選擇繼續進度。'],'review'));
 } else if(sheets.length>=10){let from=progress(c)+1;const pending=(c.records||[]).filter(r=>r.progress&&!r.completed&&r.level===c.level).sort((a,b)=>a.from-b.from);for(const r of pending)if(r.from<=from)from=Math.max(from,r.to+1);
  if(from<=200&&!pending.length)suggestions.push(draft('接續目前階級的新進度','class',{level:c.level,from,to:Math.min(unitStart(from)+9,200)},[`本期 ${sheets.length} 張已登記成績，未發現 ↓ 或最新未成功訂正。`,`從已完成第 ${progress(c)} 張接續，避開既有待完成新進度；跨階級仍由教師判斷。`],'new'));
 }
 const goal=c.goal?.goal||c.goal||null;
 const goalText=goal?.targetLevel?`目標 ${goal.deadline||'未設定日期'}：${goal.targetLevel} 第 ${goal.targetPage} 張。現為 ${c.level} 第 ${progress(c)} 張；請搭配原目標進度表檢查可行性。`:'尚未設定可辨識的學習目標，可先在下方設定目標。';
 return {id:uid(),provider:'rules',version:AGENT_VERSION,createdAt:new Date().toISOString(),today,since,level,days,source:fingerprint(c),snapshot:{records:structuredClone(rows),goal:structuredClone(c.goal||null),level:c.level,page:progress(c),previousDecisions:prior},summary:{total:sheets.length,low:sheets.filter(low).length,trend,speed,goal:goalText,timed:timed.length,perSheet:avg,weak:weak.map(({level,from,low,pending,attempts})=>({level,from,low,pending,attempts}))},suggestions,notice:sheets.length<10?'本期資料偏少，建議僅供討論；不自動判斷程度或升級。':!suggestions.length?'目前階級已完成或沒有可安排內容，請由教師確認學診與下一階級。':''};
}
export function confirmSuggestion(c,analysis,suggestionId,proposal,{today,holidays={},confirmed=false,note='',modified=false}={}){
 const s=analysis.suggestions.find(s=>s.id===suggestionId);if(!s||s.decision)return '此建議已處理或不存在，請勿重複採用。';
 if(!confirmed)return '須由教師確認後才能加入排程。';
 if(analysis.source!==fingerprint(c))return '學生資料或排程已變更，請重新分析後再採用。';
 if(!['class','home'].includes(proposal.type)||!levelsForSubject(c.subject).includes(proposal.level))return '請選擇有效科目階級與安排類型。';
 const {from,to,pattern}=proposal;
 if(!Number.isInteger(from)||!Number.isInteger(to)||from<1||to>200||from>to||unitStart(from)!==unitStart(to)||!patterns[pattern])return '請填同一個 10 張單位內的有效範圍與配置。';
 if(proposal.intent==='review'&&(from!==unitStart(from)||to!==from+9))return '複習需安排完整單位 10 張，再依配置拆分。';
 if(!['new','review'].includes(proposal.intent))return '請選擇新進度或複習。';
 if(proposal.intent==='new'&&(proposal.level!==c.level||from!==progress(c)+1))return '新進度須接續目前階級的已完成進度；已有排程請使用目標設定調整。';
 if(!/^\d{4}-\d{2}-\d{2}$/.test(proposal.date||'')||!Number.isFinite(Date.parse(proposal.date))||new Date(proposal.date+'T12:00:00Z').toISOString().slice(0,10)!==proposal.date||proposal.date<today)return '請選擇今天或以後的有效日期。';
 const duration=proposal.scheduleMinutes===''||proposal.scheduleMinutes==null?null:Number(proposal.scheduleMinutes);
 if(duration!==null&&(!Number.isInteger(duration)||duration<=0))return '預訂耗時須為正整數分鐘，或留空。';
 if(proposal.type==='class'&&(classHoliday(c,proposal.date,holidays)||c.absences?.[proposal.date]))return '所選上課日是休假或請假，請修改日期。';
 const rows=[];let cursor=from,date=proposal.date,part=0;
 const attempt=suggestedAttempt(c,proposal.level,from,to),repeat=proposal.intent==='review'?uid():undefined;
 while(cursor<=to){const size=patterns[pattern][part++%patterns[pattern].length],end=Math.min(cursor+size-1,to);
  if(rows.length){date='';const last=rows.at(-1).date;for(let n=1;n<=366;n++){const d=addDays(last,n),days=proposal.type==='home'?c.homeDays:c.days;if(days?.includes(weekday(d))&&!classHoliday({...c,days},d,holidays)&&!c.absences?.[d]){date=d;break;}}if(!date)return '後續配置找不到可排日期，請先設定固定上課／回家作業日。';}
  if(c.records.some(r=>r.level===proposal.level&&r.type!=='diagnosis'&&r.from<=end&&r.to>=cursor&&(proposal.intent==='new'&&r.progress||r.date===date)))return '此教材已有重疊安排，請檢查既有紀錄或修改建議。';
  rows.push({id:uid(),type:proposal.type,level:proposal.level,from:cursor,to:end,date,scheduleMinutes:duration,completed:false,start:'',end:'',sheets:pages(cursor,end).map(page=>({page,value:'',correction:'',done:false})),progress:proposal.intent==='new',repeat,attempt,config:pattern,manualSchedule:true,agentAnalysis:analysis.id,agentSuggestion:s.id,updated:Date.now()});cursor=end+1;
 }
 c.records.push(...rows);c.configs[unitKey(proposal.level,from)]=pattern;
 s.decision={status:modified?'modified':'accepted',at:new Date().toISOString(),note,proposal:structuredClone(proposal),recordIds:rows.map(r=>r.id)};s.status=s.decision.status;
 return '';
}
export function rejectSuggestion(analysis,id,note=''){
 const s=analysis.suggestions.find(s=>s.id===id);if(!s||s.decision)return false;
 s.decision={status:'rejected',at:new Date().toISOString(),note};s.status='rejected';return true;
}
