import console from 'node:console'
import { mkdirSync, writeFileSync } from 'node:fs'
import { argv } from 'node:process'
import { assetBase } from './assets.js'
import { layout } from './layout.js'
import { messages } from './messages.js'

if (argv.length > 4 || (argv.length > 2 && (argv[2] !== '--assets' || !argv[3]))) {
  throw new Error('Usage: npm run build:emails [-- --assets HTTPS_DIRECTORY]')
}
const base = argv[3] && assetBase(argv[3])
const output = base ? 'tmp/emails/hosted' : 'supabase/templates'
for (const simple of [false, true]) {
  const dir = simple ? `${output}/simple` : output
  mkdirSync(dir, { recursive: true })
  for (const [name, message] of Object.entries(messages)) {
    writeFileSync(`${dir}/${name}.html`, layout(message, { simple, base }))
  }
}
console.log(`Wrote ${base ? 'illustrated' : 'image-free'} emails to ${output} and ${output}/simple`)
