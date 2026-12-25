// Everything about jobs: free times, pricing, booking, payments, status.
import { Oops, addDays, brand, cardsOn, dow, email, int, isDate, message, money, niceDate, niceTime, now, phone, text, today, token } from './lib.js';

const HOLD_MIN = 40;
// A job takes up the diary if it's confirmed or done, waiting on Craig, or its deposit hold hasn't run out.
const BUSY = `date IS NOT NULL AND (status IN ('requested','confirmed','done','paid') OR (status='held' AND hold_until > ?))`;

export async function menu(db) {
  const [s, z] = await db.batch([
    db.prepare('SELECT id,name,blurb,kind,price_cents,minutes,max_qty FROM services WHERE active=1 ORDER BY sort,id'),
    db.prepare('SELECT id,name,areas,fee_cents FROM zones WHERE active=1 ORDER BY sort,id'),
  ]);
  return { services: s.results, zones: z.results };
}

export async function priceUp(db, s, input) {
  const { services, zones } = await menu(db);
  if (!Array.isArray(input.items) || !input.items.length || input.items.length > 20) throw new Oops('Pick at least one job.');
  const seen = new Set();
  const items = input.items.map((i) => {
    const sv = services.find((x) => x.id === Number(i.id));
    if (!sv || seen.has(sv.id)) throw new Oops('One of those jobs isn’t on the list any more. Refresh the page and pick again.');
    if (sv.kind !== 'fixed') throw new Oops(`${sv.name} needs a quote first. Send me the details and I’ll price it.`);
    seen.add(sv.id);
    return { name: sv.name, qty: int(i.qty, 1, sv.max_qty, sv.name), unit_cents: sv.price_cents, minutes: sv.minutes };
  });
  const zone = zones.find((x) => x.id === Number(input.zone));
  if (!zone) throw new Oops('Pick your part of Canberra.');
  const minutes = items.reduce((a, i) => a + i.minutes * i.qty, 0);
  if (zone.fee_cents) items.push({ name: `Travel, ${zone.name}`, qty: 1, unit_cents: zone.fee_cents, minutes: 0 });
  const total = items.reduce((a, i) => a + i.unit_cents * i.qty, 0);
  return { items, minutes, total, deposit: Math.round((total * s.booking.deposit_pct) / 100) };
}

export async function freeTimes(db, s, minutes) {
  const b = s.booking, from = addDays(today(), b.lead_days), to = addDays(from, b.window_days - 1);
  const [j, bl] = await db.batch([
    db.prepare(`SELECT date,start_min,dur_min FROM jobs WHERE date BETWEEN ? AND ? AND ${BUSY}`).bind(from, to, now()),
    db.prepare('SELECT date FROM blocks WHERE date BETWEEN ? AND ?').bind(from, to),
  ]);
  const off = new Set(bl.results.map((x) => x.date));
  const days = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    if (off.has(d)) continue;
    const busy = j.results.filter((x) => x.date === d);
    const times = (b.starts[dow(d)] || []).filter((m) => m + minutes <= b.day_end && !busy.some((x) => m < x.start_min + x.dur_min && x.start_min < m + minutes));
    if (times.length) days.push({ date: d, label: niceDate(d), times: times.map((m) => ({ m, label: niceTime(m) })) });
  }
  return days;
}

async function nextRef(db) {
  const ym = today().slice(2, 7).replace('-', '');
  const r = await db.prepare('INSERT INTO counters VALUES (?,1) ON CONFLICT(key) DO UPDATE SET n=n+1 RETURNING n').bind(ym).first();
  return `DP-${ym}-${String(r.n).padStart(2, '0')}`;
}

// Match on email AND name so one person can't rewrite another's profile by typing their email.
export async function saveCustomer(db, c, test) {
  const found = c.email && (await db.prepare('SELECT id FROM customers WHERE email=? AND lower(name)=lower(?) AND test=?').bind(c.email, c.name, test).first());
  if (found) {
    await db.prepare('UPDATE customers SET phone=?, address=?, suburb=? WHERE id=?').bind(c.phone, c.address, c.suburb, found.id).run();
    return found.id;
  }
  return (await db.prepare('INSERT INTO customers (name,email,phone,address,suburb,test,created_at) VALUES (?,?,?,?,?,?,?) RETURNING id')
    .bind(c.name, c.email || null, c.phone, c.address, c.suburb, test, now()).first()).id;
}

