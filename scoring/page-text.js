function humanTextFromCode(code) {
  const found = []
  const seen = new Set()
  const pattern = /`([^`\\]{24,220})`|"([^"\\]{24,220})"/g
  for (const match of String(code || '').matchAll(pattern)) {
    const value = (match[1] || match[2] || '').replace(/\s+/g, ' ').trim()
    if (!keepSentence(value) || seen.has(value.toLowerCase())) continue
    seen.add(value.toLowerCase())
    found.push(value)
    if (found.length >= 40) break
  }
  return found.join('\n')
}

function keepSentence(value) {
  if (!value.includes(' ')) return false
  if (/[{}<>;=]|function |return |className|=>|border-|flex |grid |font-|text-|rounded|items-|justify-|max-w-|min-h-|px-|py-|mt-|sm:|lg:|md:|React|undefined|window|Error\(/.test(value)) return false
  const words = value.split(' ').filter((word) => /^[A-Za-z\u0590-\u05FF][A-Za-z\u0590-\u05FF'.’-]{1,}$/.test(word))
  return words.length >= 4
}

module.exports = { humanTextFromCode }
