// Copies the app's pure glucose maths to the server functions, so Insights and the weekly report always agree.
//   node tools/sync_shared.mjs          write the copy
//   node tools/sync_shared.mjs --check  fail if the copy is out of date (run by `npm run test:metrics`)
import {readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url));
const src = `${root}app/src/lib/glucoseMetrics.ts`, out = `${root}supabase/staging/functions/_shared/glucose_metrics.ts`;
const want = '// COPIED by tools/sync_shared.mjs from app/src/lib/glucoseMetrics.ts. Edit that file, then run the script.\n' + readFileSync(src, 'utf8');
if (process.argv.includes('--check')) {
  let have = ''; try { have = readFileSync(out, 'utf8'); } catch { /* missing */ }
  if (have !== want) { console.log('FAIL server copy of glucoseMetrics.ts is out of date: run node tools/sync_shared.mjs'); process.exit(1); }
  console.log('ok server copy of glucoseMetrics.ts is up to date');
} else { writeFileSync(out, want); console.log('wrote', out); }
