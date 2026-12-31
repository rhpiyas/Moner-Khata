import { mkdirSync, writeFileSync } from 'node:fs'
import { layout } from './layout.js'
import { messages } from './messages.js'

const output = 'supabase/templates'
for (const simple of [false, true]) {
  const dir = simple ? `${output}/simple` : output
  mkdirSync(dir, { recursive: true })
  for (const [name, message] of Object.entries(messages)) {
    writeFileSync(`${dir}/${name}.html`, layout(message, { simple }))
  }
}
