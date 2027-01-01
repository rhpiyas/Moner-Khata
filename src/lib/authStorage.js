// The SDK broadcasts the entire session on its storageKey, even with custom
// storage. Give each page its own channel. Only shared storage changes travel
// between tabs, and peers re-read their own session through the SDK.
export function createAuthStorage(url, browser = globalThis) {
  const project = 'sb-' + new URL(url).hostname.split('.')[0] + '-auth-token'
  const channel = crypto.getRandomValues(new Uint32Array(4)).join('-')
  const storageKey = project + '-' + channel
  let shared, tab
  try {
    shared = browser.localStorage
    tab = browser.sessionStorage
    shared.getItem(project)
    tab.getItem(project)
  } catch {
    // Let the SDK use its in-memory store if the browser denies Web Storage.
    // Never make an unchecked login persistent as a fallback.
    return null
  }
  const isolated = project + '-tab-only'
  let attempt

  function tabSession() {
    return tab.getItem(project) !== null
  }

  function tabOnly() {
    return tabSession() || tab.getItem(isolated) !== null
  }

  // Keep the SDK's original project namespace for existing sessions and PKCE.
  const persistentKey = (key) => project + key.slice(storageKey.length)
  const storage = {
    getItem(key) {
      if (key !== storageKey) return shared.getItem(persistentKey(key))
      return (tabOnly() ? tab : shared).getItem(project)
    },
    setItem(key, value) {
      if (key !== storageKey) return shared.setItem(persistentKey(key), value)
      if (attempt) {
        // A peer can commit before its queued storage event reaches this tab.
        const peerSignedIn = !attempt.hadShared && shared.getItem(project) !== null
        if (!attempt.current() || attempt.cancelled || peerSignedIn)
          throw new Error('Login superseded')
      }
      const temporary = attempt ? !attempt.remember : tabSession()
      if (temporary) {
        // An isolated tab does not own a peer's remembered session.
        const replaceShared = attempt?.hadShared && !tabOnly()
        tab.setItem(project, value)
        if (replaceShared) shared.removeItem(project)
      } else {
        shared.setItem(project, value)
        tab.removeItem(project)
        tab.removeItem(isolated)
      }
    },
    removeItem(key) {
      if (key !== storageKey) return shared.removeItem(persistentKey(key))
      if (tabOnly()) {
        // A different account may have signed in elsewhere while this tab
        // was isolated. Do not restore it on reload after a local logout.
        if (shared.getItem(project) !== null) tab.setItem(isolated, '1')
        tab.removeItem(project)
      } else shared.removeItem(project)
    },
  }

  async function withPersistence(remember, current, request) {
    attempt = { remember, current, hadShared: shared.getItem(project) !== null }
    try {
      return await request()
    } finally {
      attempt = undefined
    }
  }

  function subscribe(onChange) {
    function changed(event) {
      if (event.storageArea !== shared) return
      if (event.key !== project && event.key !== null) return
      if (tabOnly()) return
      if (attempt) attempt.cancelled = true
      onChange(shared.getItem(project) !== null)
    }
    browser.addEventListener('storage', changed)
    return () => browser.removeEventListener('storage', changed)
  }

  return { storageKey, storage, withPersistence, subscribe }
}
