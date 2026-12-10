import {cp,mkdir,readFile,writeFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
await mkdir('dist',{recursive:true});
await cp('public','dist',{recursive:true});
const hash=createHash('sha256');
for(const name of (await readdir('public')).sort())hash.update(await readFile('public/'+name));
const version=hash.digest('hex').slice(0,12);
await writeFile('dist/sw.js',(await readFile('public/sw.js','utf8')).replace('pp-dev','pp-'+version));
console.log('Build ready: '+version);