export const readCustomer = (i, needAll = true) => ({
  name: text(i.name, 100, 'Your name'), email: email(i.email, needAll), phone: phone(i.phone),
  address: text(i.address, 200, 'The street address', needAll), suburb: text(i.suburb, 80, 'The suburb', needAll),
});

export const event = (db, id, what) => db.prepare('INSERT INTO events (job_id,what,created_at) VALUES (?,?,?)').bind(id, what, now());
const addItems = (db, id, items) => items.map((i) => db.prepare('INSERT INTO job_items (job_id,name,qty,unit_cents) VALUES (?,?,?,?)').bind(id, i.name, i.qty, i.unit_cents));

export async function book(env, s, origin, input) {
  const db = env.DB, test = s.live ? 0 : 1;
  const c = readCustomer(input), notes = text(input.notes, 2000, 'Notes', false);
  if (input.agree !== true) throw new Oops('Tick the box to say you’re happy with the terms.');
  const q = await priceUp(db, s, input);
  const start = Number(input.start);
  const days = await freeTimes(db, s, q.minutes);
  const taken = 'Someone just took that time. Pick another one.';
  if (!days.find((d) => d.date === input.date)?.times.some((t) => t.m === start)) throw new Oops(taken, 409);
  const cards = cardsOn(env) && q.deposit > 0;
  const cid = await saveCustomer(db, c, test), ref = await nextRef(db), tok = token();
  // The overlap check and the insert are one statement, so two people can't get the same time.
  const row = await db.prepare(
    `INSERT INTO jobs (ref,token,customer_id,status,date,start_min,dur_min,address,suburb,notes,total_cents,deposit_cents,gst,hold_until,test,created_at)
     SELECT ?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16
     WHERE NOT EXISTS (SELECT 1 FROM jobs WHERE date=?5 AND ?6 < start_min+dur_min AND start_min < ?6+?7
       AND (status IN ('requested','confirmed','done','paid') OR (status='held' AND hold_until > ?16)))
     RETURNING id`,
  ).bind(ref, tok, cid, cards ? 'held' : 'requested', input.date, start, q.minutes, c.address, c.suburb, notes, q.total, q.deposit,
    s.business.gst ? 1 : 0, cards ? new Date(Date.now() + HOLD_MIN * 60000).toISOString() : null, test, now()).first();
  if (!row) throw new Oops(taken, 409);
  await db.batch([...addItems(db, row.id, q.items), event(db, row.id, cards ? 'Booked online, waiting on the deposit' : 'Booked online, waiting on Craig to confirm')]);
  if (!cards) await tellCraig(env, s, origin, row.id, `New booking ${ref}`, `${c.name} (${c.phone}) wants ${niceDate(input.date)} at ${niceTime(start)}.\n${q.items.map((i) => `${i.qty} x ${i.name}`).join('\n')}\nTotal ${money(q.total)}.`);
  return { url: `/job/${tok}`, pay: cards, token: tok };
}

export async function getJob(db, by, val) {
  const j = await db.prepare(`SELECT j.*, c.name, c.email, c.phone FROM jobs j JOIN customers c ON c.id=j.customer_id WHERE j.${by === 'token' ? 'token' : 'id'}=?`).bind(val).first();
  if (!j) return null;
  const [i, p, e] = await db.batch([
    db.prepare('SELECT name,qty,unit_cents FROM job_items WHERE job_id=? ORDER BY id').bind(j.id),
    db.prepare('SELECT kind,method,amount_cents,created_at FROM payments WHERE job_id=? ORDER BY id').bind(j.id),
    db.prepare('SELECT what,created_at FROM events WHERE job_id=? ORDER BY id DESC').bind(j.id),
  ]);
  const paid = p.results.reduce((a, x) => a + x.amount_cents, 0);
  return { ...j, items: i.results, payments: p.results, events: e.results, paid_cents: paid, owing_cents: j.total_cents - paid };
}

