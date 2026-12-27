const formats = ['image/jpeg', 'image/png', 'image/webp']

function transact(mode, operation) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('monerkhata.images', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('pictures')
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(Error('Close other tabs and try again.'))
    request.onsuccess = () => {
      const db = request.result
      const tx = db.transaction('pictures', mode)
      const result = operation(tx.objectStore('pictures'))
      tx.oncomplete = () => resolve(result.result)
      tx.onabort = () => reject(tx.error)
      db.close()
    }
  })
}

export async function storeImage(file) {
  if (!formats.includes(file.type))
    throw Error('Choose a JPEG, PNG or WebP image.')
  if (file.size > 5 * 1024 * 1024) throw Error('Choose an image up to 5 MB.')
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
  let bitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw Error('This image could not be decoded.')
  }
  const attrs = {
    src: 'local:' + crypto.randomUUID(),
    width: bitmap.width,
    height: bitmap.height,
    alt: file.name || 'Inserted image',
  }
  bitmap.close()
  try {
    await transact('readwrite', (store) => store.add(file, attrs.src))
    return attrs
  } catch {
    throw Error('Could not store image. Check device space and permissions.')
  }
}

export async function loadImage(id) {
  const file = await transact('readonly', (store) => store.get(id))
  if (!file || !formats.includes(file.type)) throw Error('Missing image')
  return URL.createObjectURL(file)
}

export function discardImage(id) {
  return transact('readwrite', (store) => store.delete(id)).catch(() => {
    // Best effort only. A cleanup failure must not block saving a note.
  })
}
