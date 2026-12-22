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

test('each game cursor has a hotspot inside its SVG', () => {
  const css = readFileSync('src/style.css', 'utf8')
  const rules = [...css.matchAll(/canvas\[\s*data-theme\s*=\s*["']?(\w+)["']?\s*\][^{]*\{([^}]*)\}/g)]
  for (const name of Object.keys(themes)) {
    const rule = rules.find(([, theme]) => theme === name)?.[2]
    const cursor = rule?.match(/cursor\s*:\s*url\(\s*["']?([^"')\s]+)["']?\s*\)\s+(\d+)\s+(\d+)\s*,/)
    assert.ok(cursor, `Missing cursor or hotspot for ${name}`)
    const [, path, x, y] = cursor
    assert.equal(path, `../assets/cursors/${name}.svg`)
    const svg = readFileSync('src/' + path, 'utf8').match(/<svg\b[^>]*>/)?.[0]
    const width = Number(svg?.match(/\swidth\s*=\s*["'](\d+)(?:px)?["']/)?.[1])
    const height = Number(svg?.match(/\sheight\s*=\s*["'](\d+)(?:px)?["']/)?.[1])
    assert.ok(x < width && y < height, `Invalid size or hotspot for ${name}`)
  }
})
