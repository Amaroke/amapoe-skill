const tabletPieces = ({ best, good }) => ({
  bestTablet: Object.values(best).join('|'),
  goodTablet: Object.values(good).join('|')
})

module.exports = { tabletPieces }
