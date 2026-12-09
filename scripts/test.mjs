import {readdirSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const output=mkdtempSync(join(tmpdir(),'learning-progress-tests-'));
let failed=false;
try{
 for(const name of readdirSync(join(root,'tests')).filter(n=>n.endsWith('.mjs')).sort()){
  const result=spawnSync(process.execPath,[join(root,'tests',name)],{cwd:root,stdio:'inherit',env:{...process.env,TEST_OUTPUT_DIR:output}});
  if(result.error){console.error(result.error.message);failed=true;}else if(result.status!==0)failed=true;
 }
}finally{rmSync(output,{recursive:true,force:true});}
process.exitCode=failed?1:0;
