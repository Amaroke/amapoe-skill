const LIMIT = 250
const SECTION = /^### \d+\. (.+)\n(?:(?!^##)[\s\S])*?^```text\n(.+)\n```/gm
const PART = /"(!?)([^"]*)"/g

const readSearches = (template, values) => {
  const complete = (name, text, clauses, short) => text.replace(PART, (_, not, body) => {
    const fill = clause => {
      const pieces = body.split('|').map(piece => piece.replace(/\{(\w+)(\??)\}/g, (_, key, optional) => {
        if (short && optional) return ''
        const value = key === 'pair' ? clause : values[key]
        if (value === undefined) throw new Error(`Nothing to put in {${key}}`)
        return value
      })).filter(Boolean)
      if (!pieces.length && !not) throw new Error(`Nothing to search in ${name}`)
      return pieces.length ? `"${not}${pieces.join('|')}"` : ''
    }
    return body.includes('{pair}') ? clauses.map(fill).join(' ') : fill()
  }).replace(/ +/g, ' ').trim()

  const searches = [...template.replace(/\r/g, '').matchAll(SECTION)].map(([, name, text]) => {
    if (!text.includes('{pair}')) {
      const full = complete(name, text)
      return { name, text: full.length <= LIMIT ? full : complete(name, text, undefined, true) }
    }
    const candidates = values.pair.map(({ clauses, missed }) => ({ name, text: complete(name, text, clauses), missed }))
    return candidates.find(candidate => candidate.text.length <= LIMIT) ?? candidates.at(-1)
  })
  if (!searches.length) throw new Error('No search found')
  const tooLong = searches.find(({ text }) => text.length > LIMIT)
  if (tooLong) throw new Error(`Search ${tooLong.name} is over ${LIMIT} characters`)
  return searches
}

module.exports = { readSearches }
