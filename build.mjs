import {cp,mkdir,rm,readFile,writeFile} from 'node:fs/promises';
await rm('dist',{recursive:true,force:true});await mkdir('dist/server',{recursive:true});await mkdir('dist/.openai',{recursive:true});
await cp('public','dist/client',{recursive:true});
const store=(await readFile('db/store.js','utf8')).replaceAll('export async function','async function');
const validation=(await readFile('server/validation.js','utf8')).replace('export function','function').replace("import '../public/city-rules.js';",'').replace("import '../public/city-map.js';",'');
const worker=(await readFile('server/index.js','utf8')).replace("import {loadCity,saveCity} from '../db/store.js';",'').replace("import {validSave} from './validation.js';",'');
await writeFile('dist/server/index.js',(await readFile('public/city-map.js','utf8'))+'\n'+(await readFile('public/city-rules.js','utf8'))+'\n'+store+'\n'+validation+'\n'+worker);await cp('.openai/hosting.json','dist/.openai/hosting.json');await cp('drizzle','dist/.openai/drizzle',{recursive:true});
