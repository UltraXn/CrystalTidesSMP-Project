/**
 * 🧬 CrystalTides Monorepo — Master Mutation Testing Orchestrator
 *
 * Coordinates and executes the incremental Stryker mutation testing pipelines
 * across the 3 designated applications:
 *   1. apps/web-server
 *   2. apps/launcher-lite
 *   3. apps/web-client
 *
 * Usage:
 *   node scripts/mutation_master_orchestrator.mjs --status    # Global pipeline status dashboard
 *   node scripts/mutation_master_orchestrator.mjs --dry-run   # Global execution plan
 *   node scripts/mutation_master_orchestrator.mjs --run       # Run all pending targets sequentially
 */

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const TSX_CLI = resolve(ROOT, 'node_modules', 'tsx', 'dist', 'cli.mjs');

const STATE_WEB_SERVER = resolve(ROOT, 'apps', 'web-server', 'reports', 'mutation', 'pipeline-state.json');
const STATE_LAUNCHER_LITE = resolve(ROOT, 'apps', 'launcher-lite', 'reports', 'mutation', 'pipeline-state.json');
const STATE_WEB_CLIENT = resolve(ROOT, 'apps', 'web-client', 'reports', 'mutation', 'pipeline-state.json');

const TARGETS = [
  {
    id: 'web-server',
    name: 'apps/web-server',
    packageDir: resolve(ROOT, 'apps', 'web-server'),
    orchestratorScript: resolve(ROOT, 'apps', 'web-server', 'scripts', 'stryker-orchestrator.ts'),
  },
  {
    id: 'launcher-lite',
    name: 'apps/launcher-lite',
    packageDir: resolve(ROOT, 'apps', 'launcher-lite'),
    orchestratorScript: resolve(ROOT, 'apps', 'launcher-lite', 'scripts', 'stryker-orchestrator.ts'),
  },
  {
    id: 'web-client',
    name: 'apps/web-client',
    packageDir: resolve(ROOT, 'apps', 'web-client'),
    orchestratorScript: resolve(ROOT, 'apps', 'web-client', 'scripts', 'stryker-orchestrator.ts'),
  },
];

/* eslint-disable security/detect-non-literal-fs-filename */

// Static mapping of verified state files to satisfy path-traversal analyzers
const STATE_FILES = Object.freeze({
  'web-server': STATE_WEB_SERVER,
  'launcher-lite': STATE_LAUNCHER_LITE,
  'web-client': STATE_WEB_CLIENT,
});

function readTargetState(targetId) {
  try {
    const targetPath = STATE_FILES[targetId];
    if (targetPath && existsSync(targetPath)) {
      return JSON.parse(readFileSync(targetPath, 'utf-8'));
    }
  } catch {
    return null;
  }
  return null;
}

function printGlobalStatus() {
  console.log('\n╔══════════════════════════════════════════════════════════════════════╗');
  console.log('║       🧬 CrystalTides Monorepo — Master Mutation Status Dashboard    ║');
  console.log('╚══════════════════════════════════════════════════════════════════════╝\n');

  let totalAll = 0;
  let completedAll = 0;
  let failedAll = 0;
  let pendingAll = 0;

  for (const target of TARGETS) {
    const state = readTargetState(target.id);
    const items = state?.modules || state?.components || [];
    const total = state?.totalModules || state?.totalComponents || items.length;
    const completed = items.filter((m) => m.status === 'completed');
    const failed = items.filter((m) => m.status === 'failed');
    const pending = items.filter((m) => m.status === 'pending');
    const inProgress = items.filter((m) => m.status === 'in_progress');

    totalAll += total;
    completedAll += completed.length;
    failedAll += failed.length;
    pendingAll += pending.length;

    console.log(`📦 ${target.name} (${items.length > 0 ? `${completed.length}/${total} completados` : 'Sin iniciar'})`);
    console.log(`   ├─ Completados: ${completed.length} ✅`);
    console.log(`   ├─ En progreso: ${inProgress.length} 🔄`);
    console.log(`   ├─ Fallidos:    ${failed.length} ❌`);
    console.log(`   └─ Pendientes:  ${pending.length} ⏳`);

    if (completed.length > 0) {
      for (const m of completed) {
        const score = m.score !== undefined ? `${m.score}%` : 'N/A';
        console.log(`      • ${m.name.padEnd(28)} score: ${score.padStart(4)} | killed: ${m.killed ?? 0} | survived: ${m.survived ?? 0}`);
      }
    }
    console.log();
  }

  console.log('────────────────────────────────────────────────────────────────────────');
  console.log(`Total Monorepo: ${completedAll}/${totalAll} módulos completados (${totalAll > 0 ? Math.round((completedAll / totalAll) * 100) : 0}%)\n`);
}

function runSequentialPipeline() {
  console.log('🚀 Iniciando ejecución secuencial de los 3 pipelines de mutación...\n');

  for (const target of TARGETS) {
    console.log(`\n========================================================================`);
    console.log(`🎯 Iniciando Target: ${target.name}`);
    console.log(`========================================================================\n`);

    try {
      execFileSync(process.execPath, [TSX_CLI, target.orchestratorScript, '--resume'], {
        cwd: target.packageDir,
        stdio: 'inherit',
      });
      console.log(`\n✅ ${target.name} completado exitosamente.`);
    } catch (err) {
      console.error(`\n⚠️ ${target.name} finalizó o fue interrumpido:`, err.message);
    }
  }

  console.log('\n🏁 Ejecución de los 3 targets finalizada.');
  printGlobalStatus();
}

function main() {
  const args = new Set(process.argv.slice(2));

  if (args.has('--run')) {
    runSequentialPipeline();
  } else if (args.has('--dry-run')) {
    console.log('🔍 Plan global de mutación:');
    for (const target of TARGETS) {
      console.log(`\n• Target: ${target.name}`);
      try {
        execFileSync(process.execPath, [TSX_CLI, target.orchestratorScript, '--dry-run'], {
          cwd: target.packageDir,
          stdio: 'inherit',
        });
      } catch (err) {
        console.error(`Error en dry-run para ${target.name}:`, err.message);
      }
    }
  } else {
    printGlobalStatus();
  }
}

main();
