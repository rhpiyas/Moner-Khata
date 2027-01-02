import process from 'node:process'
import { execFileSync } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { loadEnv } from 'vite'
import { collect } from './credentials.mjs'
import { run } from './suite.mjs'
import { directory, writeReport } from './report.mjs'

async function main() {
  const controller = new globalThis.AbortController()
  const stop = () => controller.abort()
  for (const name of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(name, stop)
  const progress = text => process.stdout.write(text + '\n')
  // SDK internal diagnostics can contain request details. This process emits fixed labels only.
  for (const key of ['warn', 'log', 'error', 'info', 'debug']) globalThis.console[key] = () => {}
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
  const branch = git('branch', '--show-current')
  if (branch !== 'backend/row-level-security' || process.env.NODE_TLS_REJECT_UNAUTHORIZED === '0' ||
      process.env.NODE_USE_ENV_PROXY === '1' || process.execArgv.includes('--use-env-proxy')) {
    throw new Error('Unsafe execution environment')
  }
  await mkdir(directory, { recursive: true, mode: 0o700 })
  const status = directory + '/status.txt'
  await writeFile(status, 'STARTING\n')
  const report = await run({
    env: loadEnv('production', process.cwd(), ['VITE_SUPABASE_']),
    prepare: run => writeFile(status, 'RUNNING ' + run + '\n'),
    prompt: collect, signal: controller.signal, progress,
    git: branch + ' ' + git('rev-parse', 'HEAD'),
  })
  await writeReport(report)
  await writeFile(status, 'FINISHED ' + report.exit + '\n')
  progress(report.summary)
  progress(directory + '/live-rls-report.md')
  process.exitCode = report.exit
}

if (import.meta.main) {
  main().catch(() => {
    process.stderr.write('Live runner unavailable. Check terminal, branch, environment and report directory.\n')
    process.exitCode = 4
  })
}
