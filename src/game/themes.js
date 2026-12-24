// Keep the picker's order and load only the chosen game for this version.
const games = ['blocks', 'bricks', 'pong', 'invaders', 'snake', 'lemmings']
const version = new URL(import.meta.url).search
export const themes = Object.fromEntries(games.map(name => [
  name, () => import(`./${name}.js${version}`),
]))

export function shuffleTheme(current) {
  const names = games.filter(name => name !== current)
  return names[Math.floor(Math.random() * names.length)]
}

export function chooseTheme(requested) {
  return Object.hasOwn(themes, requested) ? requested : shuffleTheme()
}
