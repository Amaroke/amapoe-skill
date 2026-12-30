const tabletPieces = stats => {
  const pieces = Object.entries(stats).filter(([, piece]) => piece)
  const wrong = pieces.find(([, piece]) => typeof piece !== 'string')
  if (wrong) throw new Error(`tablets.${wrong[0]} must be a text to search`)
  return { juicyTablet: pieces.map(([, piece]) => piece).join('|') }
}

module.exports = { tabletPieces }
