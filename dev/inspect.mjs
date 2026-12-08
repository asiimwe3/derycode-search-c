import handler from '../api/search.js';
function fakeRes(){const r={};r.setHeader=()=>{};r.status=c=>{r.code=c;return r};r.json=o=>{r.body=o;return r};r.end=()=>r;return r}
for (const q of process.argv.slice(2)) {
  const res=fakeRes();
  await handler({query:{q},url:'/api/search?q='+encodeURIComponent(q),method:'GET'},res);
  const d=res.body||{};
  const bySource={};
  (d.results||[]).forEach(r=>{bySource[r.engine]=(bySource[r.engine]||0)+1});
  console.log('\n=== '+q);
  console.log('found',d.totalFound,'shown',d.count,'sourcesUsed',(d.sources||[]).join(','));
  console.log('kept by source:',JSON.stringify(bySource));
  console.log('scores:',(d.results||[]).map(r=>r._score).join(','));
}
