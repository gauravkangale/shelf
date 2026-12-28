import test from 'node:test';
import assert from 'node:assert/strict';
import handlerModule from '../server/worldBriefing.cjs';
const { createWorldBriefingHandler } = handlerModule;
const feed = '<rss version="2.0"><channel><title>BBC World</title></channel></rss>';
function result() {
  return { statusCode:200, headers:{}, body:null, status(n){this.statusCode=n;return this;}, set(k,v){this.headers[k]=v;return this;}, type(v){this.headers.type=v;return this;}, send(v){this.body=v;return this;}, json(v){this.body=v;return this;} };
}
test('world feed uses only fixed URL and caches responses', async()=>{
  const seen=[];
  const handle=createWorldBriefingHandler({fetchImpl:async (url,options)=>{seen.push([url,options.redirect]);return new Response(feed);}});
  const first=result(),second=result();
  await Promise.all([handle({params:{topic:'world'}},first),handle({params:{topic:'world'}},second)]);
  assert.deepEqual(seen,[['https://feeds.bbci.co.uk/news/world/rss.xml','error']]);
  assert.equal(first.body,feed);assert.equal(second.body,feed);assert.equal(first.headers.type,'application/rss+xml');
});
test('unrecognized topic cannot cause arbitrary network requests',async()=>{
  const handle=createWorldBriefingHandler({fetchImpl:async()=>{throw Error('unexpected call');}});
  const res=result();await handle({params:{topic:'https://example.com'}},res);
  assert.equal(res.statusCode,404);
});
test('invalid feed fails gracefully',async()=>{
  const handle=createWorldBriefingHandler({fetchImpl:async()=>new Response('<html>error</html>')});
  const res=result();await handle({params:{topic:'economy'}},res);
  assert.equal(res.statusCode,502);
});