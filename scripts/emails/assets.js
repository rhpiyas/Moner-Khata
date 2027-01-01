import { URL } from 'node:url'

// Accept a public directory, never credentials, signed URLs or inline CSS.
export function assetBase(value) {
  // A thrown URL constructor error can include the entire command-line input.
  const url = URL.parse(value)
  if (
    !url ||
    !/^https:\/\/[a-z0-9.-]+(?:\/[a-z0-9._~/-]*)?$/i.test(value) ||
    !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(url.hostname) ||
    /\.(localhost|local|internal|lan|home|invalid|test)$/.test(url.hostname)
  ) throw new Error('Provide an HTTPS public directory URL without query parameters or credentials')
  return url.href.replace(/\/+$/, '')
}
