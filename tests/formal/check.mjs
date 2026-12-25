import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const tlaPackagePath = require.resolve('tla/package.json');
const tlaCli = resolve(dirname(tlaPackagePath), require(tlaPackagePath).bin.tla);
const modelsPath = fileURLToPath(new URL('.', import.meta.url));

const passingModels = [
  'GachaRewardDelivery',
  'GachaProviderDelivery',
  'GachaRollRetry',
  'GachaBenefit',
  'PollVoting',
  'KofiAlert',
];
const counterexamples = [
  {
    model: 'GachaRewardDelivery',
    config: 'GachaRewardDeliveryReplay',
    invariant: 'CreditedAtMostOnce',
  },
  { model: 'GachaRollRetry', config: 'GachaRollRetryLegacy', invariant: 'OneChargeAndOneQueueRow' },
  { model: 'GachaRollRetry', config: 'GachaRollRetryLegacy', invariant: 'OneRewardCredit' },
  { model: 'GachaRollRetry', config: 'GachaRollRetryBridgeLegacy', invariant: 'NoLostReward' },
  { model: 'GachaBenefit', invariant: 'UnusedBenefitRecoverable' },
  {
    model: 'GachaBenefit',
    config: 'GachaBenefitCompensationLegacy',
    invariant: 'BenefitCommittedAtMostOnce',
  },
  { model: 'GachaBenefit', config: 'GachaBenefitLegacy', invariant: 'BenefitCommittedAtMostOnce' },
  { model: 'KofiAlert', invariant: 'RetryDoesNotLeaveDonationWithoutAlert' },
];

function check({ model, config, invariant }) {
  const args = ['-noGenerateSpecTE'];
  if (config) args.push('-config', `${config}.cfg`);
  if (invariant) args.push('-inv', invariant);
  args.push(`${model}.tla`);

  const result = spawnSync(process.execPath, [tlaCli, ...args], {
    cwd: modelsPath,
    encoding: 'utf8',
  });
  const output = result.stdout ?? '';
  const label = [config ?? model, invariant].filter(Boolean).join(' / ');

  if (!invariant && result.status === 0 && output.includes('Model checking completed.')) {
    const states = output.match(/^.*distinct states found.*$/m)?.[0];
    console.log(`PASS ${label}${states ? ` (${states.trim()})` : ''}`);
    return;
  }

  const violation = `Invariant ${invariant} is violated.`;
  const traceStart = output.indexOf(`Error: ${violation}`);
  if (invariant && result.status === 12 && traceStart >= 0) {
    console.log(`\nCOUNTEREXAMPLE ${label}\n${output.slice(traceStart).trimEnd()}`);
    return;
  }

  console.error(`FAIL ${label} (exit ${result.status ?? result.signal ?? 'unknown'})`);
  console.error(result.error ?? `${output}${result.stderr ?? ''}`);
  process.exitCode = 1;
}

for (const model of passingModels) check({ model });
if (process.argv.includes('--audit')) {
  for (const counterexample of counterexamples) check(counterexample);
}
