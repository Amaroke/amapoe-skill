const LIMIT = 250
const SECTION = /^### \d+\. (.+)\n(?:(?!^##)[\s\S])*?^```text\n(.+)\n```/gm

const readSearches = template => {
  const searches = [...template.replace(/\r/g, '').matchAll(SECTION)].map(([, name, text]) => ({ name, text }))
  if (!searches.length) throw new Error('No search found')
  const tooLong = searches.find(({ text }) => text.length > LIMIT)
  if (tooLong) throw new Error(`Search ${tooLong.name} is over ${LIMIT} characters`)
  return searches
}

module.exports = { readSearches }
