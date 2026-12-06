// On-screen number pad: what each key does to the text being entered.
// Values stay plain strings like "1250.5" (no commas) so forms can send them as-is.

export function pressKey(value, key, { decimals = 2, maxDigits = 9 } = {}) {
  const text = String(value ?? '')
  if (key === 'back') return text.slice(0, -1)
  if (key === 'clear') return ''
  if (key === '.') {
    if (decimals === 0 || text.includes('.')) return text
    return (text || '0') + '.'
  }
  if (!/^\d$/.test(key)) return text
  const [whole, fraction] = text.split('.')
  if (fraction !== undefined) return fraction.length >= decimals ? text : text + key
  if (whole === '0') return key
  if (whole.length >= maxDigits) return text
  return text + key
}

// Typed or pasted text (desktop keyboards still work): keep only what the pad could produce.
export function cleanTyped(value, options = {}) {
  let result = ''
  for (const char of String(value ?? '').replace(/,/g, '')) {
    if (/\d/.test(char) || char === '.') result = pressKey(result, char, options)
  }
  return result
}

// "1250.5" -> "1,250.5" for showing the value large on the pad.
export function groupDigits(value) {
  const [whole, fraction] = String(value ?? '').split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return fraction === undefined ? grouped : `${grouped}.${fraction}`
}
