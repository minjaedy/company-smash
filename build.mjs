import {build} from 'esbuild';
import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
const result=await build({entryPoints:['src/main.js'],bundle:true,write:false,format:'iife',target:'es2020',minify:true,legalComments:'inline'});
const license=await readFile('node_modules/three/LICENSE','utf8');
const styles=await readFile('src/style.css','utf8')+'\n'+await readFile('src/character-play.css','utf8')+'\n'+await readFile('src/face-photo.css','utf8')+'\n'+await readFile('src/character-roster.css','utf8');
const html=('<!-- Three.js license\n'+license+'\n-->\n'+await readFile('src/shell.html','utf8')).replace('__STYLE__',styles).replace('__SCRIPT__',()=>result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'));
await mkdir('dist',{recursive:true});await writeFile('dist/index.html',html);await copyFile('dist/index.html','CITYFRAME.html');
console.log('Standalone HTML ready:',(Buffer.byteLength(html)/1048576).toFixed(2),'MB');
