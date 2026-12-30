import { imageKeys } from '../editor/document.js'
import { discardImage } from './imageStorage.js'

const historyLock = 'monerkhata.picture-history'

export function protectPictures() {
  if (!navigator.locks) return
  let release
  const active = new Promise((resolve) => {
    release = resolve
  })
  navigator.locks
    .request(historyLock, { mode: 'shared' }, () => active)
    .catch(() => {})
  return release
}

export function orphanedPictures(removed, remaining) {
  const candidates = new Set()
  for (const n of removed) imageKeys(n.doc, candidates)
  for (const n of remaining)
    for (const key of imageKeys(n.doc)) candidates.delete(key)
  return [...candidates].filter((key) => key.startsWith('local:'))
}

// Notes and blobs cannot commit atomically. Only prune after the note commit,
// with a fresh inventory and no other editor or retained draft using history.
export async function prunePictures(removed, readRemaining, scope) {
  if (!globalThis.window?.navigator.locks) return
  try {
    await navigator.locks.request(
      historyLock,
      { ifAvailable: true },
      async (lock) => {
        if (!lock) return
        const remaining = readRemaining()
        if (!remaining) return
        await Promise.all(
          orphanedPictures(removed, remaining).map((id) =>
            discardImage(id, scope),
          ),
        )
      },
    )
  } catch {
    // A missing lock, storage failure or unknown owner means we keep the blob.
  }
}
