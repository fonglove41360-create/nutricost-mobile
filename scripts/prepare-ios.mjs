import {mkdir,copyFile,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
const root=process.cwd(),out=join(root,'www');
await mkdir(out,{recursive:true});
const files=['index.html','features-20261102.css','features-20261102.js','usda-lookup.js','voice-inventory.js','siri-handoff.js','manifest.webmanifest','icon.svg','native-migration.js'];
for(const name of files){try{await copyFile(join(root,name),join(out,name))}catch(e){if(e.code==='ENOENT')throw new Error('Missing app asset: '+name);throw e}}
const html=await readFile(join(out,'index.html'),'utf8');
// Native shell must not register the GitHub Pages service worker or inherit its cache.
const cleaned=html.replace(/navigator\.serviceWorker\.register\([^;]+;?/g,'/* Native build: service worker disabled */');
await writeFile(join(out,'index.html'),cleaned.replace('</body>','<script src="native-migration.js"></script></body>'));
console.log('Prepared offline web assets in www/; existing PWA and device data unchanged.');
