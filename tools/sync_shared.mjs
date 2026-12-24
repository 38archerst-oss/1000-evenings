// Copies shared sources to the server functions, so the app, the weekly report and the coach always agree:
//   app/src/lib/glucoseMetrics.ts  → supabase/staging/functions/_shared/glucose_metrics.ts
//   tools/cgm/coach_knowledge.md   → supabase/staging/functions/_shared/coach_knowledge.ts
//   docs/app-help.md               → supabase/staging/functions/_shared/app_help.ts
//   node tools/sync_shared.mjs          write the copies
//   node tools/sync_shared.mjs --check  fail if a copy is out of date (run by `npm run test:metrics` in app/)
import {readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url));
const fns = `${root}supabase/staging/functions/_shared/`;
const copies = [
  {out: `${fns}glucose_metrics.ts`, want: () => '// COPIED by tools/sync_shared.mjs from app/src/lib/glucoseMetrics.ts. Edit that file, then run the script.\n' + readFileSync(`${root}app/src/lib/glucoseMetrics.ts`, 'utf8')},
  {out: `${fns}coach_knowledge.ts`, want: () => '// COPIED by tools/sync_shared.mjs from tools/cgm/coach_knowledge.md. Edit that file, then run the script.\nexport const COACH_KNOWLEDGE = `' +
    readFileSync(`${root}tools/cgm/coach_knowledge.md`, 'utf8').replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${') + '`;\n'},
  {out: `${fns}app_help.ts`, want: () => '// COPIED by tools/sync_shared.mjs from docs/app-help.md. Edit that file, then run the script.\nexport const APP_HELP = `' +
    readFileSync(`${root}docs/app-help.md`, 'utf8').replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${') + '`;\n'},
];
let stale = 0;
for (const c of copies) {
  const want = c.want();
  if (process.argv.includes('--check')) {
    let have = ''; try { have = readFileSync(c.out, 'utf8'); } catch { /* missing */ }
    if (have !== want) { console.log(`FAIL ${c.out.replace(root, '')} is out of date: run node tools/sync_shared.mjs`); stale++; }
    else console.log(`ok ${c.out.replace(root, '')} is up to date`);
  } else { writeFileSync(c.out, want); console.log('wrote', c.out.replace(root, '')); }
}
process.exit(stale ? 1 : 0);
