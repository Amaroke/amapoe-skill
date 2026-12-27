const COUNT = 10
const MINIMUM = 5
const PARALLEL = 4
const MAX_AGE = 7 * 86400000
const MAX_LEVELS = 2
const LEVEL_WEIGHT = 0.1

const peers = (rows, { name, level, dps }, count = COUNT) => {
  const distance = row => Math.abs(Math.log(row.dps / dps)) + LEVEL_WEIGHT * Math.abs(row.level - level)
  return rows.filter(row => row.name !== name && row.dps > 0).sort((a, b) => distance(a) - distance(b)).slice(0, count)
}

const median = values => {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = sorted.length >> 1
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

const stale = (saved, { level, builds }, now) => !saved || saved.builds !== builds || Math.abs(saved.niveau - level) > MAX_LEVELS || now - Date.parse(saved.date) > MAX_AGE

const build = async (rows, character, measure, now) => {
  const waiting = peers(rows, character)
  const measured = []
  await Promise.all(Array.from({ length: PARALLEL }, async () => {
    while (waiting.length) {
      const row = waiting.shift()
      try {
        measured.push(await measure(row))
      } catch {}
    }
  }))
  if (measured.length < MINIMUM) throw new Error(`${measured.length} build proche lisible, il en faut ${MINIMUM}`)
  return {
    date: new Date(now).toISOString().slice(0, 10),
    niveau: character.level,
    builds: character.builds,
    persos: measured.length,
    coups: Object.fromEntries(Object.keys(measured[0]).map(type => [type, median(measured.map(hits => hits[type]))]))
  }
}

module.exports = { peers, median, stale, build }
