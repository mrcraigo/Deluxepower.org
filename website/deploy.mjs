// Puts the site on Cloudflare. Safe to run again after changes: it never wipes the database.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
const env = { ...process.env };
const wr = (args, { grab = false, input } = {}) => {
  const r = spawnSync('npx', ['wrangler', ...args], { env, input, encoding: 'utf8', stdio: [input ? 'pipe' : 'inherit', grab ? 'pipe' : 'inherit', 'inherit'] });
  if (r.status !== 0 && !grab) { console.error(`\nStopped at: wrangler ${args.slice(0, 3).join(' ')}. Nothing after this step was done.`); process.exit(1); }
  return r;
};
const grabJson = (args) => { const r = wr(args, { grab: true }), i = (r.stdout || '').search(/[[{]/); try { return i < 0 ? null : JSON.parse(r.stdout.slice(i)); } catch { return null; } };
let me = grabJson(['whoami', '--json']);
if (!me?.loggedIn) { console.log('Your browser will open so you can sign in to Cloudflare.'); wr(['login']); me = grabJson(['whoami', '--json']); }
const accounts = me?.accounts || [];
if (!accounts.length) { console.error('Could not see a Cloudflare account on that sign-in.'); process.exit(1); }
let pick = accounts[0];
const rl = createInterface({ input: process.stdin, output: process.stdout });
console.log(`\nSigned in as ${me.email || 'Cloudflare user'}.`);
if (accounts.length > 1) {
  accounts.forEach((a, i) => console.log(`  ${i + 1}. ${a.name}`));
  pick = accounts[Number(await rl.question('Which account should the site go in? Type the number: ')) - 1];
}
if (!pick || !/^y/i.test(await rl.question(`Put the site in "${pick.name}"? (y/n) `))) { console.log('Stopped. Nothing changed.'); process.exit(0); }
rl.close();
env.CLOUDFLARE_ACCOUNT_ID = pick.id;
const find = () => { const l = grabJson(['d1', 'list', '--json']); if (!Array.isArray(l)) { console.error('Could not read the list of databases.'); process.exit(1); } return l.find((d) => d.name === 'deluxe-power'); };
let db = find();
if (!db) { wr(['d1', 'create', 'deluxe-power', '--location', 'oc'], { grab: true }); db = find(); }
if (!db) { console.error('The database was not created.'); process.exit(1); }
const f = 'wrangler.jsonc';
writeFileSync(f, readFileSync(f, 'utf8').replace(/("database_id": ")[^"]*"/, `$1${db.uuid}"`));
env.CI = '1';
wr(['d1', 'migrations', 'apply', 'DB', '--remote']);
wr(['deploy']);
const code = randomBytes(6).toString('hex');
wr(['secret', 'put', 'SETUP_CODE'], { input: code });
console.log(`\nDone. Open the workers.dev address above with /desk on the end.\nFirst time only, your setup code is:  ${code}\n`);
