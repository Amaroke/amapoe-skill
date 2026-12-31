const LIMIT = 250
const SECTION = /^### \d+\. (.+)\n(?:(?!^##)[\s\S])*?^```text\n(.+)\n```/gm
const PART = /"([^"]*)"/g

const readSearches = (template, values) => {
  const complete = (name, text) => text.replace(PART, (_, body) => {
    const filled = body.replace(/\{(\w+)\}/g, (_, key) => {
      if (values[key] === undefined) throw new Error(`Nothing to put in {${key}}`)
      return values[key]
    })
    if (!filled) throw new Error(`Nothing to search in ${name}`)
    return `"${filled}"`
  })

  const searches = [...template.replace(/\r/g, '').matchAll(SECTION)].map(([, name, text]) => ({ name, text: complete(name, text) }))
  if (!searches.length) throw new Error('No search found')
  const tooLong = searches.find(({ text }) => text.length > LIMIT)
  if (tooLong) throw new Error(`Search ${tooLong.name} is over ${LIMIT} characters`)
  return searches
}

module.exports = { readSearches }
