import assert from 'node:assert/strict'
import test from 'node:test'
import { createAuthStorage } from '../src/lib/authStorage.js'

const url = 'https://project.example.test'
const key = 'sb-project-auth-token'
function memory() {
  const values = new Map()
  return {
    setItem: (name, value) => values.set(name, value),
    getItem: (name) => values.get(name) ?? null,
    removeItem: (name) => values.delete(name),
  }
}

function setup(shared = memory()) {
  const listeners = new Set()
  const browser = {
    localStorage: shared,
    sessionStorage: memory(),
    addEventListener: (_, fn) => listeners.add(fn),
    removeEventListener: (_, fn) => listeners.delete(fn),
  }
  function page() {
    const adapter = createAuthStorage(url, browser)
    const { storage, storageKey } = adapter
    return {
      ...adapter,
      read: () => storage.getItem(storageKey),
      write: (value) => storage.setItem(storageKey, value),
      logout: () => storage.removeItem(storageKey),
    }
  }
  return {
    page, shared, tab: browser.sessionStorage,
    notify: () => listeners.forEach((fn) => fn({ storageArea: shared, key })),
  }
}

test('tab login replaces stale persistence, refreshes in place and isolates logout', async () => {
  const { page, shared, tab } = setup()
  shared.setItem(key, 'old')
  const first = page()
  await first.withPersistence(false, () => true, () => first.write('tab'))
  assert.equal(shared.getItem(key), null)
  assert.equal(tab.getItem(key), 'tab')
  const restored = page()
  assert.notEqual(restored.storageKey, first.storageKey)
  assert.equal(restored.read(), 'tab')
  restored.write('refreshed')
  assert.equal(shared.getItem(key), null)
  const peer = setup(shared).page()
  assert.equal(peer.read(), null)
  peer.write('another account')
  assert.equal(restored.read(), 'refreshed')
  restored.logout()
  assert.equal(page().read(), null)
  assert.equal(peer.read(), 'another account')
})

test('remembered login and default SDK writes share one project key, including logout', async () => {
  const { page, shared, tab } = setup()
  const first = page()
  const peer = setup(shared)
  const changes = []
  const stop = peer.page().subscribe((present) => changes.push(present))
  await first.withPersistence(true, () => true, () => first.write('shared'))
  peer.notify()
  assert.equal(tab.getItem(key), null)
  assert.equal(peer.page().read(), 'shared')
  const restored = page()
  restored.write('refreshed')
  assert.equal(shared.getItem(key), 'refreshed')
  shared.setItem('unrelated', 'keep')
  restored.logout()
  peer.notify()
  stop()
  peer.notify()
  assert.equal(peer.page().read(), null)
  assert.deepEqual(changes, [true, false])
  assert.equal(shared.getItem('unrelated'), 'keep')
})

test('failed or superseded login cannot leak its mode into signup or Google PKCE', async () => {
  const { page, shared, tab } = setup()
  const first = page()
  await assert.rejects(first.withPersistence(false, () => false, () => first.write('stale')))
  assert.equal(first.read(), null)
  await assert.rejects(first.withPersistence(false, () => true, async () => { throw Error() }))
  const suffix = '-flow-example-code-verifier'
  first.storage.setItem(first.storageKey + suffix, 'verifier')
  const callback = page()
  assert.equal(callback.storage.getItem(callback.storageKey + suffix), 'verifier')
  callback.storage.removeItem(callback.storageKey + suffix)
  assert.equal(shared.getItem(key + suffix), null)
  first.write('signup')
  assert.equal(shared.getItem(key), 'signup')
  assert.equal(tab.getItem(key), null)
})

test('blocked Web Storage selects SDK memory instead of persistent fallback', () => {
  const blocked = {
    getItem() { throw new Error('blocked') },
  }
  for (const name of ['localStorage', 'sessionStorage']) {
    const browser = { localStorage: memory(), sessionStorage: memory(), [name]: blocked }
    assert.equal(createAuthStorage(url, browser), null)
  }
})

test('a competing shared sign-in supersedes an unfinished password request', async () => {
  const { page, notify, shared } = setup()
  const first = page()
  const stop = first.subscribe(() => {})
  await assert.rejects(first.withPersistence(false, () => true, () => {
    shared.setItem(key, 'other')
    notify()
    first.write('stale')
  }), /superseded/)
  assert.equal(first.read(), 'other')
  stop()
})

test('logging back into an isolated tab leaves the other account signed in', async () => {
  const { page, shared } = setup()
  const first = page()
  await first.withPersistence(false, () => true, () => first.write('first'))
  const peer = setup(shared).page()
  peer.write('other')
  first.logout()
  const next = page()
  await next.withPersistence(false, () => true, () => next.write('second'))
  assert.equal(peer.read(), 'other')
  next.logout()
  assert.equal(page().read(), null)
})

test('a peer login wins even before its storage event reaches a pending login', async () => {
  const { page, shared } = setup()
  const first = page()
  await assert.rejects(first.withPersistence(false, () => true, () => {
    shared.setItem(key, 'another')
    first.write('late')
  }), /superseded/)
  assert.equal(first.read(), 'another')
})

test('storage access revoked after startup requests an SDK recheck without throwing', () => {
  const { page, shared, notify } = setup()
  const changes = []
  const stop = page().subscribe((recheck) => changes.push(recheck))
  shared.getItem = () => { throw new Error('blocked') }
  notify()
  stop()
  assert.deepEqual(changes, [true])
})

test('numeric recovery leaves existing Google PKCE slots and login storage intact', async () => {
  const { page } = setup()
  const { storage, storageKey, withRecoveryRequest, write, read } = page()
  write('other login')
  for (const suffix of ['-code-verifier', '-flows-code-verifier', '-flow-id-code-verifier']) {
    const key = storageKey + suffix
    storage.setItem(key, 'google')
    await assert.rejects(withRecoveryRequest(async () => {
      assert.equal(storage.getItem(key), null)
      storage.setItem(key, 'recovery')
      assert.equal(storage.getItem(key), 'recovery')
      storage.removeItem(key)
      assert.equal(storage.getItem(key), null)
      throw Error('interrupted')
    }), /interrupted/)
    assert.equal(storage.getItem(key), 'google')
    assert.equal(read(), 'other login')
  }
})
