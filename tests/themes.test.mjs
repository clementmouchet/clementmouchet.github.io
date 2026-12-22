import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { chooseTheme, themes } from '../src/game/themes.js'

test('each game has controls and an equal share of random page loads', t => {
  const html = readFileSync('index.html', 'utf8')
  const names = ['blocks', 'bricks', 'pong', 'invaders']
  assert.deepEqual(Object.keys(themes), names)
  let roll
  t.mock.method(Math, 'random', () => roll)
  for (const [i, name] of names.entries()) {
    assert.ok(html.includes('id="' + name + '"'))
    roll = i / names.length
    assert.equal(chooseTheme(null), name)
    roll = (i + 1) / names.length - Number.EPSILON
    assert.equal(chooseTheme('constructor'), name)
  }
})

test('each preview loads the requested game module', async () => {
  for (const name of Object.keys(themes)) {
    const theme = chooseTheme(name)
    assert.equal(theme, name)
    assert.equal(await themes[theme](), await import(`../src/game/${name}.js`))
  }
})
