import { storeAvatar, discardImage } from './imageStorage.js'
const segmenter = globalThis.Intl?.Segmenter && new Intl.Segmenter()
function first(word) {
  return segmenter
    ? segmenter.segment(word).containing(0)?.segment
    : [...word][0]
}
export function initials(name) {
  const words = name?.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}\u200d]*/gu)
  if (!words) return '?'
  return (
    first(words[0]) + (words.length > 1 ? first(words.at(-1)) : '')
  ).toUpperCase()
}
export function validateProfile({ name, bio }) {
  if (typeof name !== 'string' || !name.trim()) return 'Enter your full name.'
  if ([...name.trim()].length > 80)
    return 'Use up to 80 characters for your name.'
  if (typeof bio !== 'string' || bio.length > 250)
    return 'Use up to 250 characters for your bio.'
}
export function createProfile(identity, storage = () => localStorage) {
  const key = 'monerkhata.profile.v1.' + identity.id
  const fallback = { name: identity.name, bio: '', avatar: null }
  function read() {
    try {
      const raw = storage().getItem(key)
      if (raw === null) return fallback
      const value = JSON.parse(raw)
      if (
        value &&
        !validateProfile(value) &&
        (value.avatar == null ||
          (typeof value.avatar === 'string' &&
            /^avatar:[\da-f-]{36}$/.test(value.avatar)))
      )
        return {
          name: value.name.trim(),
          bio: value.bio,
          avatar: value.avatar ?? null,
        }
    } catch {
      /* Keep the session usable when storage is unavailable. */
    }
    return { ...fallback, unreadable: true }
  }
  function write({ name, bio, avatar }) {
    const error = validateProfile({ name, bio })
    if (error) throw Error(error)
    const value = { name: name.trim(), bio, avatar }
    storage().setItem(key, JSON.stringify(value))
    return value
  }
  async function save(draft, previous) {
    const replacement = draft.avatar instanceof Blob
    const avatar = replacement
      ? await storeAvatar(draft.avatar, identity.scope)
      : draft.avatar
    try {
      const latest = read()
      if (latest.unreadable) throw Error('Profile unavailable')
      if (
        latest.avatar !== previous.avatar ||
        latest.name !== previous.name ||
        latest.bio !== previous.bio
      )
        throw Error('Profile changed in another tab. Reload before saving.')
      const saved = write({ ...draft, avatar })
      if (previous.avatar && previous.avatar !== avatar)
        void discardImage(previous.avatar, identity.scope)
      return saved
    } catch (error) {
      if (replacement) await discardImage(avatar, identity.scope)
      throw error
    }
  }
  return { read, save }
}
