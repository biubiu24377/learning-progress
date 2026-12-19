// Create the complete next state before the UI persists it; never mutate on validation failure.
export function deleteStudentData(data,studentId,confirmationName){
 const student=data.students.find(s=>s.id===studentId);
 if(!student)return {error:'找不到這位學生，請重新開啟學生資料。'};
 if(confirmationName!==student.name)return {error:'輸入的姓名不相符，請完整輸入「'+student.name+'」。'};
 const next=structuredClone(data);
 const index=next.students.findIndex(s=>s.id===studentId);
 next.students.splice(index,1);
 if(next.selected===studentId||!next.students.some(s=>s.id===next.selected))next.selected=next.students[Math.min(index,next.students.length-1)]?.id??null;
 for(const reports of Object.values(next.monthlyReports||{}))if(reports&&typeof reports==='object')delete reports[studentId];
 return {data:next};
}
