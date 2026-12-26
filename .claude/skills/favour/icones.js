const base = 'https://poe.ninja/poe2/api/economy'
const league = encodeURIComponent('Conquerors of Wraeclast')
const load = async (kind, type) => {
  const response = await fetch(`${base}/${kind}/overview?league=${league}&type=${type}`)
  if (!response.ok) throw new Error(`${type} : HTTP ${response.status}`)
  return response.json()
}
const exchange = await Promise.all(['Ritual', 'Idols', 'Currency'].map(type => load('exchange/current', type)))
const stash = await Promise.all(['UniqueWeapons', 'UniqueArmours', 'UniqueAccessories', 'UniqueFlasks', 'UniqueCharms', 'UniqueJewels'].map(type => load('stash/current/item', type)))
const kinds = ['omen', 'idol', 'currency']
const icons = [
  ...exchange.flatMap((data, i) => (data.items || []).map(item => ({ name: item.name, kind: kinds[i], url: item.image }))),
  ...stash.flatMap(data => data.lines.map(line => ({ name: line.name, kind: line.category || '', url: line.icon })))
]
globalThis.galerie = filter => {
  const pattern = new RegExp(filter, 'i')
  const found = [...new Map(icons.filter(icon => pattern.test(icon.kind)).map(icon => [icon.name, icon])).values()]
  const cells = found.map(({ name, url }) => `<div style="width:120px;text-align:center"><img src="${url}" style="height:100px;max-width:120px;object-fit:contain"><div>${name}</div></div>`)
  document.documentElement.innerHTML = `<body style="background:#111;color:#fff;margin:4px;font:12px sans-serif"><div style="display:flex;flex-wrap:wrap;gap:6px">${cells.join('')}</div></body>`
  return found.map(icon => icon.name)
}
const categories = [...new Set(icons.map(icon => icon.kind))]
categories
