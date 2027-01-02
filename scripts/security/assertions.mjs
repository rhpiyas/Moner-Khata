export class Outcome extends Error {
  constructor(result, message, severity = 'none') {
    super(message)
    this.result = result
    this.severity = severity
  }
}

export function requireState(ok, message = 'Unexpected stored state', severity = 'medium') {
  if (!ok) throw new Outcome('FAIL', message, severity)
}

export function available(ok, message = 'Request or session unavailable') {
  if (!ok) throw new Outcome('BLOCKED', message)
}

export const uuid = value => typeof value === 'string' &&
  /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value)

function permission(response) {
  return [401, 403].includes(response.status) && response.error?.code === '42501'
}

export function rows(response) {
  if (permission(response)) throw new Outcome('FAIL', 'Expected operation denied (42501)', 'medium')
  available(!response.error && response.status >= 200 && response.status < 300 &&
    Array.isArray(response.data), 'Invalid or unsuccessful Data API response')
  return response.data
}

export function exact(response, key, id) {
  const data = rows(response)
  requireState(data.length === 1 && data[0][key] === id, 'Expected exactly one matching row')
  return data[0]
}

// Never infer a denial from an arbitrary HTTP error, or from an empty insert response.
export function denied(response, kind = 'row') {
  if (permission(response)) {
    const message = response.error.message ?? ''
    const rls = /row-level security policy for table "notes"/i.test(message)
    const acl = /permission denied for (table|column)/i.test(message)
    available(kind === 'insert' ? rls : kind === 'column' ? acl : acl || rls,
      'Unclassified permission failure')
    return rls ? 'RLS rejection (42501)' : 'Privilege rejection (42501)'
  }
  const data = rows(response)
  requireState(!data.length, 'Unauthorized row returned or modified', 'critical')
  available(kind === 'row', 'Empty result cannot establish required rejection')
  return 'Zero rows'
}
