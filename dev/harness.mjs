// Local test harness: runs the real Vercel handlers without deploying.
import handler from '../api/search.js';

function fakeRes() {
  const res = { statusCode: 200, headers: {}, body: null };
  res.setHeader = (k, v) => { res.headers[k] = v; };
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (o) => { res.body = o; return res; };
  res.end = () => res;
  return res;
}

const queries = process.argv.slice(2);
for (const q of queries) {
  const res = fakeRes();
  const t0 = Date.now();
  await handler({ query: { q }, url: '/api/search?q=' + encodeURIComponent(q), method: 'GET' }, res);
  const d = res.body || {};
  console.log('\n===== ' + q + '  (' + ((Date.now()-t0)/1000).toFixed(2) + 's) =====');
  console.log('sources:', (d.sources||[]).join(', '));
  console.log('found:', d.totalFound, '| shown:', d.count, '| intent:', JSON.stringify(d.intent));
  (d.results||[]).slice(0,10).forEach((r,i) => {
    console.log(`${String(i+1).padStart(2)}. [${r._score}] ${r.sourceLabel} | ${r.title.slice(0,70)}`);
    console.log(`     ${r.displayUrl.slice(0,90)}`);
  });
}
