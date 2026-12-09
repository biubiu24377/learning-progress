import {levels,unitStart,isCourseActive} from './model.js';
export const reportSubjects=[['math','M','數學'],['en','E','英文'],['zh','C','國語']];
export const reportHeaders=['學生ID','姓名','學年','狀態','異動','科目','階段',...Array.from({length:20},(_,i)=>i*10+1),'安排張數','使用本數'];
export const hasActivity=r=>Boolean(r.completed||r.start||r.end||(r.sheets||[]).some(s=>s.value!==''&&s.value!=null||s.correction));
export function usageForMonth(course,month,today){
 const attempts=new Map(),counts={};
 for(const r of course.records||[]){
  if(r.type==='diagnosis'||!r.date||!levels.includes(r.level)||!Number.isInteger(r.from)||!Number.isInteger(r.to)||r.from<1||r.to>200||r.from>r.to)continue;
  for(let p=unitStart(r.from);p<=r.to;p+=10){
   const key=[r.level,p,r.attempt||1].join(':');
   const old=attempts.get(key);
   if(!old||r.date<old.date)attempts.set(key,{level:r.level,page:p,date:r.date});
  }
 }
 for(const r of attempts.values())if(r.date.startsWith(month)){
  counts[r.level]??=Array(20).fill('');
  counts[r.level][(r.page-1)/10]=Number(counts[r.level][(r.page-1)/10]||0)+1;
 }
 return counts;
}
export function pendingUsageForMonth(course,month){
 const books=new Map(),counts={};
 for(const r of course.records||[]){
  if(r.type==='diagnosis'||!r.date||!levels.includes(r.level)||!Number.isInteger(r.from)||!Number.isInteger(r.to)||r.from<1||r.to>200||r.from>r.to)continue;
  for(let from=unitStart(r.from);from<=r.to;from+=10){
   const key=[r.level,from,r.attempt||1].join(':');
   const book=books.get(key)||{level:r.level,from,date:r.date,graded:new Set()};
   if(r.date<book.date)book.date=r.date;
   for(const sheet of r.sheets||[])if(sheet.page>=from&&sheet.page<=from+9&&sheet.page>=r.from&&sheet.page<=r.to&&sheet.value!==''&&sheet.value!=null)book.graded.add(sheet.page);
   books.set(key,book);
  }
 }
 for(const book of books.values())if(book.date.startsWith(month)&&book.graded.size<10){
  counts[book.level]??=Array(20).fill(0);counts[book.level][(book.from-1)/10]++;
 }
 return counts;
}
export const formatBookCount=(total,pending)=>total===''?'':String(total)+'（'+Number(pending||0)+'）';
export function scheduledForMonth(course,month){
 const scheduled=new Map(),counts={};
 for(const r of course.records||[]){
  if(r.type==='diagnosis'||!r.date||!levels.includes(r.level)||!Number.isInteger(r.from)||!Number.isInteger(r.to)||r.from<1||r.to>200||r.from>r.to)continue;
  for(let page=r.from;page<=r.to;page++){
   const key=[r.level,r.attempt||1,page].join(':');
   const previous=scheduled.get(key);
   if(!previous||r.date<previous.date)scheduled.set(key,{date:r.date,level:r.level});
  }
 }
 for(const entry of scheduled.values())if(entry.date.startsWith(month))counts[entry.level]=(counts[entry.level]||0)+1;
 return counts;
}
export function writtenForMonth(course,month,today){
 const written=new Map();
 // A repeated page is a new sheet only in a different practice attempt.
 for(const r of course.records||[]){
  if(r.type==='diagnosis'||!r.date||r.date>today||!hasActivity(r))continue;
  const marked=(r.sheets||[]).filter(s=>s.value!==''&&s.value!=null||s.correction).map(s=>s.page);
  const pages=r.completed?Array.from({length:Math.max(0,r.to-r.from+1)},(_,i)=>r.from+i):marked;
  for(const page of pages){
   if(page<r.from||page>r.to)continue;
   const key=[r.level,r.attempt||1,page].join(':');
   const previous=written.get(key);
   if(!previous||r.date<previous.date)written.set(key,{date:r.date,level:r.level});
  }
 }
 const counts={};
 for(const entry of written.values())if(entry.date.startsWith(month))counts[entry.level]=(counts[entry.level]||0)+1;
 return counts;
}
export function monthlyReport(data,month,today){
 const saved=data.monthlyReports?.[month]||{};
 return data.students.map(student=>{
  const manual=saved[student.id]||{};
  return {id:student.id,code:manual.code??student.reportId??student.id,name:student.name,grade:manual.grade??student.grade,
   courses:reportSubjects.map(([id,code,name])=>{
    const c=student.courses[id]||{records:[],days:[],homeDays:[]};
    const usage=usageForMonth(c,month,today),pending=pendingUsageForMonth(c,month),scheduled=scheduledForMonth(c,month),override=manual.courses?.[id]||{};
    const usedLevels=[...new Set([...Object.keys(usage),...Object.keys(scheduled)])].sort((a,b)=>levels.indexOf(a)-levels.indexOf(b));
    const before=(c.records||[]).filter(r=>r.date&&r.date.slice(0,7)<=month&&r.type!=='diagnosis').sort((a,b)=>a.date.localeCompare(b.date));
    const defaults=usedLevels.length?usedLevels:[before.at(-1)?.level||c.level||''];
    while(defaults.length<2)defaults.push('');
    const rowCount=Math.max(defaults.length,override.rows?.length||0,2);
    const rows=Array.from({length:rowCount},(_,i)=>{
     const row=override.rows?.[i]||{},level=row.level??defaults[i]??'';
     const counts=Array.from({length:20},(_,u)=>row.counts?.[u]??usage[level]?.[u]??'');
     const pendingCounts=counts.map((v,u)=>v===''?'':Math.min(Number(v),Number(pending[level]?.[u]||0)+Math.max(0,Number(v)-Number(usage[level]?.[u]||0))));
     return {level,counts,pendingCounts,scheduled:level?(scheduled[level]||0):'',books:level?counts.reduce((n,v)=>n+Number(v||0),0):'',booksPending:level?pendingCounts.reduce((n,v)=>n+Number(v||0),0):''};
    });
    const active=isCourseActive(c);
    return {id,code,name,active,change:override.change||'',rows};
   })};
 });
}
const enc=new TextEncoder(),dec=new TextDecoder();
const xml=v=>String(v??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const col=n=>{let s='';for(;n;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s;};
const table=Uint32Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
function crc(bytes){let c=0xffffffff;for(const b of bytes)c=table[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
export function unpackStoredZip(bytes){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),files=[];
 for(let p=0;p+30<=bytes.length&&view.getUint32(p,true)===0x04034b50;){
  if(view.getUint16(p+8,true)!==0)throw Error('報表範本格式無法讀取，請重新整理後重試。');
  const size=view.getUint32(p+18,true),n=view.getUint16(p+26,true),extra=view.getUint16(p+28,true),start=p+30+n+extra;
  files.push({name:dec.decode(bytes.slice(p+30,p+30+n)),bytes:bytes.slice(start,start+size)});p=start+size;
 }
 if(!files.length)throw Error('報表範本內容為空。');return files;
}
export function packStoredZip(files){
 const local=[],central=[];let offset=0;
 for(const file of files){
  const name=enc.encode(file.name),bytes=file.bytes,checksum=crc(bytes);
  const l=new Uint8Array(30+name.length),v=new DataView(l.buffer);
  v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint32(14,checksum,true);v.setUint32(18,bytes.length,true);v.setUint32(22,bytes.length,true);v.setUint16(26,name.length,true);l.set(name,30);
  const c=new Uint8Array(46+name.length),w=new DataView(c.buffer);
  w.setUint32(0,0x02014b50,true);w.setUint16(4,20,true);w.setUint16(6,20,true);w.setUint16(8,0x800,true);w.setUint32(16,checksum,true);w.setUint32(20,bytes.length,true);w.setUint32(24,bytes.length,true);w.setUint16(28,name.length,true);w.setUint32(42,offset,true);c.set(name,46);
  local.push(l,bytes);central.push(c);offset+=l.length+bytes.length;
 }
 const size=central.reduce((n,b)=>n+b.length,0),end=new Uint8Array(22),v=new DataView(end.buffer);
 v.setUint32(0,0x06054b50,true);v.setUint16(8,files.length,true);v.setUint16(10,files.length,true);v.setUint32(12,size,true);v.setUint32(16,offset,true);
 const out=new Uint8Array(offset+size+22);let p=0;for(const b of [...local,...central,end]){out.set(b,p);p+=b.length;}return out;
}
export function fillReportTemplate(template,students,month,{showPending=true}={}){
 const displayCount=(total,pending)=>showPending?formatBookCount(total,pending):total;
 const files=unpackStoredZip(template),file=files.find(f=>f.name==='xl/worksheets/sheet1.xml');
 if(!file)throw Error('找不到報表工作表。');
 let sheet=dec.decode(file.bytes),body=sheet.match(/<sheetData[^>]*>([\s\S]*?)<\/sheetData>/)?.[1];
 if(!body)throw Error('報表範本缺少表格。');
 const original=[...body.matchAll(/<row\b[^>]*r="(\d+)"[^>]*>[\s\S]*?<\/row>/g)];
 let header=original.filter(r=>Number(r[1])<=6).map(r=>r[0]).join('');
 header=header.replace(/<c\b([^>]*\br="B2"[^>]*)>[\s\S]*?<\/c>/,(_,a)=>'<c'+a.replace(/\s+t="[^"]*"/g,'')+' t="inlineStr"><is><t>'+xml(month.replace('-',' 年 ')+' 月 教材使用報表')+'</t></is></c>');
 for(const [address,value] of [['AC6','安排張數'],['B5',showPending?'排定即計入。總本數（未登記／未寫完本數）。每本10張，未全數登記成績列入括號，學診不計。':'排定即計入。每本10張，學診不計。未登記／未寫完本數已隱藏。']]){
  header=header.replace(new RegExp('<c\\b([^>]*\\br="'+address+'"[^>]*)>[\\s\\S]*?<\\/c>'),(_,a)=>'<c'+a.replace(/\s+t="[^"]*"/g,'')+' t="inlineStr"><is><t>'+xml(value)+'</t></is></c>');
 }
 const styles=Array.from({length:6},(_,i)=>{
  const source=original.find(r=>Number(r[1])===7+i)?.[0]||'';
  return Array.from({length:29},(_,j)=>source.match(new RegExp('<c\\b[^>]*r="'+col(j+2)+(7+i)+'"[^>]*'))?.[0].match(/\bs="(\d+)"/)?.[1]||'0');
 });
 const merges=[],validations=[];let r=7,rows='';
 const cell=(n,value,style)=>'<c r="'+col(n)+r+'" s="'+style+'"'+(typeof value==='number'?'><v>'+value+'</v></c>':' t="inlineStr"><is><t xml:space="preserve">'+xml(value)+'</t></is></c>');
 for(const student of students){
  const first=r,total=student.courses.reduce((n,c)=>n+c.rows.length,0);
  for(const c of ['B','C','D'])merges.push(c+first+':'+c+(first+total-1));
  for(const course of student.courses){
   const start=r,finish=r+course.rows.length-1;
   for(const c of ['E','F','G'])merges.push(c+start+':'+c+finish);
   validations.push('<dataValidation type="list" allowBlank="1" sqref="E'+start+'"><formula1>"N"</formula1></dataValidation>','<dataValidation type="list" allowBlank="1" sqref="F'+start+'"><formula1>"新,退"</formula1></dataValidation>');
   course.rows.forEach((row,i)=>{
    const values=[r===first?student.code:'',r===first?student.name:'',r===first?student.grade:'',i===0?(course.active?'N':'—'):'',i===0?course.change:'',i===0?course.code:'',row.level,...row.counts.map((v,u)=>displayCount(v,row.pendingCounts?.[u])),row.scheduled??'',displayCount(row.books??'',row.booksPending)];
    const index=r===first+total-1?5:course.id==='math'?(i===0?0:1):course.id==='en'?(i===0?2:3):(i===0?4:5);
    rows+='<row r="'+r+'" ht="14" customHeight="1">'+values.map((v,j)=>cell(j+2,v,styles[index][j])).join('')+'</row>';r++;
   });
  }
 }
 const last=Math.max(6,r-1);
 sheet=sheet.replace(/<sheetData[^>]*>[\s\S]*?<\/sheetData>/,'<sheetData>'+header+rows+'</sheetData>')
  .replace(/<dimension[^>]*\/>/,'<dimension ref="A1:AD'+last+'"/>')
  .replace(/<mergeCells\b[^>]*>[\s\S]*?<\/mergeCells>/,'<mergeCells count="'+merges.length+'">'+merges.map(ref=>'<mergeCell ref="'+ref+'"/>').join('')+'</mergeCells>')
  .replace(/<dataValidations\b[^>]*>[\s\S]*?<\/dataValidations>/,'<dataValidations count="'+validations.length+'">'+validations.join('')+'</dataValidations>');
 sheet=sheet.replace(/<col\b[^>]*\/>/g,tag=>{
  const min=Number(tag.match(/\bmin="(\d+)"/)?.[1]),max=Number(tag.match(/\bmax="(\d+)"/)?.[1]);
  return min>=9&&max<=28?tag.replace(/\bwidth="[^"]*"/,'width="8.5"'):tag;
 });
 file.bytes=enc.encode(sheet);
 const book=files.find(f=>f.name==='xl/workbook.xml');
 // Print the populated used range; preserve the template's repeating header rows.
 book.bytes=enc.encode(dec.decode(book.bytes).replace(/<definedName\b[^>]*name="_xlnm.Print_Area"[^>]*>[\s\S]*?<\/definedName>/,''));
 return packStoredZip(files);
}
export async function downloadMonthlyReport(students,month,options={}){
 const response=await fetch(new URL('./monthly-report-template.xlsx',import.meta.url));
 if(!response.ok)throw Error('Excel 範本載入失敗，請稍後再試。');
 const bytes=fillReportTemplate(new Uint8Array(await response.arrayBuffer()),students,month,options);
 const url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
 const a=document.createElement('a');a.href=url;a.download='教材使用報表-'+month+'.xlsx';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
