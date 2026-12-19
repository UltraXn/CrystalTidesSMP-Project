import { readFile } from 'node:fs/promises';
import { check, compile, formatValue } from 'tla';

// Give TypeScript a virtual POSIX path. The 0.0.21 CLI cannot resolve Windows
// drive letters, and these isolated models do not import application modules.
const source = await readFile(new URL('./universal-links.tla.ts', import.meta.url), 'utf8');
const fileName = '/universal-links.tla.ts';
const spec = await compile({ source, fileName, files: new Map([[fileName, source]]) });
const counts = spec.exportCounts;
if (!counts?.called || counts.called !== counts.functions) {
  throw new Error(`Incomplete model coverage: ${JSON.stringify(counts)}`);
}
const result = await check(spec);
console.log(
  `${result.status}: ${counts.called} exports, ${result.initialStates?.distinct ?? 0} initial states, ${result.distinctStates} distinct states`,
);
if (result.violation) {
  console.error(result.violation.name);
  for (const { label, state } of result.violation.trace) {
    console.error(label ?? 'Initial state');
    for (const [key, value] of Object.entries(state)) {
      console.error(`  ${key} = ${formatValue(value)}`);
    }
  }
}
if (result.failure) console.error(result.failure);
if (result.status !== 'success') process.exitCode = 1;
