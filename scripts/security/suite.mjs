import { clients, login, logout, verify } from './clients.mjs'
import { available, requireState } from './assertions.mjs'
import { distinctEmails } from './credentials.mjs'
import { accounts } from './accounts.mjs'
import { cleanup, create } from './fixtures.mjs'
import { exercise } from './notes.mjs'
import { context } from './report.mjs'

export async function run({ env, transport, prompt, signal, git, prepare, progress = () => {} }) {
  const ctx = context(signal)
  const { check, skip } = ctx
  let actors = []
  let credentials
  let complete = false
  let sessions = true
  skip('Fresh signup regression', 'Existing accounts only')
  skip('Profile and settings inserts, deletes and anonymous writes', 'Isolated coverage only')
  skip('Anonymous note insert', 'Avoid an unrecoverable row')
  try {
    actors = await check('Production target', 'Pinned HTTPS origin and publishable key',
      () => clients(env, transport))
    if (prepare) await check('Recovery marker', 'Run identifier recorded', () => prepare(ctx.run))
    const [a, b, anon] = actors
    await check('Credential input', 'Two distinct email addresses', async () => {
      credentials = await prompt(signal)
      available(distinctEmails(credentials), 'Invalid or duplicate account inputs')
    })
    progress('Authenticating')
    for (const [i, actor] of [a, b].entries()) {
      await check(actor.label + ' login', 'Confirmed user and matching session',
        () => login(actor, credentials[i]))
      credentials[i] = null
    }
    credentials = null
    await check('Session isolation', 'Distinct users and independent sessions', async () => {
      requireState(a.id !== b.id && a.token !== b.token, 'Duplicate identity or shared token', 'high')
      for (const actor of actors) await verify(actor)
    })
    progress('Verifying accounts')
    const pairs = [[a, b], [b, a]]
    for (const profile of [true, false]) {
      for (const [owner, other] of pairs) await accounts(ctx, owner, other, anon, profile)
    }
    progress('Verifying disposable notes')
    const fixtures = []
    for (const [i, owner] of [a, b].entries()) {
      fixtures.push(await check(owner.label + ' create', 'Owned UUID, defaults and readback',
        () => create(ctx, owner, owner, i ? 'B' : 'A')))
    }
    for (const [i, [owner, other]] of pairs.entries()) {
      await check(other.label + ' insert for ' + owner.label, 'RLS rejection and no marker',
        () => create(ctx, owner, other, i ? 'XB' : 'XA'))
      await exercise(ctx, fixtures[i], other, anon)
    }
    for (const actor of actors) {
      await check(actor.label + ' final identity', 'Original session isolation', () => verify(actor))
    }
    complete = true
  } catch {
    await check('Remaining workflow', 'All required groups completed',
      () => available(false, 'Stopped at first failed or unavailable check'), true)
  } finally {
    credentials = null
    progress('Cleaning up and closing test sessions')
    for (const fixture of [...ctx.registry]) {
      await check(fixture.owner.label + ' recovery', 'Confirmed removal', () => cleanup(fixture), true)
    }
    await check('Fixture registry', 'No unresolved inserts or notes',
      () => available(!ctx.registry.size, 'Manual review of exact run markers required'), true)
    for (const actor of actors.slice(0, 2)) {
      const done = await check(actor.label + ' local logout', 'No retained test session', async () => {
        await logout(actor)
        return true
      }, true)
      if (!done) sessions = false
    }
  }
  return ctx.finish(git, complete, !ctx.registry.size, sessions)
}
