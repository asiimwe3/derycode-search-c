import handler from '../api/scrape.js';
function fakeRes(){const r={};r.setHeader=()=>{};r.status=c=>{r.code=c;return r};r.json=o=>{r.body=o;return r};r.end=()=>r;return r}
for (const url of process.argv.slice(2)) {
  const res=fakeRes();
  await handler({query:{url},body:null},res);
  const d=res.body||{};
  console.log('\n==', url);
  if (d.error) { console.log('ERR', d.error, d.message); continue; }
  console.log('title:', d.title, '| site:', d.siteName, '| words:', d.wordCount, '| mins:', d.readingMinutes, '| blocks:', d.blocks.length, '| readable:', d.readable);
  console.log('desc:', (d.description||'').slice(0,120));
  console.log('first blocks:', d.blocks.slice(0,4).map(b=>b.type+': '+b.text.slice(0,70)).join(' || '));
  console.log('img:', (d.ogImage||'').slice(0,80));
}
