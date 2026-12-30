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

test('mixed names preserve conjunct joiners but reject controls and stray joiners', () => {
  for (const name of [
    'মোঃ রাকিব হাসান',
    'রাকিব হাসান পিয়াস',
    'Md.  রাকিব',
    'র‍্যাম',
    'ক্‌ষ',
    'Rakib Hasan Piyas',
    ' Élodie  José ',
  ])
    assert.equal(fullName(name), undefined)
  for (const name of [
    '',
    ' \t ',
    'আ',
    'A\0B',
    'A\tB',
    '\u200dJo',
    'Jo\u200c',
    'Jo\u202eSmith',
    'Jo\u200d\u200dSmith',
  ])
    assert.ok(fullName(name))
})

test('mailbox syntax keeps aliases and rejects controls, bad labels and missing parts', () => {
  for (const address of [
    'rakib@example.com',
    ' rakib.piyas+notes@dept.example.edu ',
    'student@a-b.example.edu',
    'ab@বাংলা.বাংলা',
  ])
    assert.equal(email(address), undefined)
  for (const address of [
    '  ',
    'rakib',
    'rakib@',
    '@example.com',
    'a@@b.example',
    'a\0b@example.com',
    'a\u200bb@example.com',
    'a@-dept.example',
    'a@dept_.example',
    'a@example.',
    '.a@example.test',
    'a..b@example.test',
    'a@' + 'x'.repeat(64) + '.test',
  ])
    assert.ok(email(address))
})

test('password boundaries count code points and compare the current value exactly', () => {
  assert.equal(newPassword('abcdefgh'), undefined)
  assert.equal(newPassword('  abcde '), undefined)
  assert.ok(newPassword('🔑'.repeat(7)))
  assert.equal(newPassword('🔑'.repeat(128)), undefined)
  assert.ok(newPassword('🔑'.repeat(129)))
  const values = { password: 'Example ' }
  assert.equal(confirmation('Example ', values), undefined)
  values.password = 'example '
  assert.ok(confirmation('Example ', values))
  assert.ok(confirmation('example', values))
  assert.equal(confirmation('example ', values), undefined)
})
