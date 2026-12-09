import {forecastSeries,schoolStages,benchmark,benchmarkPoints,currentPoints,monthEnd,shiftMonth,gradeAt} from './forecast.js';
import {materialGrid} from './forecast-excel-grid.js';
import {levelsForSubject,progress} from './model.js';
import {unpackStoredZip,packStoredZip} from './monthly-report.js';
const enc=new TextEncoder(),dec=new TextDecoder();
const xml=v=>String(v??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const col=n=>{let s='';for(;n;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s;};
const stamp=d=>Date.parse(d+'T12:00:00Z');
const serial=d=>(Date.parse(d+'T00:00:00Z')-Date.UTC(1899,11,30))/86400000;
const validMonth=v=>/^\d{4}-(0[1-9]|1[0-2])$/.test(v);
export function forecastExportData(student,subject,settings,today,selected){
 if(!validMonth(settings.startMonth)||!validMonth(settings.referenceMonth)||!Number.isInteger(settings.grade)||settings.grade<0||settings.grade>=schoolStages.length||![12,24,36,48].includes(settings.months))throw Error('請先確認預測表的月份、年齡／學年與顯示期間。');
 if(!selected.some(id=>forecastSeries.some(s=>s.id===id)))throw Error('請至少勾選一條進度線再匯出。');
 const course=student.courses[subject],levels=levelsForSubject(subject);
 const anchors=Object.fromEntries(forecastSeries.filter(s=>s.id!=='current').map(s=>[s.id,benchmarkPoints(subject,settings,s.id)]));
 const history=currentPoints(course,subject,today,settings.startMonth,settings.months);
 const interpolate=(points,date)=>{
  const exact=points.find(p=>p.date===date);if(exact)return exact.value;
  const i=points.findIndex(p=>p.date>date),a=points[i-1],b=points[i];
  return !a||!b||a.value===null||b.value===null?null:a.value+(b.value-a.value)*(stamp(date)-stamp(a.date))/(stamp(b.date)-stamp(a.date));
 };
 const rows=Array.from({length:settings.months},(_,i)=>{
  const month=shiftMonth(settings.startMonth,i),date=month===today.slice(0,7)?today:monthEnd(month);
  const values=forecastSeries.map(s=>s.id==='current'?(history.find(p=>p.date.slice(0,7)===month)?.value??null):interpolate(anchors[s.id],date)).map(value=>value===null?null:Math.round(value));
  const positions=values.map(v=>{if(v===null)return['',''];const n=Math.round(v),level=Math.max(0,Math.min(levels.length-1,Math.ceil(n/200)-1));return[levels[level],n-level*200];});
  return {month,date,stage:schoolStages[gradeAt(month,settings.grade,settings.referenceMonth)]||'基準表範圍外',values,positions};
 });
 return {rows,levels,current:course.level+' 第 '+progress(course)+' 張',selected:forecastSeries.filter(s=>selected.includes(s.id))};
}
export function fillForecastTemplate(template,student,subject,settings,today,selected){
 const report=forecastExportData(student,subject,settings,today,selected),files=unpackStoredZip(template);
 const get=name=>{const file=files.find(f=>f.name===name);if(!file)throw Error('Excel 範本缺少必要內容，請重新整理後重試。');return file;};
 const read=name=>dec.decode(get(name).bytes),write=(name,value)=>{get(name).bytes=enc.encode(value);};
 const style=(sheet,address)=>sheet.match(new RegExp('<c\\b[^>]*\\br="'+address+'"[^>]*'))?.[0].match(/\bs="(\d+)"/)?.[1]||'0';
 const cell=(address,value,s)=>value===''?'<c r="'+address+'" s="'+s+'"/>':'<c r="'+address+'" s="'+s+'"'+(typeof value==='number'&&Number.isFinite(value)?'><v>'+value+'</v></c>':' t="inlineStr"><is><t xml:space="preserve">'+xml(value)+'</t></is></c>');
 const setCell=(sheet,address,value)=>sheet.replace(new RegExp('<c\\b[^>]*\\br="'+address+'"[^>]*?(?:\\/>|>[\\s\\S]*?<\\/c>)'),cell(address,value,style(sheet,address)));
 const row=(r,values,styles)=>'<row r="'+r+'" ht="14" customHeight="1">'+values.map((v,i)=>cell(col(i+2)+r,v,styles[i]||'0')).join('')+'</row>';
 const updateRows=(sheet,extra,last)=>{
  const header=sheet.match(/<sheetData[^>]*>([\s\S]*?)<\/sheetData>/)?.[1].match(/<row\b[^>]*r="[1-6]"[^>]*>[\s\S]*?<\/row>/g)?.join('')||'';
  return sheet.replace(/<sheetData[^>]*>[\s\S]*?<\/sheetData>/,'<sheetData>'+header+extra+'</sheetData>').replace(/<dimension[^>]*\/>/,'<dimension ref="A1:V'+last+'"/>');
 };
 const subjectName={math:'數學',en:'英文',zh:'國語'}[subject],last=6+report.rows.length;
 let data=read('xl/worksheets/sheet2.xml');
 const styles=Array.from({length:16},(_,i)=>style(data,col(i+2)+'7'));
 const header=['日期','年齡／學年',...forecastSeries.flatMap(s=>[s.name+'階段',s.name+'張號']),'','月份',...forecastSeries.map(s=>s.name+'累計張數')];
 data=data.replace(/<row\b[^>]*r="6"[^>]*>[\s\S]*?<\/row>/,row(6,header,Array(16).fill(style(data,'B6'))));
 data=setCell(data,'B2',student.name+' '+subjectName+'進度數據');
 data=updateRows(data,report.rows.map((r,i)=>row(i+7,[serial(r.date),r.stage,...r.positions.flat(),' ',r.month,...r.values.map(v=>v===null?'':v)],styles)).join(''),last);
 // Wider field headings, with wrapping kept within two lines.
 data=data.replace(/<col\b[^>]*\/>/g,tag=>Number(tag.match(/min="(\d+)"/)?.[1])>=2?tag.replace(/width="[^"]*"/,'width="19"'):tag);
 data=data.replace(/<row\b[^>]*r="6"[^>]*>/,tag=>tag.replace(/ht="[^"]*"/,'ht="30"'));
 write('xl/worksheets/sheet2.xml',data);
 let summary=read('xl/worksheets/sheet1.xml');
 summary=setCell(summary,'B2',student.name+' '+subjectName+'進度預測表');
 summary=setCell(summary,'B5','學生ID：'+(student.code||student.id)+'　學年：'+student.grade+'　目前：'+report.current+'　匯出日期：'+today);
 summary=setCell(summary,'B6',settings.startMonth+' 至 '+shiftMonth(settings.startMonth,settings.months-1)+'　'+report.selected.map(s=>s.name).join('、'));
 for(let i=0;i<report.levels.length;i++){
  const r=i+8,values=[report.levels[i],i*200,(i+1)*200];
  for(let j=0;j<3;j++)summary=setCell(summary,col(16+j)+r,values[j]);
 }
 write('xl/worksheets/sheet1.xml',summary);
 let reference=read('xl/worksheets/sheet3.xml');
 reference=setCell(reference,'B2',subjectName+'學年基準');
 const refStyles=Array.from({length:9},(_,i)=>style(reference,col(i+2)+'7'));
 reference=updateRows(reference,schoolStages.map((name,i)=>row(i+7,[name,...['base','one','two','three'].flatMap(line=>['jan','jul'].map(half=>benchmark(subject,i,half,line)||'—'))],refStyles)).join(''),21);
 write('xl/worksheets/sheet3.xml',reference);
 const chartFile=files.find(f=>/\/charts\/chart\d+\.xml$/.test(f.name));if(!chartFile)throw Error('Excel 範本缺少圖表。');
 let chart=dec.decode(chartFile.bytes),index=0;
 const cache=(type,values)=>'<c:'+type+'Cache><c:'+(type==='num'?'formatCode>0</c:formatCode><c:':'')+'ptCount val="'+values.length+'"/>'+values.map((v,i)=>v==null?'':'<c:pt idx="'+i+'"><c:v>'+xml(v)+'</c:v></c:pt>').join('')+'</c:'+type+'Cache>';
 chart=chart.replace(/<c:ser>[\s\S]*?<\/c:ser>/g,ser=>{
  const line=forecastSeries[index++],n=index-1;if(!selected.includes(line.id))return '';
  ser=ser.replace(/<c:tx>[\s\S]*?<\/c:tx>/,'<c:tx><c:v>'+line.name+'</c:v></c:tx>');
  const seriesRows=line.id==='current'?report.rows.slice(0,report.rows.findLastIndex(r=>r.values[n]!==null)+1):report.rows;
  if(!seriesRows.length)return '';
  const seriesLast=6+seriesRows.length;
  ser=ser.replace(/<c:cat>[\s\S]*?<\/c:cat>/,'<c:cat><c:strRef><c:f>\'進度數據\'!$M$7:$M$'+seriesLast+'</c:f>'+cache('str',seriesRows.map(r=>r.month))+'</c:strRef></c:cat>');
  ser=ser.replace(/<c:val>[\s\S]*?<\/c:val>/,'<c:val><c:numRef><c:f>\'進度數據\'!$'+col(14+n)+'$7:$'+col(14+n)+'$'+seriesLast+'</c:f>'+cache('num',seriesRows.map(r=>r.values[n]))+'</c:numRef></c:val>');
  return ser.replace(/<c:symbol val="none"\s*\/>/,'<c:symbol val="circle"/><c:size val="3"/>');
 });
 chart=chart.replace(/<c:catAx>[\s\S]*?<\/c:catAx>/,axis=>axis.replace(/<c:(?:major|minor)Gridlines>[\s\S]*?<\/c:(?:major|minor)Gridlines>/g,''));
 chart=chart.replace(/<c:majorGridlines>[\s\S]*?<\/c:majorGridlines>/g,grid=>grid.replace(/CCCCCC/g,'E6E6E6').replace(/val="dash"/g,'val="solid"'));
 // Empty cells are gaps, including future actual progress. Cached values support spreadsheet importers.
 chart=chart.replace('</c:chart>','<c:dispBlanksAs val="gap"/></c:chart>');
 chartFile.bytes=enc.encode(chart);
 materialGrid(files,report,student,subjectName,settings,today);
 return packStoredZip(files);
}
export async function downloadForecast(student,subject,settings,today,selected){
 const response=await fetch(new URL('./forecast-template.xlsx',import.meta.url));if(!response.ok)throw Error('Excel 範本載入失敗，請稍後再試。');
 const bytes=fillForecastTemplate(new Uint8Array(await response.arrayBuffer()),student,subject,settings,today,selected);
 const url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})),a=document.createElement('a');
 a.href=url;a.download=(student.name+'-'+({math:'數學',en:'英文',zh:'國語'}[subject])+'-進度預測表-'+today+'.xlsx').replace(/[\\/:*?"<>|]/g,'-');document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
