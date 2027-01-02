import { mkdir, rename, writeFile } from 'node:fs/promises'
import { randomBytes } from 'node:crypto'
import { Outcome } from './assertions.mjs'

export const directory = 'tmp/security/phase-8.10'

export function context(signal) {
  const results = []
  const started = Date.now()
  const run = randomBytes(16).toString('hex')
  function record(description, expected, actual, result, severity = 'none') {
    results.push({ id: 'RLS-' + (results.length + 1), description, expected, actual, result, severity })
  }
  return {
    run, registry: new Set(), results,
    skip(name, reason) { record(name, 'Excluded by safety scope', reason, 'SKIPPED') },
    async check(description, expected, action, finalizing = false) {
      try {
        if (!finalizing && signal.aborted) throw new Outcome('BLOCKED', 'Interrupted')
        const value = await action()
        // Only allow known denial labels, never stringify client results or caught errors.
        const actual = ['Zero rows', 'Privilege rejection (42501)', 'RLS rejection (42501)'].includes(value)
          ? value : 'Verified'
        record(description, expected, actual, 'PASS')
        return value
      } catch (error) {
        const issue = error instanceof Outcome ? error :
          new Outcome('INCONCLUSIVE', signal.aborted ? 'Interrupted' : 'Request or execution interrupted')
        record(description, expected, issue.message, issue.result, issue.severity)
        if (!finalizing) throw issue
      }
    },
    finish(git, complete, cleanup, sessions) {
      const counts = { PASS: 0, FAIL: 0, SKIPPED: 0, BLOCKED: 0, INCONCLUSIVE: 0 }
      for (const row of results) counts[row.result]++
      const exit = !cleanup || !sessions ? 3 : counts.FAIL ? 1 : counts.BLOCKED ? 2 :
        !complete || counts.INCONCLUSIVE || signal.aborted ? 4 : 0
      const readiness = exit ? 'BLOCKED' : 'READY WITH LIMITATIONS'
      return {
        run, git, project: 'moner-kotha / production', started: new Date(started).toISOString(),
        durationMs: Date.now() - started, total: results.length, counts, complete, cleanup, sessions,
        exit, readiness, results,
        limitations: 'Existing accounts only. No fresh signup, permanent account creation/deletion, anonymous inserts or actual ownership transfer. Column rejection does not independently exercise UPDATE WITH CHECK.',
        summary: 'সফল ' + counts.PASS + ', ব্যর্থ ' + counts.FAIL + ', বাদ ' + counts.SKIPPED +
          ', বাধাগ্রস্ত ' + counts.BLOCKED + ', অনির্ণীত ' + counts.INCONCLUSIVE +
          '। ' + (exit ? 'যাচাই অসম্পূর্ণ।' : 'অনুমোদিত পরীক্ষা শেষ। নতুন সাইনআপ যাচাই বাকি।'),
      }
    },
  }
}

export async function writeReport(report, dir = directory) {
  await mkdir(dir, { recursive: true, mode: 0o700 })
  const lines = ['# MonerKhata live authorization', '', report.summary, '',
    '## Phase 8.11 — ' + report.readiness, '', report.project, report.git, report.started,
    report.durationMs + ' ms', 'Run ' + report.run, 'Total checks ' + report.total,
    'Fixture cleanup confirmed or unnecessary — ' + report.cleanup,
    'Local session cleanup confirmed or unnecessary — ' + report.sessions,
    '', report.limitations, '', '| ID | Check | Expected | Actual | Result | Severity |',
    '|---|---|---|---|---|---|',
    ...report.results.map(row => '| ' + Object.values(row).join(' | ') + ' |')]
  if (!report.cleanup) lines.push('', 'Review only the exact run markers with the owner. Never purge by prefix.')
  for (const [ext, body] of [['md', lines.join('\n')], ['json', JSON.stringify(report, null, 2)]]) {
    const path = dir + '/live-rls-report.' + ext
    const temp = path + '.' + report.run
    await writeFile(temp, body + '\n', { flag: 'wx', mode: 0o600 })
    await rename(temp, path)
  }
}
