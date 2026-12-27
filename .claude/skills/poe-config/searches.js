const LIMIT = 250

const fill = (line, patterns) => {
  if (patterns.length) return line.replaceAll('{dangers}', patterns.join('|'))
  return line.replaceAll('|{dangers}"', '"').replaceAll(' "!{dangers}"', '').replaceAll('"{dangers}"', '"no dangerous mod"')
}

const render = (template, chosen) => {
  const patterns = chosen.map(({ pattern }) => pattern)
  const table = chosen.length
    ? ['| Piece | Mod |', '| --- | --- |', ...chosen.map(({ name, pattern }) => `| \`${pattern}\` | ${name} |`)].join('\n')
    : 'None for this character.'
  return template.replace(/\r/g, '').split('\n')
    .filter(line => !line.startsWith('`{dangers}`'))
    .map(line => line === '{table}' ? table : fill(line, patterns))
    .join('\n')
}

const readSearches = text => {
  const found = [...text.replace(/\r/g, '').matchAll(/^## \d+\. (.+)\n(?:(?!^## )[\s\S])*?^```text\n(.+)\n```/gm)].map(([, name, text]) => ({ name, text }))
  if (!found.length) throw new Error('No search found')
  const tooLong = found.find(({ text }) => text.length > LIMIT)
  if (tooLong) throw new Error(`Search ${tooLong.name} is over ${LIMIT} characters`)
  return found
}

module.exports = { render, readSearches }
