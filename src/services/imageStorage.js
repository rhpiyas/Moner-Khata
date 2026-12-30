export const maxImageBytes = 5 * 1024 * 1024
function checkSize(width, height) {
  if (
    !width ||
    !height ||
    Math.max(width, height) > 16384 ||
    width * height > 40000000
  )
    throw Error(
      'Choose an image up to 40 megapixels and 16,384 pixels per side.',
    )
}

const formats = ['image/jpeg', 'image/png', 'image/webp']

function transact(mode, operation) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('monerkhata.images', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('pictures')
    request.onerror = () => reject(request.error)
    let blocked = false
    request.onblocked = () => {
      blocked = true
      reject(Error('Close other tabs and try again.'))
    }
    request.onsuccess = () => {
      const db = request.result
      try {
        if (blocked) return
        const tx = db.transaction('pictures', mode)
        const result = operation(tx.objectStore('pictures'))
        tx.oncomplete = () => resolve(result.result)
        tx.onabort = () => reject(tx.error)
      } catch (error) {
        reject(error)
      } finally {
        db.close()
      }
    }
  })
}

export async function decodeImage(file) {
  if (!file?.size) throw Error('Choose a non-empty image file.')
  if (!formats.includes(file.type))
    throw Error('Choose a JPEG, PNG or WebP image.')
  if (file.size > maxImageBytes) throw Error('Choose an image up to 5 MB.')
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const magic = String.fromCharCode(...header)
  const format = magic.startsWith('\xff\xd8\xff')
    ? formats[0]
    : magic.startsWith('\x89PNG')
      ? formats[1]
      : magic.startsWith('RIFF') && magic.endsWith('WEBP')
        ? formats[2]
        : null
  if (format !== file.type) throw Error('The image format is invalid.')
  if (format === 'image/png' && file.size >= 24) {
    const header = new DataView(await file.slice(16, 24).arrayBuffer())
    checkSize(header.getUint32(0), header.getUint32(4))
  }
  let bitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw Error('This image could not be decoded.')
  }
  try {
    checkSize(bitmap.width, bitmap.height)
    return bitmap
  } catch (error) {
    bitmap.close()
    throw error
  }
}
export async function storeAvatar(blob, scope = '') {
  const key = 'avatar:' + crypto.randomUUID()
  await transact('readwrite', (store) => store.add(blob, scope + key))
  return key
}
export async function storeImage(file, scope = '') {
  const bitmap = await decodeImage(file)
  const { width, height } = bitmap
  bitmap.close()
  const attrs = {
    src: 'local:' + crypto.randomUUID(),
    width,
    height,
    alt: '',
    alignment: 'center',
  }
  try {
    await transact('readwrite', (store) => store.add(file, scope + attrs.src))
    return attrs
  } catch (error) {
    const message =
      error?.name === 'QuotaExceededError'
        ? 'Not enough device space to store this image.'
        : 'Could not store image. Check device space and permissions.'
    throw Object.assign(Error(message), { retryable: true })
  }
}

// Concurrent previews may share a read, but each owns its own revocable URL.
const reads = new Map()
export async function loadImage(id, scope = '') {
  const key = scope + id
  if (!reads.has(key))
    reads.set(
      key,
      transact('readonly', (store) => store.get(key)).finally(() =>
        reads.delete(key),
      ),
    )
  const file = await reads.get(key)
  if (!file || !formats.includes(file.type)) throw Error('Missing image')
  return URL.createObjectURL(file)
}

export function discardImage(id, scope = '') {
  return transact('readwrite', (store) => store.delete(scope + id)).catch(
    () => {
      // Best effort only. A cleanup failure must not block saving a note.
    },
  )
}
