const tabletPieces = ({ Any, ...mechanics }) => ({
  general: Object.values(Any).join('|'),
  mechanic: Object.values(mechanics).flatMap(Object.values).join('|')
})

module.exports = { tabletPieces }
