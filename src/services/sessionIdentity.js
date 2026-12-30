function text(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function googlePhoto(value) {
  if (!text(value)) return
  let url
  try {
    url = new URL(value)
  } catch {
    return
  }
  if (
    url?.protocol === 'https:' &&
    /^lh\d+\.googleusercontent\.com$/.test(url.hostname) &&
    !url.username &&
    !url.password &&
    !url.port &&
    !url.search &&
    !url.hash
  )
    return url.href
}

// Presentation only. The SDK retains the credentials, and RLS must protect data.
export function sessionIdentity(session) {
  const user = session?.user
  if (
    !text(session?.access_token) ||
    user?.id !== text(user?.id) ||
    !/^[\w-]+$/.test(text(user?.id))
  )
    return null
  if (
    session.expires_at != null &&
    (!Number.isFinite(session.expires_at) ||
      session.expires_at <= Date.now() / 1000)
  )
    return null
  const metadata = user.user_metadata
  const names = [metadata?.full_name, metadata?.name].map(text)
  return {
    id: user.id,
    scope: 'monerkhata.user.' + user.id + '.',
    email: text(user.email),
    name: names.find((name) => name && [...name].length <= 80) || 'User',
    verified: Boolean(user.email_confirmed_at),
    photo: googlePhoto(metadata?.avatar_url) || googlePhoto(metadata?.picture),
  }
}