// What the customer can pay right now, if anything.
export function due(j) {
  if (j.owing_cents <= 0) return null;
  if (['held', 'quoted'].includes(j.status) || (j.status === 'confirmed' && j.paid_cents < j.deposit_cents)) {
    const cents = Math.min(j.deposit_cents - j.paid_cents, j.owing_cents);
    return cents > 0 ? { kind: 'deposit', cents } : null;
  }
  return j.status === 'done' ? { kind: 'balance', cents: j.owing_cents } : null;
}
export const holdLapsed = (j) => j.status === 'held' && j.hold_until <= now();

const tellCustomer = (env, s, job, key, subject, body) =>
  message(env, s, { dedupe: `${key}:${job.id}`, job_id: job.id, to_name: job.name, to_email: job.email, to_phone: job.phone, subject, body: `Hi ${job.name.split(' ')[0]},\n\n${body}\n\n${s.business.brand_ok ? `Craig, ${brand(s)}` : brand(s)}\n${s.business.phone}` });
const tellCraig = (env, s, origin, id, subject, body) => env.EMAIL
  ? message(env, s, { job_id: id, to_name: 'Craig', to_email: s.business.email, subject, body: `${body}\n\n${origin}/desk#job/${id}` }) : null;

export async function recordPayment(env, s, origin, id, { kind, method, cents, stripe_id = null }) {
  const db = env.DB;
  const ins = await db.prepare('INSERT INTO payments (job_id,kind,method,amount_cents,stripe_id,created_at) VALUES (?,?,?,?,?,?) ON CONFLICT(stripe_id) DO NOTHING RETURNING id')
    .bind(id, kind, method, cents, stripe_id, now()).first();
  if (!ins) return; // Stripe sent the same payment twice
  const j = await getJob(db, 'id', id), steps = [event(db, id, `${cents < 0 ? 'Refund' : 'Payment'} of ${money(Math.abs(cents))} by ${method}`)];
  const secured = cents > 0 && ['held', 'quoted', 'requested', 'cancelled'].includes(j.status) && j.paid_cents >= j.deposit_cents;
  if (secured && j.date) {
    const clash = await db.prepare(`SELECT 1 FROM jobs WHERE id<>? AND date=? AND ?<start_min+dur_min AND start_min<?+? AND ${BUSY}`)
      .bind(id, j.date, j.start_min, j.start_min, j.dur_min, now()).first();
    steps.push(db.prepare("UPDATE jobs SET status='confirmed', hold_until=NULL, clash=? WHERE id=?").bind(clash ? 1 : 0, id));
  } else if (secured) steps.push(db.prepare("UPDATE jobs SET status='confirmed', hold_until=NULL WHERE id=?").bind(id));
  else if (j.status === 'done' && j.owing_cents <= 0) steps.push(db.prepare("UPDATE jobs SET status='paid' WHERE id=?").bind(id));
  else if (j.status === 'paid' && j.owing_cents > 0) steps.push(db.prepare("UPDATE jobs SET status='done' WHERE id=?").bind(id));
  await db.batch(steps);
  if (secured) {
    await confirmMsg(env, s, origin, { ...j, status: 'confirmed' });
    await tellCraig(env, s, origin, id, `Deposit paid on ${j.ref}`, `${j.name} paid ${money(cents)}.`);
  }
}
const when = (j) => (j.date ? `${niceDate(j.date)} at ${niceTime(j.start_min)}` : 'a day we’ll settle between us');
const depositLine = (env, s, j) => {
  const d = due(j);
  return d?.kind === 'deposit' && j.status === 'confirmed' && (cardsOn(env) || s.business.bank_acc) ? `\n\nPlease pay the ${money(d.cents)} deposit to lock in your day. ${cardsOn(env) ? 'You can pay by card' : 'The bank details are'} on your booking page.` : '';
};
const confirmMsg = (env, s, origin, j) => tellCustomer(env, s, j, 'confirm', `You’re booked in: ${j.ref}`,
  `You’re booked in for ${when(j)}, at ${[j.address, j.suburb].filter(Boolean).join(', ') || 'your place'}.\n\nThe total is ${money(j.total_cents)}${j.paid_cents > 0 ? `, less the ${money(j.paid_cents)} you’ve paid` : ''}.${depositLine(env, s, j)} Your booking, invoice and payments are all here:\n${origin}/job/${j.token}`);

