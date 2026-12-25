// Runs the whole system on this machine: `npm test`. Nothing here touches the live site.
import { spawn, execSync } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { rmSync } from 'node:fs';
import assert from 'node:assert/strict';
const B = 'http://localhost:8799', DIR = '.wrangler/test', WH = 'whsec_test';
rmSync(DIR, { recursive: true, force: true });
execSync(`npx wrangler d1 migrations apply DB --local --persist-to ${DIR}`, { stdio: 'ignore', env: { ...process.env, CI: '1' } });
let srv, cookie = '', passed = 0;
const start = async (...vars) => {
  srv = spawn('npx', ['wrangler', 'dev', '--local', '--test-scheduled', '--port', '8799', '--persist-to', DIR, '--var', 'SETUP_CODE:letmein', ...vars.flatMap((v) => ['--var', v])], { stdio: 'ignore', detached: true });
  for (let i = 0; i < 80; i++) { try { await fetch(B); return; } catch { await new Promise((r) => setTimeout(r, 500)); } }
  throw new Error('server did not start');
};
const stop = async () => { try { process.kill(-srv.pid); } catch { /* gone */ } await new Promise((r) => setTimeout(r, 1500)); };
const req = async (p, d, { anon, origin = B, ip } = {}) => {
  const r = await fetch(B + p, { redirect: 'manual', method: d ? 'POST' : 'GET', headers: { ...(d ? { origin, 'content-type': 'application/json' } : {}), ...(cookie && !anon ? { cookie } : {}), ...(ip ? { 'cf-connecting-ip': ip } : {}) }, body: d ? JSON.stringify(d) : undefined });
  const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch { /* page */ }
  return { s: r.status, t, j, h: r.headers };
};
const desk = async (p, d) => { const r = await req('/api/desk/' + p, d); assert.equal(r.s, 200, `${p}: ${r.t}`); return r.j; };
const ok = (n) => { passed++; console.log('ok  ' + n); };
const hook = async (o, secret = WH, type = 'checkout.session.completed') => {
  const raw = JSON.stringify({ type, data: { object: { payment_status: 'paid', currency: 'aud', ...o } } }), t = Math.floor(Date.now() / 1000);
  return (await fetch(B + '/api/stripe', { method: 'POST', headers: { 'stripe-signature': `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex')}` }, body: raw })).status;
};
const who = { name: 'Test Person', phone: '0400 000 000', email: 'test@example.com', address: '1 Test St', suburb: 'Latham', agree: true };
try {
  await start();
  let r = await req('/'); assert.match(r.t, /New website on the way/); assert.doesNotMatch(r.t, /electric|sparky/i); assert.equal(r.h.get('x-robots-tag'), 'noindex'); assert.doesNotMatch(r.t, /Deluxe Power|logo\.webp/); ok('public sees only the holding page before launch');
  assert.equal((await req('/api/book', who)).s, 403); assert.equal((await req('/api/desk/home')).s, 401); ok('booking and desk are shut to strangers');
  assert.equal((await req('/api/setup', { code: 'nope', password: 'longenough123' })).s, 401);
  r = await req('/api/setup', { code: 'letmein', password: 'longenough123' }); assert.equal(r.s, 200); cookie = r.h.get('set-cookie').split(';')[0];
  assert.equal((await req('/api/setup', { code: 'letmein', password: 'another-one123' })).s, 400); ok('first-time setup works once');
  assert.equal((await req('/api/login', { password: 'wrong' }, { anon: true })).s, 401); assert.equal((await req('/api/login', { password: 'longenough123' }, { anon: true })).s, 200); ok('sign-in checks the password');
  assert.equal((await req('/api/desk/launch', { on: true }, { origin: 'https://evil.example' })).s, 403); ok('requests from other sites are refused');
  r = await req('/api/desk/launch', { on: true }); assert.equal(r.s, 400); assert.match(r.j.error, /licence/); ok('launch is locked without licence details');
  r = await req('/'); assert.match(r.t, /Set prices/); ok('Craig can preview the real site');
  assert.match(r.t, /Electrician licence 199811541<br>held by Craig McMillan/);
  for (const p of ['/', '/book', '/terms', '/privacy', '/nowhere', '/desk']) assert.doesNotMatch((await req(p)).t, /Deluxe Power|(logo|icon)\.webp|favicon\.ico/, p); ok('the licence shows and the Deluxe Power name stays hidden until it is registered');

  let q = (await req('/api/times', { items: [{ id: 3, qty: 2 }], zone: 3 })).j;
  assert.equal(q.total, 48500 * 2 + 5000); assert.equal(q.minutes, 240); assert.equal(q.deposit, 30600); assert.ok(q.days.length > 10); assert.ok(q.days.every((d) => ![0, 6].includes(new Date(d.date).getUTCDay()))); assert.ok(!q.days.some((d) => /-12-25$|-01-01$|-01-26$/.test(d.date))); ok('prices, travel, deposit and free days add up');
  assert.equal((await req('/api/times', { items: [{ id: 3, qty: 99 }], zone: 1 })).s, 400); assert.equal((await req('/api/times', { items: [{ id: 9, qty: 1 }], zone: 1 })).s, 400); assert.equal((await req('/api/times', { items: [{ id: 13, qty: 1 }], zone: 1 })).s, 400); ok('silly quantities, quote-only and hidden jobs are refused');
  const slot = { items: [{ id: 3, qty: 1 }], zone: 1, date: q.days[0].date, start: 570 };
  const two = await Promise.all([req('/api/book', { ...who, ...slot }), req('/api/book', { ...who, name: 'Other', email: 'o@example.com', ...slot })]);
  assert.deepEqual(two.map((x) => x.s).sort(), [200, 409]); ok('two people can’t get the same time');
  q = (await req('/api/times', { items: slot.items, zone: 1 })).j; assert.ok(!q.days[0].times.some((t) => t.m === 570)); assert.ok(q.days[0].times.some((t) => t.m === 750)); ok('taken time disappears, later time stays');
  const link = two.find((x) => x.s === 200).j.url;
  assert.match((await req(link)).t, /Booking received/); assert.equal((await req(link, null, { anon: true })).s, 404); assert.equal((await req('/job/' + 'a'.repeat(48))).s, 404); ok('job page works by private link only');

  let id = (await desk('jobs'))[0].id;
  await desk('settings', { business: { bank_name: 'Example', bank_bsb: '000-000', bank_acc: '12345678' } });
  await desk(`jobs/${id}/status`, { to: 'confirmed' });
  r = await req(link); assert.match(r.t, /Please pay the \$145\.50 deposit/); assert.match(r.t, /account 12345678/); assert.match((await desk('messages'))[0].body, /\$145\.50 deposit/); ok('without card payments, a confirmed customer is told how to pay the deposit');
  await desk(`jobs/${id}/payment`, { cents: 10000, method: 'cash' }); await desk(`jobs/${id}/status`, { to: 'done' });
  let j = await desk('jobs/' + id); assert.equal(j.owing_cents, 38500); assert.equal(j.status, 'done');
  r = await req(link); assert.match(r.t, /Invoice DP-/); assert.match(r.t, /\d{1,2} \w+ 20\d\d<\/div>/); assert.doesNotMatch(r.t, /Please pay the/); assert.doesNotMatch(r.t, /Tax invoice/); assert.match(r.t, /No GST has been charged/); assert.match(r.t, /<b>Craig McMillan<\/b>/); assert.doesNotMatch(r.t, /Deluxe Power/); assert.ok((await desk('messages')).every((m) => !/Deluxe Power/.test(m.body))); ok('finished job turns into an invoice with no GST');
  await desk(`jobs/${id}/payment`, { cents: 38500, method: 'bank transfer' }); assert.equal((await desk('jobs/' + id)).status, 'paid');
  await desk(`jobs/${id}/payment`, { cents: -5000, method: 'cash' }); j = await desk('jobs/' + id); assert.equal(j.status, 'done'); assert.equal(j.owing_cents, 5000); ok('payments and refunds balance');

  await req('/api/enquiry', { name: '<script>alert(1)</script>', phone: '0400000000', message: 'hello' });
  id = (await desk('jobs', { name: '<img src=x onerror=1>', phone: '0400000001', items: [{ name: '<b>x</b>', qty: 2, unit_cents: 5000 }], notes: 'Power off <i>two hours</i>', status: 'quoted', dur_min: 60 })).id;
  j = await desk('jobs/' + id); r = await req('/job/' + j.token); assert.doesNotMatch(r.t, /<img src=x|<b>x<\/b>/); assert.match(r.t, /Power off &lt;i&gt;two hours/); ok('nasty text is made harmless, and quote notes reach the customer');
  assert.equal((await req(`/job/${j.token}/accept`, {})).s, 200); assert.equal((await desk('jobs/' + id)).status, 'requested'); assert.equal((await req(`/job/${j.token}/accept`, {})).s, 400); ok('customer can accept a quote once');
  const c = (await desk('customers')).find((x) => x.name === who.name); assert.equal(c.jobs, 1); assert.equal(c.suburb, 'Latham'); ok('customer profile is made from the booking');
  await stop();

  await start('STRIPE_SECRET_KEY:sk_test_x', `STRIPE_WEBHOOK_SECRET:${WH}`);
  q = (await req('/api/times', { items: [{ id: 1, qty: 1 }], zone: 1 })).j;
  r = await req('/api/book', { ...who, items: [{ id: 1, qty: 1 }], zone: 1, date: q.days[1].date, start: 450 }); assert.equal(r.s, 200, r.t);
  let row = (await desk('jobs'))[0]; assert.equal(row.status, 'held');
  assert.equal(await hook({ id: 'cs_1', amount_total: 20400, metadata: { job_id: row.id, kind: 'deposit' } }, 'wrong'), 400); assert.equal((await desk('jobs/' + row.id)).status, 'held'); ok('fake payment notices are refused');
  assert.equal(await hook({ id: 'cs_0', payment_status: 'unpaid', amount_total: 20400, metadata: { job_id: row.id, kind: 'deposit' } }), 200); assert.equal((await desk('jobs/' + row.id)).paid_cents, 0);
  for (let i = 0; i < 2; i++) assert.equal(await hook({ id: 'cs_1', amount_total: 20400, metadata: { job_id: row.id, kind: 'deposit' } }), 200);
  j = await desk('jobs/' + row.id); assert.equal(j.status, 'confirmed'); assert.equal(j.paid_cents, 20400); assert.equal(j.payments.length, 1); ok('paid deposit confirms the job, and is only counted once');

  await desk('cleartests', {}); assert.equal((await desk('jobs')).length, 0); assert.equal((await desk('customers')).length, 0); ok('test bookings clear out');
  const biz = { ...(await desk('settings')).business, abn: '51 824 753 556', licence_name: 'Example Holder', licence_no: '0000', insurance: 'Example, $20m', prices_confirmed: true, terms_confirmed: true, licence_confirmed: true };
  assert.equal((await desk('settings', { business: { ...biz, abn: '11 111 111 111' } })).missing.length, 1); ok('a made-up ABN is caught');
  await desk('settings', { business: biz }); await desk('launch', { on: true });
  r = await req('/', null, { anon: true }); assert.match(r.t, /Electrician licence 0000/); assert.match(r.t, /Example Holder/); assert.equal(r.h.get('x-robots-tag'), null); ok('after launch the licence shows on the public page');
  await desk('settings', { business: { ...biz, brand_ok: true } }); r = await req('/', null, { anon: true }); assert.match(r.t, /<title>Deluxe Power \|/); assert.match(r.t, /logo\.webp/); await desk('settings', { business: biz }); ok('ticking the name as registered brings the brand back');
  assert.equal((await req('/api/enquiry', { name: 'A', phone: '0400000000', message: 'x' }, { anon: true })).s, 200);
  let last; for (let i = 0; i < 7; i++) last = await req('/api/enquiry', { name: 'A', phone: '0400000000', message: 'x' }, { anon: true }); assert.equal(last.s, 429); ok('spam gets slowed down');
  const tz = new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Sydney' }).format(new Date(Date.now() + 864e5));
  await desk('jobs', { name: 'Rem', phone: '0400000002', items: [{ name: 'x', qty: 1, unit_cents: 5000 }], status: 'confirmed', date: tz, start_min: 450, dur_min: 60 });
  for (let i = 0; i < 2; i++) await fetch(B + '/__scheduled?cron=0+7+*+*+*');
  assert.equal((await desk('messages')).filter((m) => /See you tomorrow/.test(m.subject)).length, 1); ok('reminder is written once');
  await desk('settings', { business: { ...biz, licence_no: '' } }); assert.match((await req('/', null, { anon: true })).t, /on the way/); ok('removing the licence takes the site offline');
  console.log(`\nAll ${passed} checks passed.`);
} catch (e) { console.error('\nFAILED after', passed, '\n', e); process.exitCode = 1; } finally { await stop(); }
