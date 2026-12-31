// Only evaluate the OTP grammar we ship. Reject unknown actions or unsafe bounds.
export function render(html, token) {
  if (!/^\d+$/.test(token) || typeof token !== 'string') throw new Error('Expected a string of digits')
  const actions = html.match(/{{.*?}}/gs) ?? []
  const expected = [
    '{{ if eq (len .Token) 6 }}',
    ...Array.from({ length: 6 }, (_, i) => `{{ slice .Token ${i} ${i + 1} }}`),
    '{{ else }}', '{{ .Token }}', '{{ end }}',
  ]
  const simple = actions.length === 1 && actions[0] === '{{ .Token }}'
  if (!simple && actions.join('') !== expected.join('')) throw new Error('Unexpected OTP template')

  let output = html
  if (!simple) {
    output = html.replace(/{{ if .*? }}(.*?){{ else }}(.*?){{ end }}/s,
      (_, boxes, fallback) => token.length === 6 ? boxes : fallback)
    output = output.replace(/{{ slice .Token (\d) (\d) }}/g, (_, start, end) => token.slice(start, end))
  }
  output = output.replace('{{ .Token }}', token)
  if (/{{|}}/.test(output)) throw new Error('Unresolved template action')
  return output
}