const MOVES = { quoted: ['confirmed', 'cancelled'], held: ['confirmed', 'cancelled'], requested: ['confirmed', 'cancelled'], confirmed: ['done', 'cancelled'], done: ['confirmed'], paid: [], cancelled: ['requested'] };
export async function setStatus(env, s, origin, id, to) {
  const db = env.DB, j = await getJob(db, 'id', id);
  if (!j) throw new Oops('That job isn’t there.', 404);
  if (!MOVES[j.status].includes(to)) throw new Oops(`A job that’s ${j.status} can’t go to ${to}.`);
  if (['confirmed', 'requested'].includes(to) && j.status !== 'done') await checkFree(db, j.date, j.start_min, j.dur_min, id);
  const final = to === 'done' && j.owing_cents <= 0 ? 'paid' : to;
  await db.batch([db.prepare('UPDATE jobs SET status=?, hold_until=NULL, done_at=? WHERE id=?').bind(final, to === 'done' ? now() : null, id), event(db, id, `Marked ${final}`)]);
  if (to === 'confirmed' && j.status !== 'done') await confirmMsg(env, s, origin, { ...j, status: 'confirmed' });
  if (to === 'done') await tellCustomer(env, s, j, 'done', `All finished: ${j.ref}`, j.owing_cents > 0
    ? `The job’s finished. There’s ${money(j.owing_cents)} left to pay, and your invoice is here:\n${origin}/job/${j.token}`
    : `The job’s finished and fully paid. Your invoice is here:\n${origin}/job/${j.token}`);
  if (to === 'cancelled') await tellCustomer(env, s, j, 'cancel', `Booking cancelled: ${j.ref}`, `Your booking for ${when(j)} has been cancelled.${j.paid_cents > 0 ? ` You’ve paid ${money(j.paid_cents)}, and I’ll be in touch about that.` : ''}`);
}

export async function checkFree(db, date, start, dur, ignore = 0) {
  if (!date) return;
  const hit = await db.prepare(`SELECT ref FROM jobs WHERE id<>? AND date=? AND ?<start_min+dur_min AND start_min<?+? AND ${BUSY}`).bind(ignore, date, start, start, dur, now()).first();
  if (hit) throw new Oops(`That overlaps with ${hit.ref}.`, 409);
}

const readItems = (list) => {
  if (!Array.isArray(list) || !list.length || list.length > 40) throw new Oops('Add at least one line to the job.');
  return list.map((i) => ({ name: text(i.name, 200, 'The line description'), qty: int(i.qty, 1, 999, 'Quantity'), unit_cents: int(i.unit_cents, -5000000, 5000000, 'Price in cents') }));
};
const readWhen = (i) => {
  if (!i.date) return { date: null, start: null, dur: int(i.dur_min ?? 120, 15, 1440, 'Length in minutes') };
  if (!isDate(i.date)) throw new Oops('That date doesn’t look right.');
  return { date: i.date, start: int(i.start_min, 0, 1425, 'Start time'), dur: int(i.dur_min, 15, 1440, 'Length in minutes') };
};

// Craig's own quotes and phone bookings.
export async function deskJob(env, s, origin, i) {
  const db = env.DB, items = readItems(i.items), w = readWhen(i), test = s.live ? 0 : 1;
  const total = items.reduce((a, x) => a + x.qty * x.unit_cents, 0);
  if (total < 0) throw new Oops('The total can’t be below zero.');
  const status = i.status === 'confirmed' ? 'confirmed' : 'quoted';
  if (status === 'confirmed') await checkFree(db, w.date, w.start, w.dur);
  const c = i.customer_id ? await db.prepare('SELECT * FROM customers WHERE id=?').bind(i.customer_id).first() : readCustomer(i, false);
  if (!c) throw new Oops('That customer isn’t there.', 404);
  const cid = i.customer_id ? c.id : await saveCustomer(db, c, test), ref = await nextRef(db);
  const dep = Math.round((total * int(i.deposit_pct ?? s.booking.deposit_pct, 0, 100, 'Deposit')) / 100);
  const row = await db.prepare(`INSERT INTO jobs (ref,token,customer_id,status,date,start_min,dur_min,address,suburb,notes,total_cents,deposit_cents,gst,test,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) RETURNING id`)
    .bind(ref, token(), cid, status, w.date, w.start, w.dur, c.address, c.suburb, text(i.notes, 2000, 'Notes', false), total, dep, s.business.gst ? 1 : 0, test, now()).first();
  await db.batch([...addItems(db, row.id, items), event(db, row.id, status === 'quoted' ? 'Quote written' : 'Booked by Craig')]);
  const j = await getJob(db, 'id', row.id);
  if (status === 'quoted') await tellCustomer(env, s, j, 'quote', `Your quote: ${ref}`, `Here’s your quote for ${money(total)}. You can read it and accept it here:\n${origin}/job/${j.token}\n\nIt’s good for 30 days. Ring me if anything needs changing.`);
  else await confirmMsg(env, s, origin, j);
  return row.id;
}

