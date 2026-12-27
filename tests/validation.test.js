import test from 'node:test'
import assert from 'node:assert/strict'
import {
  fullName,
  email,
  newPassword,
  confirmation,
  loginPassword,
} from '../src/utils/authValidation.js'

test('names allow Bengali, accents and punctuation but need two letters', () => {
  for (const name of [
    ' রাকিব হাসান পিয়াস ',
    'Md. Rakib Hasan',
    'O’Connor',
    "O'Connor",
    'Anne-Marie',
    'Jo',
    'a'.repeat(80),
  ])
    assert.equal(fullName(name), undefined)
  for (const name of [' ', ' .-', 'A.', '324', 'Jo\n', 'a'.repeat(81)])
    assert.ok(fullName(name))
})

test('email accepts aliases and requires a complete domain', () => {
  assert.equal(email(' pi+notes@sub.example.org '), undefined)
  for (const address of [
    '',
    'a@b',
    'a@b.c@d',
    'a b@c.d',
    'a@b..c',
    'a@b-.c',
    'a.@b.c',
  ])
    assert.ok(email(address))
})

test('only creation checks length and whitespace, confirmation compares verbatim', () => {
  assert.ok(loginPassword(''))
  assert.equal(loginPassword('x'), undefined)
  for (const password of ['', '1234567', '        ', 'a'.repeat(129)])
    assert.ok(newPassword(password))
  for (const password of ['12345678', '  c!  89', 'a'.repeat(128)])
    assert.equal(newPassword(password), undefined)
  assert.ok(confirmation('', { password: '' }))
  assert.ok(confirmation('password', { password: 'password ' }))
  assert.equal(confirmation('password ', { password: 'password ' }), undefined)
})
