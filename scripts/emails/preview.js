import console from 'node:console'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { layout } from './layout.js'
import { messages } from './messages.js'
import { render } from './render.js'

const dir = 'tmp/emails/preview'
const tokens = ['482951', '012345', '000001', '999999', '12345', '01234567']
mkdirSync(dir, { recursive: true })

for (const [name, message] of Object.entries(messages)) {
  for (const simple of [false, true]) {
    const file = `supabase/templates/${simple ? 'simple/' : ''}${name}.html`
    const plain = readFileSync(file, 'utf8')
    if (plain !== layout(message, { simple })) throw new Error(`Stale ${file}. Run npm run build:emails`)
    const art = layout(message, { simple, base: '../../../public/email-assets' })
    for (const token of tokens) {
      const prefix = `${dir}/${name}-${simple ? 'simple' : 'boxes'}-${token}`
      writeFileSync(`${prefix}-plain.html`, render(plain, token))
      writeFileSync(`${prefix}-art.html`, render(art, token))
    }
  }
}

function options(items) {
  return items.map(item => `<option>${item}</option>`).join('')
}
const choices = Object.entries(messages).map(([name, message]) =>
  `<option value="${name}">${message.heading}</option>`).join('')
writeFileSync(`${dir}/index.html`, `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>MonerKhata · Local email preview</title>
<style>
  body { display:flex; flex-direction:column; min-height:100vh; margin:0; background:#ede4d3; color:#19371d; text-align:center; font:16px Georgia,serif }
  header { padding:8px; background:#fff7e9; border-bottom:1px solid #b48a52 }
  label { display:inline-block; margin:6px }
  select { font:inherit; padding:5px; background:#fff; color:inherit }
  iframe { display:block; max-width:100%; margin:0 auto; flex:1; min-height:680px; border:0 }
</style>
<header>
  <strong>MonerKhata · Local preview only · Sample codes</strong>
  <form>
    <label>Email <select name="purpose">${choices}</select></label>
    <label>Code <select name="token">${options(tokens)}</select></label>
    <label>OTP <select name="variant">${options(['boxes', 'simple'])}</select></label>
    <label>Images <select name="images"><option value="art">On</option><option value="plain">Off</option></select></label>
    <label>Width <select name="size">${options(['Desktop', 320, 375, 390, 430, 600])}</select></label>
  </form>
</header>
<iframe title="Rendered sample email" sandbox="allow-same-origin"></iframe>
<script>
  const form = document.querySelector('form')
  const frame = document.querySelector('iframe')
  function show() {
    const {purpose, token, variant, images, size} = Object.fromEntries(new FormData(form))
    frame.width = size === 'Desktop' ? '800' : size
    frame.src = [purpose, variant, token, images].join('-') + '.html'
  }
  form.addEventListener('change', show)
  show()
</script>
</html>
`)
console.log('Open the local previews at', pathToFileURL(resolve(dir, 'index.html')).href)
