import {levelsForSubject,progress} from './model.js';
export const schoolStages=['學齡前3歲','幼小','幼中','幼大',...Array.from({length:11},(_,i)=>(i+1)+'年級')];
// Columns are Jan base/+2/+3, then July base/+2/+3, transcribed from the supplied 2405 chart.
const common=[
 ['5A200','3A100','2A100','4A100','3A200','2A200'],
 ['4A200','2A100','A100','3A100','2A200','A200'],
 ['3A200','A100','B100','2A100','A200','B200'],
 ['2A200','B100','C100','A100','B200','C200'],
 ['A200','C100','D100','B100','C200','D200'],
 ['B200','D100','E100','C100','D200','E200'],
 ['C200','E100','F100','D100','E200','F200'],
 ['D200','F100','G100','E100','F200','G200'],
 ['E200','G100','H100','F100','G200','H200'],
 ['F200','H100','I100','G100','H200','I200'],
 ['G200','I100','J100','H100','I200','J200'],
 ['H200','J100','K100','I100','J200','K200'],
 ['I200','K100','L100','J100','K200','L200'],
 ['K200','N200',null,'L200','O200',null],
 ['M200',null,null,'N200',null,null]
];
const chinese=common.map(r=>[...r]);
chinese[1]=['4A200','2A100','AI200','3A100','2A200','AII200'];
chinese[2]=['3A200','AI200','BI200','2A100','AII200','BII200'];
chinese[3]=['2A200','BI200','CI200','AI200','BII200','CII200'];
chinese[4]=['AII200','CI200','D100','BI200','CII200','D200'];
chinese[5]=['BII200','D100','E100','CI200','D200','E200'];
chinese[6]=['CII200','E100','F100','D100','E200','F200'];
chinese[13]=['K200',null,null,'L200',null,null];chinese[14]=[null,null,null,null,null,null];
export const forecastSeries=[{id:'one',name:'超越一學年',color:'#3570ad',dash:'6 3'},{id:'two',name:'超越兩學年',color:'#318269',dash:'2 3'},{id:'three',name:'超越三學年',color:'#9852a3',dash:''},{id:'current',name:'目前進度',color:'#c0443c',dash:''}];
export function parseStage(grade){
 const text=String(grade||'').replace(/\s/g,'');
 if(/學齡前3|學齡前三|3歲|三歲/.test(text))return 0;
 if(/幼小|小班/.test(text))return 1;if(/幼中|中班/.test(text))return 2;if(/幼大|大班/.test(text))return 3;
 const chineseDigits={'一':1,'二':2,'三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9,'十':10,'十一':11};
 const match=text.match(/(十一|十|[一二三四五六七八九]|\d{1,2})年級/);
 if(!match)return null;
 let number=Number(match[1])||chineseDigits[match[1]];
 if(/國中|初中/.test(text)&&number<=3)number+=6;
 if(/高中|高職/.test(text)&&number<=3)number+=9;
 return number>=1&&number<=11?number+3:null;
}
export const academicYear=month=>Number(month.slice(0,4))-(Number(month.slice(5,7))<8?1:0);
export const shiftMonth=(month,offset)=>{const d=new Date(month+'-01T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+offset);return d.toISOString().slice(0,7);};
export const monthEnd=month=>{const d=new Date(month+'-01T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+1,0);return d.toISOString().slice(0,10);};
export const gradeAt=(month,grade,referenceMonth)=>grade+academicYear(month)-academicYear(referenceMonth);
export function benchmark(subject,grade,half,line='base'){
 const table=subject==='zh'?chinese:common;
 if(line==='one')return table[grade+1]?.[half==='jan'?0:3]??null;
 const index=(half==='jan'?0:3)+({base:0,two:1,three:2}[line]??0);
 return table[grade]?.[index]??null;
}
export function materialPosition(code,subject){
 const match=String(code||'').match(/^(.+?)(\d{1,3})$/);if(!match)return null;
 const index=levelsForSubject(subject).indexOf(match[1]),page=Number(match[2]);
 return index>=0&&page>=0&&page<=200?index*200+page:null;
}
export function positionLabel(value,subject){
 const all=levelsForSubject(subject),n=Math.max(0,Math.round(value)),index=Math.min(all.length-1,Math.max(0,Math.ceil(n/200)-1));
 return all[index]+' '+(n-index*200)+' 張';
}
const timestamp=date=>Date.parse(date+'T12:00:00Z');
export function benchmarkPoints(subject,settings,line){
 const points=[],startYear=Number(settings.startMonth.slice(0,4))-1,endYear=Number(shiftMonth(settings.startMonth,settings.months-1).slice(0,4))+1;
 for(let year=startYear;year<=endYear;year++)for(const [month,half] of [['01','jan'],['07','jul']]){
  const date=monthEnd(year+'-'+month),grade=gradeAt(date.slice(0,7),settings.grade,settings.referenceMonth),code=benchmark(subject,grade,half,line);
  points.push({date,value:materialPosition(code,subject),code,grade});
 }
 return points;
}
export function currentPoints(course,subject,today,startMonth,months){
 const all=levelsForSubject(subject),end=monthEnd(shiftMonth(startMonth,months-1)),rows=(course.records||[]).filter(r=>r.completed&&r.progress&&!r.repeat&&r.type!=='diagnosis'&&r.date&&r.date<=today&&all.includes(r.level)).sort((a,b)=>a.date.localeCompare(b.date));
 const points=[];let maximum=null;
 for(let i=0;i<months;i++){
  const date=monthEnd(shiftMonth(startMonth,i));if(date>=today)break;
  for(const row of rows)if(row.date<=date)maximum=Math.max(maximum??0,all.indexOf(row.level)*200+row.to);
  if(maximum!==null)points.push({date,value:maximum,code:positionLabel(maximum,subject)});
 }
 const index=all.indexOf(course.level);
 if(today>=startMonth+'-01'&&today<=end&&index>=0)points.push({date:today,value:index*200+progress(course),code:course.level+' '+progress(course)+' 張',current:true});
 return points;
}
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function renderForecastChart(course,subject,settings,today,selected){
 const months=Array.from({length:settings.months},(_,i)=>shiftMonth(settings.startMonth,i)),first=timestamp(months[0]+'-01'),last=timestamp(monthEnd(months.at(-1)));
 const series=Object.fromEntries(forecastSeries.map(line=>[line.id,line.id==='current'?currentPoints(course,subject,today,settings.startMonth,settings.months):benchmarkPoints(subject,settings,line.id)]));
 const values=Object.values(series).flat().filter(p=>p.value!==null&&timestamp(p.date)>=first-190*864e5&&timestamp(p.date)<=last+190*864e5).map(p=>p.value);
 const all=levelsForSubject(subject),minLevel=Math.max(0,Math.floor((Math.min(...values,all.indexOf(course.level)*200)-1)/200)),maxLevel=Math.min(all.length-1,Math.floor((Math.max(...values,all.indexOf(course.level)*200+200)-1)/200));
 const band=88,left=116,top=30,width=left+months.length*42+34,plotWidth=width-left-24,plotHeight=(maxLevel-minLevel+1)*band,bottom=top+plotHeight,height=bottom+126;
 const x=date=>left+(timestamp(date)-first)/(last-first)*plotWidth,y=value=>bottom-(value-minLevel*200)/200*band;
 let svg='<svg class="forecast-svg" xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'" role="img" aria-label="教材進度與超越學年基準線。橫軸月份，縱軸教材階段與張號。"><defs><clipPath id="forecast-clip"><rect x="'+left+'" y="'+top+'" width="'+plotWidth+'" height="'+plotHeight+'"/></clipPath></defs><rect width="100%" height="100%" fill="white"/>';
 for(let level=minLevel;level<=maxLevel;level++){
  const low=y(level*200),high=y((level+1)*200);
  svg+='<rect x="'+left+'" y="'+high+'" width="'+plotWidth+'" height="'+band+'" fill="'+(level%2?'#f5f8f6':'#ffffff')+'"/><text x="12" y="'+((low+high)/2)+'" class="forecast-level">'+all[level]+'</text>';
  for(const page of [50,100,150,200]){
   const py=y(level*200+page);svg+='<line x1="'+left+'" x2="'+(left+plotWidth)+'" y1="'+py+'" y2="'+py+'" stroke="'+(page===200?'#688175':'#c9d4cd')+'" '+(page===200?'':'stroke-dasharray="2 3"')+'/><text x="'+(left-10)+'" y="'+(py+4)+'" text-anchor="end" class="forecast-tick">'+page+'</text>';
  }
 }
 months.forEach((month,i)=>{
  const px=x(month+'-01'),py=bottom+28;
  svg+='<line data-month="'+month+'" x1="'+px+'" x2="'+px+'" y1="'+top+'" y2="'+bottom+'" stroke="'+(month.endsWith('-08')?'#476755':'#bdc9c0')+'" '+(month.endsWith('-08')?'stroke-width="2"':'stroke-dasharray="2 3"')+'/><text x="'+(px+19)+'" y="'+py+'" text-anchor="middle" class="forecast-month">'+Number(month.slice(5))+'</text>';
  if(i===0||month.endsWith('-01'))svg+='<text x="'+(px+4)+'" y="'+(bottom+55)+'" class="forecast-month">'+month.slice(0,4)+'年</text>';
  if(i===0||month.endsWith('-08')){const grade=gradeAt(month,settings.grade,settings.referenceMonth);svg+='<text x="'+(px+4)+'" y="'+(bottom+82)+'" class="forecast-month">'+esc(schoolStages[grade]??'基準表範圍外')+'</text>';}
 });
 svg+='<rect x="'+left+'" y="'+top+'" width="'+plotWidth+'" height="'+plotHeight+'" fill="none" stroke="#637b6a"/><text x="12" y="'+(bottom+28)+'" class="forecast-month">月份</text><text x="12" y="'+(bottom+82)+'" class="forecast-month">年齡／學年</text>';
 if(today>=months[0]+'-01'&&today<=monthEnd(months.at(-1)))svg+='<line x1="'+x(today)+'" x2="'+x(today)+'" y1="'+top+'" y2="'+bottom+'" stroke="#b37735" stroke-dasharray="5 5"/><text x="'+(x(today)+4)+'" y="18" class="forecast-today">今天</text>';
 for(const line of forecastSeries){
  if(!selected.includes(line.id))continue;
  const points=series[line.id];let segment=[];const segments=[];
  for(const p of points){if(p.value===null){if(segment.length)segments.push(segment);segment=[];}else segment.push(p);}if(segment.length)segments.push(segment);
  svg+='<g data-forecast-series="'+line.id+'" clip-path="url(#forecast-clip)">';
  for(const list of segments)svg+='<polyline fill="none" stroke="'+line.color+'" stroke-width="'+(line.id==='current'?3:2)+'" stroke-dasharray="'+line.dash+'" points="'+list.map(p=>x(p.date)+','+y(p.value)).join(' ')+'"/>';
  for(const p of points)if(p.value!==null&&timestamp(p.date)>=first&&timestamp(p.date)<=last)svg+='<circle cx="'+x(p.date)+'" cy="'+y(p.value)+'" r="'+(p.current?5:3)+'" fill="'+line.color+'"><title>'+esc(line.name+'｜'+p.date+'｜'+p.code)+'</title></circle>';
  svg+='</g>';
 }
 svg+='</svg>';
 return {svg,series,width,height,currentY:y((all.indexOf(course.level)*200)+progress(course)),emptyLines:forecastSeries.filter(l=>selected.includes(l.id)&&!series[l.id].some(p=>p.value!==null&&timestamp(p.date)>=first&&timestamp(p.date)<=last)).map(l=>l.name)};
}
