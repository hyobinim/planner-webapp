import {readFile,mkdir,writeFile} from 'node:fs/promises';
const html=await readFile('index.html','utf8');
const seed=await readFile('demo/seed.js','utf8');
for(const mode of ['blank','demo']){
  const dir='dist/'+mode;
  await mkdir(dir,{recursive:true});
  // Storage namespaces are independent of the signed-in app and each other.
  let page=html.replace(/(['"])(planner_[A-Za-z0-9_]+)\1/g,(_,q,k)=>q+'planner_'+mode+'_'+k+q);
  if(mode==='demo')page=page.replace(/<head[^>]*>/i,m=>m+'<script>'+seed+'</script>');
  await writeFile(dir+'/index.html',page);
}
