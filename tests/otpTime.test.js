import assert from 'node:assert/strict'
import test from 'node:test'
import { formatCountdown, otpCountdown } from '../src/utils/otpTime.js'

test('OTP deadlines follow elapsed time across fractional ticks, reloads and sleep', () => {
  const issuedAt = 1710000000123
  const challenge = { issuedAt, expiresAt: issuedAt + 300000 }
  for (const [elapsed, expiry, resend] of [
    [-5000, '05:00', '01:00'],
    [0, '05:00', '01:00'],
    [30000, '04:30', '00:30'],
    [59999, '04:01', '00:01'],
    [60000, '04:00', '00:00'],
    [299999, '00:01', '00:00'],
    [300000, '00:00', '00:00'],
    [900000, '00:00', '00:00'],
  ]) {
    const { expires, cooldown } = otpCountdown(challenge, issuedAt + elapsed)
    assert.equal(formatCountdown(expires), expiry)
    assert.equal(formatCountdown(cooldown), resend)
  }
})
