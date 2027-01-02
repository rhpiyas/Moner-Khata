import { stdin, stdout } from 'node:process'
import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'

export function distinctEmails(accounts) {
  const emails = accounts.map(a => a.email.trim().toLowerCase())
  return emails.length === 2 && emails[0] !== emails[1] &&
    emails.every(email => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
}

export async function collect(signal) {
  if (!stdin.isTTY || !stdout.isTTY) throw new Error('Interactive terminal required')
  const raw = stdin.isRaw
  // Readline manages raw mode. Discard all redisplay, including paste and history.
  const sink = new Writable({ write(chunk, encoding, done) { done() } })
  const rl = createInterface({ input: stdin, output: sink, terminal: true, historySize: 0 })
  const cancel = new globalThis.AbortController()
  const stop = globalThis.AbortSignal.any([signal, cancel.signal])
  rl.on('SIGINT', () => cancel.abort())
  rl.on('close', () => cancel.abort())
  async function ask(label) {
    stdout.write(label)
    const value = await rl.question('', { signal: stop })
    stdout.write('\n')
    return value
  }
  try {
    stdout.write("This test connects to MonerKhata's production Supabase project and creates temporary test notes for the two supplied accounts.\nAll input is hidden. Press Return after each field.\n")
    const accounts = []
    for (const label of ['Account A', 'Account B']) {
      const email = (await ask(label + ' email: ')).trim()
      const password = await ask(label + ' password: ')
      accounts.push({ email, password })
    }
    if (!distinctEmails(accounts) || accounts.some(a => !a.password)) throw new Error('Invalid input')
    return accounts
  } finally {
    rl.close()
    stdin.setRawMode(raw)
    stdin.pause()
    stdout.write('\n')
  }
}
