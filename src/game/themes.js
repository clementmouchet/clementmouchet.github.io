// Only fetch the chosen game's code on each visit.
export const themes = {
  blocks: () => import('./blocks.js'),
  bricks: () => import('./bricks.js'),
  pong: () => import('./pong.js'),
  invaders: () => import('./invaders.js'),
}

export function chooseTheme(requested) {
  if (Object.hasOwn(themes, requested)) return requested
  const names = Object.keys(themes)
  return names[Math.floor(Math.random() * names.length)]
}
