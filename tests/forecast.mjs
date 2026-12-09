import assert from 'node:assert/strict';
import {parseStage,gradeAt,benchmark,materialPosition,benchmarkPoints,currentPoints,renderForecastChart} from '../dist/forecast.js';
import {makeSubject,migrateSubjectCourse,levelsForSubject} from '../dist/model.js';
import {buildGoalPlan,applyGoalPlan} from '../dist/goal-planner.js';
assert.equal(parseStage('國小三年級'),6);assert.equal(parseStage('國中二年級'),11);assert.equal(parseStage('幼兒園大班'),3);assert.equal(parseStage('高中一年級'),13);assert.equal(parseStage('未知'),null);
assert.equal(gradeAt('2027-07',6,'2026-12'),6);assert.equal(gradeAt('2027-08',6,'2026-12'),7);assert.equal(gradeAt('2027-09',6,'2026-12'),7);
assert.equal(benchmark('math',6,'jan','base'),'C200');assert.equal(benchmark('math',6,'jan','one'),'D200');
assert.equal(benchmark('math',6,'jan','two'),'E100');assert.equal(benchmark('en',6,'jul','three'),'F200');
assert.equal(benchmark('zh',3,'jul','base'),'AI200');assert.equal(benchmark('zh',4,'jan','base'),'AII200');
assert.equal(benchmark('zh',4,'jul','base'),'BI200');assert.equal(benchmark('zh',13,'jan','two'),null);
assert.equal(benchmark('math',13,'jan','two'),'N200');assert.equal(benchmark('math',14,'jan','one'),null);
assert.equal(materialPosition('AII200','zh')-materialPosition('AI200','zh'),200);
assert.equal(materialPosition('B200','math')-materialPosition('A200','math'),200);
const settings={grade:6,referenceMonth:'2026-12',startMonth:'2026-09',months:36};
const points=benchmarkPoints('math',settings,'two');
assert.equal(points.find(p=>p.date==='2027-01-31').code,'E100');
assert.equal(points.find(p=>p.date==='2027-07-31').code,'E200');
assert.equal(points.find(p=>p.date==='2028-01-31').code,'F100');
const c=makeSubject('6A',20,[1]);
c.records=[{id:'one',type:'class',level:'6A',from:21,to:30,date:'2026-11-20',progress:true,completed:true},{id:'repeat',type:'home',level:'6A',from:191,to:200,date:'2026-11-25',repeat:'old',progress:false,completed:true},{id:'future',type:'class',level:'A',from:1,to:10,date:'2027-01-01',progress:true,completed:false}];
const history=currentPoints(c,'math','2026-12-05','2026-09',36);
assert(!history.some(p=>p.date>'2026-12-05'));assert(!history.some(p=>p.date<'2026-11-01'));
assert.equal(history.at(-1).code,'6A 30 張');
const chart=renderForecastChart(c,'math',settings,'2026-12-05',['one','current']);
assert(chart.svg.includes('data-forecast-series="one"'));assert(!chart.svg.includes('data-forecast-series="two"'));
assert(!chart.svg.includes('目前教材位置參考線'));
assert(!chart.svg.match(/data-forecast-series="current"[\s\S]*?<\/g>/)?.[0].includes('<line '));assert(chart.svg.includes('2029年'));
const legacy=makeSubject('A',70,[1]);legacy.records=[{id:'r',level:'B',from:1,to:10,sheets:[{page:1,value:'low'}]}];legacy.configs={'A:71':2};legacy.decisions={'C:1':{value:'yes',id:'same'}};legacy.absences={'2026-12-01':{level:'A'}};legacy.goal={goal:{currentLevel:'A',targetLevel:'B',homeLevel:'C'},rows:[{level:'A'}]};
migrateSubjectCourse(legacy,'zh');
assert.equal(legacy.level,'AI');assert.equal(legacy.records[0].level,'BI');assert.equal(legacy.records[0].sheets[0].value,'low');assert.equal(legacy.configs['AI:71'],2);assert.equal(legacy.decisions['CI:1'].id,'same');assert.equal(legacy.goal.goal.targetLevel,'BI');
const migrated=JSON.stringify(legacy);migrateSubjectCourse(legacy,'zh');assert.equal(JSON.stringify(legacy),migrated);
for(const [subject,from,to] of [['math','A','B'],['zh','AI','AII'],['zh','AII','BI'],['zh','CI','CII'],['zh','CII','D']]){
 const course=makeSubject(from,190,[1,3,5]);course.subject=subject;
 const plan=buildGoalPlan(course,{}, {subject,currentLevel:from,currentPage:190,targetLevel:to,targetPage:20,start:'2026-12-07',deadline:'2027-01-29',includeClass:true,includeHome:false,classDays:[1,3,5],homeDays:[],pattern:0,review:false});
 assert.equal(plan.fits,true);assert.equal(plan.newSheets,30);assert.equal(applyGoalPlan(course,{},plan),'');assert(course.records.every(r=>[from,to].includes(r.level)));
}
assert(!levelsForSubject('math').includes('AI'));assert(!levelsForSubject('zh').includes('A'));
console.log('Forecast verified: photo benchmarks, grade transitions, subject stages, historic-only progress, line visibility and lossless legacy migration.');

for (const month of ['2027-08','2028-08']) {
 const line=chart.svg.match(new RegExp('<line data-month="'+month+'"[^>]*>'))?.[0];
 assert(line?.includes('stroke-width="2"'),'academic divider starts August');
 assert(!line.includes('stroke-dasharray'),'academic divider is solid');
}
for (const month of ['2027-07','2027-09']) {
 assert(chart.svg.match(new RegExp('<line data-month="'+month+'"[^>]*>'))?.[0].includes('stroke-dasharray="2 3"'),'other month boundaries are dotted');
}
