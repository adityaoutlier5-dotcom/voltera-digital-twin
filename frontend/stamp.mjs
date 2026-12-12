// Vite's asset names change with content. Bind that output to the exact source tree.
import {createHash} from 'node:crypto';
import {readFileSync, readdirSync, writeFileSync} from 'node:fs';
function files(dir){
 return readdirSync(dir,{withFileTypes:true}).flatMap(e=>{
  const path=dir+'/'+e.name;
  return e.isDirectory()?files(path):[path];
 });
}
function hash(path){
 const data=readFileSync(path);
 const normalized=/\.(m?js|tsx?|css|html|json)$/.test(path)?data.toString('utf8').replaceAll('\r\n','\n'):data;
 return createHash('sha256').update(normalized).digest('hex');
}
const source=[...files('src'),'index.html','package.json','package-lock.json','vite.config.ts','tsconfig.json','stamp.mjs'];
const output=['dist/index.html',...files('dist/assets')];
const manifest=Object.fromEntries([...source,...output].sort().map(f=>[f,hash(f)]));
writeFileSync('dist/build.json',JSON.stringify(manifest,null,2)+'\n');
