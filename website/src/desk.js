// API behind Craig's desk. Only reached with a valid sign-in.
import { DEFAULTS, Oops, addDays, cardsOn, email, int, isDate, missingForLaunch, now, phone, putSetting, text, today } from './lib.js';
import * as J from './jobs.js';

const LIST = `SELECT j.id,j.ref,j.status,j.date,j.start_min,j.dur_min,j.suburb,j.total_cents,j.deposit_cents,j.clash,j.test,j.hold_until,j.created_at,j.customer_id,c.name,c.phone,
  COALESCE((SELECT SUM(amount_cents) FROM payments p WHERE p.job_id=j.id),0) paid_cents,
  (SELECT GROUP_CONCAT(CASE WHEN qty>1 THEN qty||' x '||name ELSE name END, ', ') FROM job_items i WHERE i.job_id=j.id) what
  FROM jobs j JOIN customers c ON c.id=j.customer_id`;
const all = async (stmt) => (await stmt.all()).results;

function readSettings(s, b) {
  const out = {};
  if (b.business) {
    const x = b.business, o = {};
    for (const k of ['name', 'phone', 'email', 'base', 'abn', 'licence_name', 'licence_no', 'insurance', 'bank_name', 'bank_bsb', 'bank_acc']) o[k] = text(x[k] ?? s.business[k], 200, k, false);
    for (const k of ['licence_confirmed', 'prices_confirmed', 'terms_confirmed', 'gst', 'brand_ok']) o[k] = !!(x[k] ?? s.business[k]);
    // Changing the licence means ticking it again.
    if ((o.licence_no !== s.business.licence_no || o.licence_name !== s.business.licence_name) && s.business.licence_confirmed) o.licence_confirmed = false;
    out.business = o;
  }
  if (b.booking) {
    const x = b.booking, starts = {};
    for (let d = 0; d < 7; d++) {
      const l = x.starts?.[d] ?? [];
      if (!Array.isArray(l) || l.length > 12) throw new Oops('Check the start times.');
      starts[d] = [...new Set(l.map((m) => int(m, 0, 1425, 'Start time')))].sort((a, c) => a - c);
    }
    out.booking = { deposit_pct: int(x.deposit_pct, 0, 100, 'Deposit'), lead_days: int(x.lead_days, 0, 60, 'Notice'), window_days: int(x.window_days, 7, 120, 'Days ahead'), day_end: int(x.day_end, 60, 1440, 'Finish time'), starts };
  }
  if (b.site) {
    const o = {};
    for (const k of Object.keys(DEFAULTS.site)) o[k] = typeof DEFAULTS.site[k] === 'boolean' ? !!b.site[k] : text(b.site[k], 6000, k, false);
    out.site = o;
  }
  return out;
}

