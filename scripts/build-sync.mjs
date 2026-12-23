import {readFile,mkdir,writeFile,copyFile} from 'node:fs/promises';
const html=await readFile('index.html','utf8');
if(!html.includes('</body>'))throw Error('App entry point missing');
const css='<style>.sync-panel{padding:12px 0 0;display:grid;gap:10px;font-size:12px;color:#555}.sync-actions{display:flex;flex-wrap:wrap;gap:6px}.sync-panel button{border:1px solid #e5e3df;border-radius:12px;padding:8px 12px;background:#fff;color:#242821;font-weight:600}.sync-panel button[hidden]{display:none}.sync-panel #syncConnect{background:#252923;color:white}.sync-choice{display:grid;gap:5px;padding:8px 0;border-bottom:1px solid #eee}.sync-choice pre{font-size:11px;white-space:pre-wrap;max-height:160px;overflow:auto}.sync-choice select{border:1px solid #ddd;padding:5px;border-radius:8px}</style>';
await mkdir('dist/sync',{recursive:true});
await writeFile('dist/index.html',html.replace('</body>',css+'<script type="module" src="./sync/client.mjs"></script></body>'));
for(const f of ['model.mjs','client.mjs'])await copyFile('sync/'+f,'dist/sync/'+f);
