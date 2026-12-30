// Abort the actual transfer, including response body reads. The server may
// already have processed a signup. Leave retries and error parsing to Auth.
export function createAuthFetch(transport = fetch, timeoutMs = 30000) {
  return (input, options = {}) => {
    const request = input instanceof Request ? input : null
    const url = new URL(request?.url ?? input, globalThis.location?.origin)
    if (!url.pathname.startsWith('/auth/v1/')) return transport(input, options)

    const deadline = AbortSignal.timeout(timeoutMs)
    const original = options.signal ?? request?.signal
    const signal = original ? AbortSignal.any([original, deadline]) : deadline
    return transport(input, { ...options, signal })
  }
}
