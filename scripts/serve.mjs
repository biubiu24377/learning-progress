import http from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
export function createServer({root=fileURLToPath(new URL('../dist/',import.meta.url)),base='/'}={}){
 const prefix='/'+base.split('/').filter(Boolean).join('/')+(base==='/'?'':'/');
 const directory=resolve(root),types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.xlsx':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'};
 return http.createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,'http://localhost');let pathname=decodeURIComponent(url.pathname);
   if(prefix!=='/'&&pathname===prefix.slice(0,-1)){res.writeHead(302,{Location:prefix});res.end();return;}
   if(!pathname.startsWith(prefix)){res.writeHead(404);res.end('Not found');return;}
   const relative=pathname.slice(prefix.length)||'index.html';
   let path=resolve(directory,relative);
   if(!path.startsWith(directory+sep)){res.writeHead(403);res.end('Forbidden');return;}
   if((await stat(path)).isDirectory())path=resolve(path,'index.html');
   const bytes=await readFile(path);res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream','Cache-Control':'no-store'});res.end(bytes);
  }catch{res.writeHead(404);res.end('Not found');}
 });
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const port=Number(process.env.PORT||4173),server=createServer();
 server.listen(port,'127.0.0.1',()=>console.log('學習進度簿：http://127.0.0.1:'+server.address().port+'/'));
}