export async function deskApi(env, s, url, path, b) {
  const db = env.DB, o = url.origin, [what, rawId, act] = path.split('/'), id = Number(rawId);
  const post = b !== null, key = `${post ? 'POST' : 'GET'} ${what}${rawId ? '/id' : ''}${act ? `/${act}` : ''}`;
  switch (key) {
    case 'GET home': {
      const t = today(), y = `${t.slice(0, 7)}-01`;
      const [next, act2, enq, msg, sum] = await Promise.all([
        all(db.prepare(`${LIST} WHERE j.status='confirmed' AND j.date BETWEEN ? AND ? ORDER BY j.date,j.start_min`).bind(t, addDays(t, 7))),
        all(db.prepare(`${LIST} WHERE j.status IN ('requested','done') OR j.clash=1 OR (j.status='confirmed' AND (j.date IS NULL OR j.date<?)) ORDER BY j.date IS NULL, j.date`).bind(t)),
        all(db.prepare("SELECT * FROM enquiries WHERE status='new' ORDER BY id DESC")),
        db.prepare("SELECT COUNT(*) n FROM messages WHERE status='to_send'").first(),
        db.prepare(`SELECT
          (SELECT COALESCE(SUM(p.amount_cents),0) FROM payments p JOIN jobs j ON j.id=p.job_id WHERE j.test=0 AND p.created_at>=?1) banked,
          (SELECT COALESCE(SUM(total_cents-(SELECT COALESCE(SUM(amount_cents),0) FROM payments p WHERE p.job_id=j.id)),0) FROM jobs j WHERE j.test=0 AND j.status='done') owed,
          (SELECT COALESCE(SUM(total_cents),0) FROM jobs WHERE test=0 AND status='confirmed') booked,
          (SELECT COALESCE(SUM(total_cents),0) FROM jobs WHERE test=0 AND status='quoted') quoted`).bind(y).first(),
      ]);
      return { next, action: act2, enquiries: enq, to_send: msg.n, sum, live: s.live, missing: s.missing, cards: cardsOn(env), email: !!env.EMAIL, today: t };
    }
    case 'GET jobs': return all(db.prepare(`${LIST} ORDER BY j.id DESC LIMIT 500`));
    case 'POST jobs': return { id: await J.deskJob(env, s, o, b) };
    case 'GET jobs/id': {
      const j = await J.getJob(db, 'id', id);
      if (!j) throw new Oops('That job isn’t there.', 404);
      return j;
    }
    case 'POST jobs/id': await J.editJob(db, id, b); return { ok: true };
    case 'POST jobs/id/status': await J.setStatus(env, s, o, id, b.to); return { ok: true };
    case 'POST jobs/id/payment': {
      if (!(await J.getJob(db, 'id', id))) throw new Oops('That job isn’t there.', 404);
      const cents = int(b.cents, -5000000, 5000000, 'Amount in cents');
      if (!cents) throw new Oops('Put in an amount.');
      if (!['cash', 'bank transfer', 'card'].includes(b.method)) throw new Oops('Pick how they paid.');
      await J.recordPayment(env, s, o, id, { kind: cents < 0 ? 'refund' : 'payment', method: b.method, cents });
      return { ok: true };
    }
    case 'GET customers':
      return all(db.prepare(`SELECT c.*, COUNT(j.id) jobs, MAX(j.date) last_date, COALESCE(SUM((SELECT SUM(amount_cents) FROM payments p WHERE p.job_id=j.id)),0) paid_cents
        FROM customers c LEFT JOIN jobs j ON j.customer_id=c.id AND j.status<>'cancelled' GROUP BY c.id ORDER BY c.name COLLATE NOCASE`));
    case 'GET customers/id': {
      const c = await db.prepare('SELECT * FROM customers WHERE id=?').bind(id).first();
      if (!c) throw new Oops('That customer isn’t there.', 404);
      return { ...c, jobs: await all(db.prepare(`${LIST} WHERE j.customer_id=? ORDER BY j.id DESC`).bind(id)) };
    }
    case 'POST customers/id':
      await db.prepare('UPDATE customers SET name=?,email=?,phone=?,address=?,suburb=?,notes=? WHERE id=?')
        .bind(text(b.name, 100, 'Name'), email(b.email, false) || null, phone(b.phone), text(b.address, 200, 'Address', false), text(b.suburb, 80, 'Suburb', false), text(b.notes, 4000, 'Notes', false), id).run();
      return { ok: true };
    case 'GET enquiries': return all(db.prepare('SELECT * FROM enquiries ORDER BY status<>\'new\', id DESC LIMIT 300'));
    case 'POST enquiries/id':
      if (!['new', 'handled'].includes(b.status)) throw new Oops('Unknown status');
      await db.prepare('UPDATE enquiries SET status=? WHERE id=?').bind(b.status, id).run();
      return { ok: true };
    case 'GET messages': return all(db.prepare("SELECT * FROM messages ORDER BY status<>'to_send', id DESC LIMIT 200"));
    case 'POST messages/id': await db.prepare("UPDATE messages SET status=? WHERE id=?").bind(b.status === 'skipped' ? 'skipped' : 'sent', id).run(); return { ok: true };
    case 'GET prices': return { services: await all(db.prepare('SELECT * FROM services ORDER BY sort,id')), zones: await all(db.prepare('SELECT * FROM zones ORDER BY sort,id')) };
    case 'POST services': {
      if (!['fixed', 'from', 'quote'].includes(b.kind)) throw new Oops('Pick a price type.');
      const v = [text(b.name, 100, 'Name'), text(b.blurb, 400, 'Description', false), b.kind, b.kind === 'quote' ? 0 : int(b.price_cents, 100, 5000000, 'Price in cents'), int(b.minutes, 15, 1440, 'Minutes'), int(b.max_qty, 1, 50, 'Most you’d book at once'), b.active ? 1 : 0, int(b.sort, 0, 999, 'Order'), text(b.note, 500, 'Note', false)];
      if (b.id) await db.prepare('UPDATE services SET name=?,blurb=?,kind=?,price_cents=?,minutes=?,max_qty=?,active=?,sort=?,note=? WHERE id=?').bind(...v, b.id).run();
      else await db.prepare('INSERT INTO services (name,blurb,kind,price_cents,minutes,max_qty,active,sort,note) VALUES (?,?,?,?,?,?,?,?,?)').bind(...v).run();
      return { ok: true };
    }
    case 'POST zones': {
      const v = [text(b.name, 100, 'Name'), text(b.areas, 400, 'Suburbs', false), int(b.fee_cents, 0, 100000, 'Fee in cents'), b.active ? 1 : 0, int(b.sort, 0, 999, 'Order')];
      if (b.id) await db.prepare('UPDATE zones SET name=?,areas=?,fee_cents=?,active=?,sort=? WHERE id=?').bind(...v, b.id).run();
      else await db.prepare('INSERT INTO zones (name,areas,fee_cents,active,sort) VALUES (?,?,?,?,?)').bind(...v).run();
      return { ok: true };
    }
    case 'GET settings': return { business: s.business, booking: s.booking, site: s.site, launched: s.launched, live: s.live, missing: s.missing, cards: cardsOn(env), email: !!env.EMAIL, blocks: await all(db.prepare('SELECT * FROM blocks WHERE date>=? ORDER BY date').bind(today())) };
    case 'POST settings': {
      const v = readSettings(s, b);
      for (const [k, x] of Object.entries(v)) await putSetting(db, k, x);
      const missing = missingForLaunch({ business: v.business || s.business });
      if (missing.length && s.launched) await putSetting(db, 'launched', false);
      return { ok: true, missing };
    }
    case 'POST launch':
      if (b.on && s.missing.length) throw new Oops(`Not yet. Still needed: ${s.missing.join('; ')}.`);
      await putSetting(db, 'launched', !!b.on);
      return { ok: true };
    case 'POST blocks':
      if (!isDate(b.date)) throw new Oops('Pick a date.');
      if (b.remove) await db.prepare('DELETE FROM blocks WHERE date=?').bind(b.date).run();
      else await db.prepare('INSERT INTO blocks VALUES (?,?) ON CONFLICT(date) DO UPDATE SET reason=excluded.reason').bind(b.date, text(b.reason, 100, 'Reason', false)).run();
      return { ok: true };
    case 'POST cleartests': {
      const T = '(SELECT id FROM jobs WHERE test=1)';
      await db.batch([`DELETE FROM payments WHERE job_id IN ${T}`, `DELETE FROM job_items WHERE job_id IN ${T}`, `DELETE FROM events WHERE job_id IN ${T}`, `DELETE FROM messages WHERE job_id IN ${T}`,
        'DELETE FROM jobs WHERE test=1', 'DELETE FROM customers WHERE test=1 AND id NOT IN (SELECT customer_id FROM jobs)', 'DELETE FROM enquiries WHERE test=1'].map((q) => db.prepare(q)));
      return { ok: true };
    }
    case 'GET export': return { made: now(), customers: await all(db.prepare('SELECT * FROM customers')), jobs: await all(db.prepare(`${LIST} ORDER BY j.id`)), payments: await all(db.prepare('SELECT p.*, j.ref FROM payments p JOIN jobs j ON j.id=p.job_id ORDER BY p.id')) };
    default: throw new Oops('Not found', 404);
  }
}
