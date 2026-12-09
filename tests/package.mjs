import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {createServer} from '../scripts/serve.mjs';
const root=new URL('../dist/',import.meta.url);
for(const name of await readdir(root)){
 if(!name.endsWith('.js'))continue;
 const source=await readFile(new URL(name,root),'utf8');
 for(const match of source.matchAll(/(?:from\s+|import\s*)['"](\.\/[^'"]+)['"]/g))await readFile(new URL(match[1],root));
}
for(const base of ['/','/learning-progress/']){
 const server=createServer({base});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
  const origin='http://127.0.0.1:'+server.address().port;
  for(const name of ['index.html','app.js','styles.css','forecast-export.js','forecast-excel-grid.js','monthly-report-template.xlsx','forecast-template.xlsx']){
   const response=await fetch(origin+base+name);assert.equal(response.status,200,name+' at '+base);
   if(name.endsWith('.xlsx')){assert.match(response.headers.get('content-type'),/spreadsheetml/);const bytes=new Uint8Array(await response.arrayBuffer());assert.deepEqual([...bytes.slice(0,2)],[80,75]);}
  }
 }finally{await new Promise(resolve=>server.close(resolve));}
}
console.log('Package verified: all local imports, root/subpath serving and both Excel template downloads.');
