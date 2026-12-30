export default function maskEmail(email) {
  const [local, domain] = email.split('@')
  const prefix = [...local].slice(0, -1).slice(0, 2).join('')
  return prefix + '***@' + domain
}
