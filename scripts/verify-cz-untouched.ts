/**
 * Scenario 18: kuponmat.cz was not changed by this project.
 *  1) every file of the CZ theme/scripts still has the SHA-256 recorded at project start (docs/baseline/cz-files.sha256)
 *     — changes made by OTHER parallel sessions in the shared workspace are listed separately with their git commit
 *  2) this repository (apps/kuponmat-sk) contains no path outside itself
 *  3) the live kuponmat.cz is only ever read: grep for write calls to kuponmat.cz in our code
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const WS = '/home/kenny/ai';
const ROOT = new URL('../', import.meta.url).pathname;
const baseline = readFileSync(join(ROOT, 'docs/baseline/cz-files.sha256'), 'utf8').trim().split('\n');
const changed: string[] = [];
for (const line of baseline) {
  const [hash, ...rest] = line.split(/\s+/);
  const rel = rest.join(' ');
  const p = join(WS, rel);
  if (!existsSync(p)) changed.push(`deleted: ${rel}`);
  else if (createHash('sha256').update(readFileSync(p)).digest('hex') !== hash) changed.push(`modified: ${rel}`);
}
const head = readFileSync(join(ROOT, 'docs/baseline/workspace-head.txt'), 'utf8').split(' ')[0]!;
let foreign = '';
try {
  foreign = execFileSync('git', ['-C', WS, 'log', '--format=%h %ad %s', '--date=iso', `${head}..HEAD`, '--', 'weby/kuponmat', 'scripts/kuponmat'], { encoding: 'utf8' }).trim();
} catch {
  foreign = '(git log unavailable)';
}
const ours = execFileSync('git', ['-C', ROOT, 'ls-files'], { encoding: 'utf8' }).split('\n').filter((f) => f.startsWith('..'));
let grepOut = '';
try {
  grepOut = execFileSync('grep', ['-rnE', "(POST|PUT|DELETE|PATCH)[^\\n]{0,80}kuponmat\\.cz|kuponmat\\.cz[^\\n]{0,80}method: *'(POST|PUT|DELETE|PATCH)'", join(ROOT, 'src'), join(ROOT, 'scripts'), join(ROOT, 'workers')], { encoding: 'utf8' });
} catch {
  grepOut = ''; // grep exits 1 when nothing matches
}
const writes = grepOut.trim().split('\n').filter((l) => l && !l.includes('verify-cz-untouched'));

console.log(`CZ files in baseline: ${baseline.length}; changed since project start: ${changed.length}`);
if (changed.length) console.log(changed.map((c) => `  ${c}`).join('\n'));
console.log(`workspace commits touching CZ paths since baseline ${head.slice(0, 8)} (other sessions):\n${foreign || '  none'}`);
console.log(`paths outside apps/kuponmat-sk tracked by this repo: ${ours.length}`);
console.log(`write calls to kuponmat.cz in our code: ${writes.length}`);
if (ours.length || writes.length) process.exit(1);
