import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const testOutput=process.env.TEST_OUTPUT_DIR||tmpdir();
import {usageForMonth,writtenForMonth,scheduledForMonth,pendingUsageForMonth,formatBookCount,monthlyReport,fillReportTemplate,unpackStoredZip} from '../dist/monthly-report.js';
const row=(date,from,to,attempt=1,extra={})=>({date,from,to,attempt,level:'6A',type:'class',completed:true,...extra});
const c={level:'5A',days:[1],homeDays:[],records:[
 row('2026-11-30',31,33),row('2026-12-02',34,36),row('2026-12-04',37,40),
 row('2026-12-03',31,35,2,{type:'home'}),row('2026-12-04',36,40,2,{type:'home'}),
 row('2026-12-04',41,43,1,{completed:false,start:'16:10'}),
 row('2026-12-04',51,60,1,{completed:false}),
 row('2026-12-05',61,70),row('2026-12-02',1,10,1,{type:'diagnosis'}),
 row('2026-12-04',1,5,1,{level:'5A'}),row('2026-12-04',191,200,1)
]};
const usage=usageForMonth(c,'2026-12','2026-12-04');
assert.equal(usage['6A'][3],1,'carryover ignored; repeat counts once');
assert.equal(usage['6A'][4],1,'incomplete but started included');
assert.equal(usage['6A'][5],1,'scheduled without activity is counted');
assert.equal(usage['6A'][6],1,'future assignment in reporting month is counted');
assert.equal(usage['6A'][0],'','diagnosis excluded');
assert.equal(usage['6A'][19],1,'last unit');
assert.equal(usage['5A'][0],1,'next level');
assert.equal(writtenForMonth(c,'2026-12','2026-12-04')['6A'],27,'carryover pages, repeats and last unit count; time alone excluded');
assert.equal(writtenForMonth(c,'2026-12','2026-12-04')['5A'],5);
const partial={records:[row('2026-12-02',1,5,1,{completed:false,sheets:[{page:1,value:'low'},{page:2,value:'90'},{page:3,value:''}] }),row('2026-12-03',1,5)]};
assert.equal(writtenForMonth(partial,'2026-12','2026-12-04')['6A'],5,'same attempt pages counted once');
const data={students:[{id:'uuid-1',name:'測試學生<&',grade:'國小三年級',courses:{math:c,en:{level:'7A',records:[],days:[]},zh:{level:'A',records:[],days:[]}}}],monthlyReports:{'2026-12':{'uuid-1':{code:'001',courses:{math:{change:'新',rows:[{counts:{3:4}}]}}}}}};
const report=monthlyReport(data,'2026-12','2026-12-04');
assert.deepEqual(report[0].courses.map(c=>c.code),['M','E','C']);
assert.equal(report[0].courses[0].rows[0].counts[3],4);
assert.equal(report[0].courses[1].rows.length,2);
assert.equal(report[0].courses[1].active,false);
const statusData=structuredClone(data);
statusData.students[0].courses.math.active=false;
statusData.students[0].courses.en.active=true;
statusData.monthlyReports['2026-12']['uuid-1'].courses.math.active=true;
statusData.monthlyReports['2026-12']['uuid-1'].courses.en={active:false,change:'退'};
const statusReport=monthlyReport(statusData,'2026-12','2026-12-04');
assert.equal(statusReport[0].courses[0].active,false,'unchecked subject ignores old report override');
assert.equal(statusReport[0].courses[1].active,true,'checked subject ignores old report override and change');
assert.equal(report[0].courses[0].rows[0].scheduled,50);
assert.equal(report[0].courses[0].rows[0].books,8);
assert.equal(report[0].courses[0].rows[0].booksPending,8);
const scores=Array.from({length:10},(_,i)=>({page:i+1,value:i===0?'low':'95'}));
const mixed={records:[row('2026-12-01',1,5,1,{type:'home',completed:false,sheets:scores.slice(0,5)}),row('2026-12-10',6,10,1,{type:'home',completed:false,sheets:scores.slice(5)}),row('2026-12-20',1,10,2,{type:'home',completed:false,sheets:scores.slice(0,9)})]};
assert.equal(usageForMonth(mixed,'2026-12')['6A'][0],2);
assert.equal(pendingUsageForMonth(mixed,'2026-12')['6A'][0],1,'all 10 scores including low score complete one book; partial repeat remains pending');
assert.equal(formatBookCount(2,1),'2（1）');
assert.equal(formatBookCount(1,0),'1（0）');
assert.equal(formatBookCount('',0),'');
mixed.records[2].sheets=scores;
assert.equal(pendingUsageForMonth(mixed,'2026-12')['6A']?.[0]||0,0,'entering final score clears pending count');
const planned={records:[row('2026-12-10',1,5,1,{type:'home',completed:false}),row('2026-12-20',6,10,1,{type:'home',completed:false}),row('2026-12-30',1,10,2,{type:'home',completed:false}),row('2027-01-10',11,20,1,{type:'home',completed:false}),row('',21,30,1,{type:'home',completed:false})]};
assert.equal(usageForMonth(planned,'2026-12','2026-12-05')['6A'][0],2,'split homework one book, repeated book separate');
assert.equal(scheduledForMonth(planned,'2026-12')['6A'],20);
assert.equal(scheduledForMonth(planned,'2027-01')['6A'],10);
planned.records[2].date='2027-01-05';
assert.equal(usageForMonth(planned,'2026-12','2026-12-05')['6A'][0],1,'moving assignment updates book reporting month');
assert.equal(scheduledForMonth(planned,'2026-12')['6A'],10);
assert.equal(scheduledForMonth(planned,'2027-01')['6A'],20);
const template=new Uint8Array(await fs.readFile(new URL('../dist/monthly-report-template.xlsx',import.meta.url)));
const bytes=fillReportTemplate(template,report,'2026-12');
const sheet=new TextDecoder().decode(unpackStoredZip(bytes).find(f=>f.name==='xl/worksheets/sheet1.xml').bytes);
assert.match(sheet,/測試學生&lt;&amp;/);
assert.match(sheet,/r="B7"[^>]*>[\s\S]*?<t[^>]*>001<\/t>/);
assert.match(sheet,/mergeCell ref="B7:B12"/);
assert.match(sheet,/r="L7"[^>]*>[\s\S]*?<t[^>]*>4（4）<\/t>/);
assert.match(sheet,/r="AB7"[^>]*>[\s\S]*?<t[^>]*>1（1）<\/t>/);
assert.match(sheet,/r="AC7"[^>]*><v>50<\/v>/);
assert.match(sheet,/r="AC6"[^>]*>[\s\S]*?<t>安排張數<\/t>/);
assert.match(sheet,/r="AD7"[^>]*>[\s\S]*?<t[^>]*>8（8）<\/t>/);
await fs.writeFile(join(testOutput,'report-test.xlsx'),bytes);
const many=fillReportTemplate(template,Array.from({length:23},(_,i)=>({...report[0],code:String(i+1)})),'2026-11');
await fs.writeFile(join(testOutput,'report-many-test.xlsx'),many);
console.log('Monthly counts, carryover, repeats, stages, edits, XML and 23-student export passed');
