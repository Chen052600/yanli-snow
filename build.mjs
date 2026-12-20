import {build} from 'esbuild';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
const read=async p=>(await readFile(p,'utf8')).replace(/\r\n/g,'\n');
const [html,css,license,three,out]=await Promise.all([
  read('src/shell.html'),read('src/ui.css'),read('LICENSE'),read('node_modules/three/LICENSE'),
  build({entryPoints:['src/main.js'],bundle:true,minify:true,metafile:true,format:'iife',
    target:'es2020',charset:'utf8',legalComments:'inline',write:false})
]);
const modules=Object.keys(out.metafile.inputs);
if(modules.some(f=>!f.endsWith('.js')||/\b(fx|edges|frog|fire|breach|fracture|skin)\.js$/.test(f)))throw Error('Unexpected source module');
const js='/*\n'+license+'\nThree.js\n'+three+'*/\n'+out.outputFiles[0].text;
const file=html.replace('/*STYLE*/',()=>css).replace('/*BUNDLE*/',()=>js.replace(/<\/script/gi,'<\\/script'));
const page=file.replace(/<link rel="icon" href="data:image\/svg\+xml;base64,[A-Za-z0-9+/=]+">/,'');
if(/火箭|奶娃|奶蛙|拆迁|武器|轰炸|第三人称|连击|装备|\bshoot\b|[a-z]:[\\/](users|ai works)|;base64,/i.test(page))throw Error('Unexpected content in published build');
if(!file.includes('3280902005')||!file.includes('云逛燕理'))throw Error('Check attribution and title');
await mkdir('site/dist',{recursive:true});
await writeFile('site/dist/index.html',file);
await writeFile('index.html',file);
console.log('云逛燕理',modules.length,'modules',Buffer.byteLength(file),'bytes');
