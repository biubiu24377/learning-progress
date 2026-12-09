// The sheet supplies the material scale and month grid. The editable chart overlays
// its transparent plot on that grid using the same explicit limits and anchors.
export function materialGrid(files,report,student,subjectName,settings,today){
 const enc=new TextEncoder(),dec=new TextDecoder(),file=name=>files.find(f=>f.name===name);
 const get=name=>dec.decode(file(name).bytes),put=(name,text)=>{file(name).bytes=enc.encode(text);};
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
 const column=n=>{let s='';for(;n;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s;};
 const values=report.rows.flatMap(r=>r.values.filter((v,i)=>report.selected.some(s=>['one','two','three','current'][i]===s.id)&&v!==null));
 const high=Math.min(report.levels.length,Math.max(1,Math.ceil(Math.max(0,...values)/200))),low=0,top=8,bottom=top+(high-low)*4,lastColumn=3+settings.months;
 let styles=get('xl/styles.xml').replace(/x:/g,'').replace('xmlns:x=','xmlns=');
 const borderCount=Number(styles.match(/<borders count="(\d+)"/)?.[1]),xfCount=Number(styles.match(/<cellXfs count="(\d+)"/)?.[1]);
 const borders=[],xfs=[];
 function style({edge=false,topEdge=false,label=false,stage=false}={}){
  const border=borderCount+borders.length;
  borders.push('<border><left style="'+(edge?'medium':'dotted')+'"><color rgb="'+(edge?'FF476755':'FFD1DCD5')+'"/></left><right/>'+(topEdge?'<top style="thin"><color rgb="FF688175"/></top>':'<top style="dotted"><color rgb="FFD1DCD5"/></top>')+'<bottom/><diagonal/></border>');
  const id=xfCount+xfs.length;
  xfs.push('<xf numFmtId="0" fontId="'+(stage?'3':'1')+'" fillId="0" borderId="'+border+'" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="'+(label?'right':'center')+'" vertical="'+(label?'top':'center')+'"/></xf>');return id;
 }
 const grid=[[style(),style({edge:true})],[style({topEdge:true}),style({edge:true,topEdge:true})]],tick=style({label:true}),stageStyle=style({stage:true}),plain=2;
 styles=styles.replace(/<borders count="\d+">([\s\S]*?)<\/borders>/,(_,body)=>'<borders count="'+(borderCount+borders.length)+'">'+body+borders.join('')+'</borders>')
 .replace(/<cellXfs count="\d+">([\s\S]*?)<\/cellXfs>/,(_,body)=>'<cellXfs count="'+(xfCount+xfs.length)+'">'+body+xfs.join('')+'</cellXfs>');put('xl/styles.xml',styles);
 const cell=(address,value,s=plain)=>'<c r="'+address+'" s="'+s+'"'+(typeof value==='number'?'><v>'+value+'</v></c>':' t="inlineStr"><is><t xml:space="preserve">'+esc(value)+'</t></is></c>');
 const rows=[],merge=[];
 const row=(r,body,height=14)=>rows.push('<row r="'+r+'" ht="'+height+'" customHeight="1">'+body+'</row>');
 row(2,cell('B2',student.name+' '+subjectName+'進度預測表',4)+Array.from({length:lastColumn-2},(_,i)=>cell(column(i+3)+'2','',3)).join(''),22);
 row(3,cell('B3','進度預測表'));
 row(5,cell('B5','學生ID：'+(student.code||student.id)+'　學年：'+student.grade+'　目前：'+report.current+'　匯出日期：'+today));
 row(6,cell('B6',report.selected.map(s=>s.name).join('　')));
 row(7,cell('B7','教材階段')+cell('C7','張號'));
 for(let l=high-1;l>=low;l--){
  const start=top+(high-l-1)*4;merge.push('B'+start+':B'+(start+3));
  for(let k=0;k<4;k++){
   const r=start+k;let cells=cell('B'+r,k===0?report.levels[l]:'',stageStyle)+cell('C'+r,200-k*50,tick);
   for(let m=0;m<settings.months;m++)cells+=cell(column(m+4)+r,'',grid[k===0?1:0][m===0||report.rows[m].month.endsWith('-08')?1:0]);
   row(r,cells);
  }
 }
 row(bottom,cell('B'+bottom,'月份')+cell('C'+bottom,0,tick)+report.rows.map((r,m)=>cell(column(m+4)+bottom,Number(r.month.slice(5)))).join(''));
 row(bottom+1,cell('B'+(bottom+1),'西元年')+report.rows.map((r,m)=>cell(column(m+4)+(bottom+1),m===0||r.month.endsWith('-01')?r.month.slice(0,4):'')).join(''));
 row(bottom+2,cell('B'+(bottom+2),'年齡／學年')+report.rows.map((r,m)=>cell(column(m+4)+(bottom+2),m===0||r.month.endsWith('-08')?r.stage:'')).join(''));
 row(bottom+4,cell('B'+(bottom+4),'每階段各 200 張。學年分隔位於 7、8 月之間。目前進度不延伸至未來月份。'));
 row(bottom+5,cell('B'+(bottom+5),'匯出為目前資料快照，修改不會自動回寫網站。'));
 let sheet=get('xl/worksheets/sheet1.xml');
 sheet=sheet.replace(/<sheetData[^>]*>[\s\S]*?<\/sheetData>/,'<sheetData>'+rows.join('')+'</sheetData>');
 const columns='<cols><col min="1" max="1" width="2.83203125" customWidth="1"/><col min="2" max="2" width="16" customWidth="1"/><col min="3" max="3" width="7" customWidth="1"/><col min="4" max="'+lastColumn+'" width="7.5" customWidth="1"/></cols>';
 sheet=sheet.replace(/<cols>[\s\S]*?<\/cols>/,columns).replace(/<mergeCells[^>]*>[\s\S]*?<\/mergeCells>/,'');
 sheet=sheet.replace('</sheetData>','</sheetData><mergeCells count="'+merge.length+'">'+merge.map(ref=>'<mergeCell ref="'+ref+'"/>').join('')+'</mergeCells>');
 sheet=sheet.replace(/<dimension[^>]*\/>/,'<dimension ref="A1:'+column(lastColumn)+(bottom+5)+'"/>');put('xl/worksheets/sheet1.xml',sheet);
 let book=get('xl/workbook.xml');
 book=book.replace(/(<(?:x:)?definedName\b[^>]*name="_xlnm.Print_Area"[^>]*localSheetId="0"[^>]*>)[\s\S]*?(<\/(?:x:)?definedName>)/,(_,a,b)=>a+"'進度預測表'!$B$2:$"+column(lastColumn)+'$'+(bottom+5)+b);put('xl/workbook.xml',book);
 let drawing=get('xl/drawings/drawing1.xml');
 drawing=drawing.replace(/<xdr:from>[\s\S]*?<\/xdr:from>/,'<xdr:from><xdr:col>3</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>'+(top-1)+'</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>')
 .replace(/<xdr:to>[\s\S]*?<\/xdr:to>/,'<xdr:to><xdr:col>'+lastColumn+'</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>'+(bottom-1)+'</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>');put('xl/drawings/drawing1.xml',drawing);
 const chartFile=files.find(f=>/\/charts\/chart\d+\.xml$/.test(f.name));let chart=dec.decode(chartFile.bytes);
 chart=chart.replace(/<c:title>[\s\S]*?<\/c:title>/g,'').replace(/<c:legend>[\s\S]*?<\/c:legend>/,'');
 chart=chart.replace('<c:plotArea>','<c:plotArea><c:layout><c:manualLayout><c:layoutTarget val="inner"/><c:xMode val="edge"/><c:yMode val="edge"/><c:wMode val="factor"/><c:hMode val="factor"/><c:x val="0"/><c:y val="0"/><c:w val="1"/><c:h val="1"/></c:manualLayout></c:layout>');
 chart=chart.replace(/<c:(catAx|valAx)>[\s\S]*?<\/c:\1>/g,(axis,type)=>{
  axis=axis.replace(/<c:tickLblPos[^>]*\/>/,'').replace(/<c:(?:major|minor)Gridlines>[\s\S]*?<\/c:(?:major|minor)Gridlines>/g,'');
  axis=axis.replace('<c:txPr>','<c:tickLblPos val="none"/><c:txPr>');
  if(type==='valAx')axis=axis.replace('</c:scaling>','<c:max val="'+high*200+'"/><c:min val="'+low*200+'"/></c:scaling>');
  return axis;
 });
 const transparent='<c:spPr><a:noFill xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"/><a:ln xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:noFill/></a:ln></c:spPr>';
 chart=chart.replace('</c:plotArea>',transparent+'</c:plotArea>');
 const outerStart=chart.lastIndexOf('<c:spPr>'),outerEnd=chart.lastIndexOf('</c:spPr>');
 chart=chart.slice(0,outerStart)+transparent+chart.slice(outerEnd+9);
 chartFile.bytes=enc.encode(chart);
 return {top,bottom,high,low};
}
