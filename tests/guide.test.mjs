import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile, readdir} from 'node:fs/promises';
import {makePublicHandler} from '../server/public-worker.mjs';

test('approved guide is copied with all three themes and isolated guest examples',async()=>{
  const base='dist-public/guide/';
  const index=await readFile(base+'index.html','utf8');
  for(const theme of ['lavender','blue','midnight']){
    assert.ok(index.includes(theme));
    assert.ok((await readFile(base+theme+'/index.html','utf8')).includes('daycirclet'));
  }
  assert.ok((await readdir(base+'common/clips')).length>=60);
  for(const mode of ['demo','blank']){
    const html=await readFile(base+'common/'+mode+'/index.html','utf8');
    assert.ok(html.includes('planner_guide_'+mode+'_'));
    assert.doesNotMatch(html,new RegExp('planner_'+mode+'_planner_'));
  }
});
test('web app and both guest builds contain a single accessible guide link; showcase is unchanged',async()=>{
  for(const mode of ['app','blank','demo']){
    const html=await readFile('dist-public/'+mode+'/index.html','utf8');
    assert.equal((html.match(/id="dc-guide-link"/g)||[]).length,1);
    assert.match(html,/href="\/guide\/" target="_blank" rel="noopener">사용법<\/a>/);
    assert.equal((html.match(/data-bnav="/g)||[]).length,3);
  }
  assert.doesNotMatch(await readFile('dist-public/showcase/index.html','utf8'),/id="dc-guide-link"/);
});
test('guide is public and does not read account or database; unsafe paths and POST blocked',async()=>{
  const handler=makePublicHandler(async()=>{throw Error('unexpected account access')});
  let seen=[];
  const env={ASSETS:{fetch:async req=>{seen.push(new URL(req.url).pathname);return new Response('asset')}}};
  const origin='https://daycirclet.example';
  for(const path of ['/guide/','/guide/blue/index.html','/guide/common/clips/clock-0.webp']){
    assert.equal((await handler(new Request(origin+path,{headers:{cookie:'__Host-dc_access=example'}}),env)).status,200);
  }
  assert.equal(seen.length,3);
  const redir=await handler(new Request(origin+'/guide'),env);
  assert.equal(redir.headers.get('location'),'/guide/');
  assert.equal((await handler(new Request(origin+'/guide/',{method:'POST'}),env)).status,405);
  assert.equal((await handler(new Request(origin+'/guide/%2Fapp%2Findex.html'),env)).status,404);
});
