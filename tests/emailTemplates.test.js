import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { Buffer } from 'node:buffer'
import test from 'node:test'
import { assetBase } from '../scripts/emails/assets.js'
import { layout } from '../scripts/emails/layout.js'
import { messages } from '../scripts/emails/messages.js'
import { render } from '../scripts/emails/render.js'
import { OTP_EXPIRY_SECONDS, OTP_LENGTH } from '../src/constants/auth.js'

const copy = {
  confirmation: [
    'Verify your email',
    'Use this code to complete your registration.',
    'If you didn’t request this code, you can ignore this email.',
  ],
  recovery: [
    'Reset your password',
    'Use this code to reset your MonerKhata password.',
    'If you didn’t request a password reset, you can safely ignore this email.',
  ],
  email_change: [
    'Confirm email change',
    'Use this code to confirm your email address change.',
    'If you didn’t request this change, do not share the code and review your account security.',
  ],
}
const assets = ['bookmark.png', 'botanical-illustration.png', 'clock.png', 'monerkhata-logo.png', 'paper-texture.jpg']
const base = assetBase('https://example.org/email-assets/')
const tokens = ['482951', '012345', '000001', '999999', '12345', '01234567']

function checkStructure(html) {
  assert.match(html, /^<!doctype html>\s*<html lang="en">/)
  assert.match(html, /<meta charset="utf-8">/)
  assert.match(html, /name="viewport" content="width=device-width/)
  assert.match(html, /max-width:580px;table-layout:fixed/)
  assert.match(html, /@media screen and /)
  assert.doesNotMatch(html, /<table(?! role="presentation")/)
  assert.doesNotMatch(html, /<(?:script|link|a|button|form|input|iframe|svg)\b|\son\w+=|href=|javascript:|data:|file:|localhost|127\.0\.0\.1|http:|sb_secret_|service_role|eyJ[\w-]+\./i)
  assert.ok(Buffer.byteLength(html) < 50000)
  assert.ok(html.split('\n').every(line => Buffer.byteLength(line) < 998))

  const stack = []
  for (const [, close, tag] of html.matchAll(/<(\/?)([a-z0-9]+)\b[^>]*>/g)) {
    if (close) assert.equal(stack.pop(), tag)
    else if (!['br', 'img', 'meta'].includes(tag)) stack.push(tag)
  }
  assert.deepEqual(stack, [])
}

function checkCode(html, simple) {
  const code = html.match(/<td class="code"[^>]*>(.*?)<\/td>/s)[1]
  assert.doesNotMatch(code.replace(/<[^>]*>/g, '').replace(/{{.*?}}/g, ''), /\d/)
  if (simple) assert.deepEqual(html.match(/{{.*?}}/g), ['{{ .Token }}'])
  else {
    assert.match(code, /^{{ if eq \(len \.Token\) 6 }}/)
    assert.match(code, /{{ else }}.*{{ \.Token }}.*{{ end }}$/)
    assert.match(code, /display:inline-block;width:13\.5%/)
  }
  for (const token of tokens) {
    const result = render(html, token)
    const content = result.match(/<td class="code"[^>]*>(.*?)<\/td>/s)[1]
    assert.equal(content.replace(/<[^>]*>/g, ''), token)
    const count = !simple && token.length === 6 ? 6 : 1
    assert.equal(content.match(/<span\b/g).length, count)
    if (count === 6) {
      assert.deepEqual([...content.matchAll(/class="digit"[^>]*>(\d)<\/span>/g)].map(m => m[1]), [...token])
    } else assert.match(content, /letter-spacing:4px/)
  }
}

for (const [name, required] of Object.entries(copy)) {
  for (const simple of [false, true]) {
    const path = `supabase/templates/${simple ? 'simple/' : ''}${name}.html`
    test(`${path} is current and usable with and without hosted images`, () => {
      const plain = readFileSync(path, 'utf8')
      assert.equal(plain, layout(messages[name], { simple }))
      assert.doesNotMatch(plain, /<img|url\(|https:/)
      const art = layout(messages[name], { simple, base })
      assert.match(art, /<td width="12\.5%"[^>]*><img [^>]*botanical-illustration\.png" width="65" height="101"[^>]*height:auto/)
      const urls = [...art.matchAll(/(?:src="|url\(')([^"']+)/g)].map(m => m[1])
      assert.deepEqual(urls.sort(), assets.map(file => `${base}/${file}`))
      for (const img of art.match(/<img [^>]+>/g)) assert.match(img, /width="\d+" height="\d+" alt=""/)

      for (const html of [plain, art]) {
        assert.equal(html.match(/class="rule"/g)?.length, 3)
        checkStructure(html)
        checkCode(html, simple)
        for (const line of required) assert.ok(html.includes(`>${line}<`), line)
        assert.ok(html.includes(`mso-hide:all">${messages[name].preview}</div>`))
        assert.match(html, />MonerKhata<\/td>/)
        assert.match(html, />Expires in 5 minutes<\/td>/)
        assert.match(html, />Never share this code with anyone\.<\/p>/)
        assert.match(html, /class="footer" align="center"[^>]*>© MonerKhata<br>Developed by Rakib Hasan Piyas<\/td>/)
        assert.doesNotMatch(html.replace(/<[^>]*>/g, ''), /\d{6}/)
      }
    })
  }
}

test('the templates agree with the application OTP settings and reference local artwork', () => {
  assert.equal(OTP_EXPIRY_SECONDS, 300)
  assert.equal(OTP_LENGTH, 6)
  for (const file of assets) assert.ok(statSync(`public/email-assets/${file}`).size > 0)
})

test('preview refuses an unguarded or invalid slice and unknown template variables', () => {
  const html = layout(messages.confirmation)
  for (const invalid of [
    html.replace('{{ if eq (len .Token) 6 }}', ''),
    html.replace('5 6 }}', '5 7 }}'),
    html.replace('.Token', '.Email'),
  ]) assert.throws(() => render(invalid, '012345'), /Unexpected OTP/)
})

test('the hosted generator rejects local paths, credentials and unsafe URLs', () => {
  assert.equal(base, 'https://example.org/email-assets')
  for (const url of [
    'file:///tmp', '/assets', 'http://example.org', 'https://localhost', 'https://host.local',
    'https://127.0.0.1', 'https://[::1]', 'https://user:pass@example.org',
    'https://example.org/?key=abc', "https://example.org/')", 'https://example.org/#fragment',
  ]) assert.throws(() => assetBase(url))
})

test('malformed asset directories stay out of CLI errors', () => {
  assert.throws(() => assetBase('invalid-private-placeholder'), (error) => {
    assert.match(error.message, /HTTPS public directory/)
    assert.doesNotMatch(error.stack + JSON.stringify(error), /private-placeholder/)
    return true
  })
})
