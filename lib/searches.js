const LIMIT = 250
const SECTION = /^## \d+\. (.+)\n(?:(?!^## )[\s\S])*?^```text\n(.+)\n```/gm

const readSearches = (template, values) => {
  const fill = (_, key) => {
    if (!values[key]) throw new Error(`Nothing to put in {${key}}`)
    return values[key]
  }
  const complete = text => {
    const [full, short] = ['$1', ''].map(optional => text.replace(/(\|\{\w+)\?\}/g, optional && `${optional}}`).replace(/\{(\w+)\}/g, fill))
    return full.length <= LIMIT ? full : short
  }
  const searches = [...template.replace(/\r/g, '').matchAll(SECTION)].map(([, name, text]) => ({ name, text: complete(text) }))
  if (!searches.length) throw new Error('No search found')
  const tooLong = searches.find(({ text }) => text.length > LIMIT)
  if (tooLong) throw new Error(`Search ${tooLong.name} is over ${LIMIT} characters`)
  return searches
}

module.exports = { LIMIT, readSearches }