export async function editJob(db, id, i) {
  const j = await getJob(db, 'id', id);
  if (!j) throw new Oops('That job isn’t there.', 404);
  const w = readWhen(i), items = readItems(i.items), total = items.reduce((a, x) => a + x.qty * x.unit_cents, 0);
  if (total < 0) throw new Oops('The total can’t be below zero.');
  if (!['cancelled', 'quoted'].includes(j.status)) await checkFree(db, w.date, w.start, w.dur, id);
  // Changing the price keeps the deposit at the same share of the total.
  const dep = j.total_cents ? Math.round((j.deposit_cents / j.total_cents) * total) : j.deposit_cents;
  let status = j.status;
  if (status === 'paid' && total > j.paid_cents) status = 'done';
  if (status === 'done' && total <= j.paid_cents) status = 'paid';
  await db.batch([
    db.prepare('UPDATE jobs SET date=?,start_min=?,dur_min=?,address=?,suburb=?,private_notes=?,total_cents=?,deposit_cents=?,status=?,clash=0 WHERE id=?')
      .bind(w.date, w.start, w.dur, text(i.address, 200, 'Address', false), text(i.suburb, 80, 'Suburb', false), text(i.private_notes, 4000, 'Private notes', false), total, dep, status, id),
    db.prepare('DELETE FROM job_items WHERE job_id=?').bind(id), ...addItems(db, id, items), event(db, id, 'Details changed'),
  ]);
}

export async function acceptQuote(env, s, origin, j) {
  if (j.status !== 'quoted') throw new Oops('This quote has already been dealt with.');
  if (today() > addDays(today(new Date(j.created_at)), 30)) throw new Oops('This quote is more than 30 days old. Ring me and I’ll refresh it.');
  await env.DB.batch([env.DB.prepare("UPDATE jobs SET status='requested' WHERE id=? AND status='quoted'").bind(j.id), event(env.DB, j.id, 'Customer accepted the quote')]);
  await tellCraig(env, s, origin, j.id, `Quote accepted: ${j.ref}`, `${j.name} accepted ${money(j.total_cents)}.`);
}

// Daily: tomorrow's reminders, 7-day quote follow-ups, lapsed holds.
export async function daily(env, s) {
  const db = env.DB, origin = env.SITE_URL || 'https://deluxepower.org', tomorrow = addDays(today(), 1);
  await db.prepare("UPDATE jobs SET status='cancelled' WHERE status='held' AND hold_until < ?").bind(new Date(Date.now() - 864e5).toISOString()).run();
  const [a, b] = await db.batch([
    db.prepare("SELECT id FROM jobs WHERE status='confirmed' AND date=? AND test=0").bind(tomorrow),
    db.prepare("SELECT id FROM jobs WHERE status='quoted' AND test=0 AND created_at BETWEEN ? AND ?").bind(new Date(Date.now() - 9 * 864e5).toISOString(), new Date(Date.now() - 7 * 864e5).toISOString()),
  ]);
  for (const { id } of a.results) {
    const j = await getJob(db, 'id', id);
    await tellCustomer(env, s, j, `remind-${tomorrow}`, `See you tomorrow: ${j.ref}`, `I’ll see you tomorrow at ${niceTime(j.start_min)}. If anything’s changed, give me a ring.`);
  }
  for (const { id } of b.results) {
    const j = await getJob(db, 'id', id);
    await tellCustomer(env, s, j, 'chase', `Your quote: ${j.ref}`, `Just checking you got the quote I sent last week. Happy to answer questions or change what’s in it:\n${origin}/job/${j.token}`);
  }
}
