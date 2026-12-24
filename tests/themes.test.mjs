import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { chooseTheme, shuffleTheme, themes } from '../src/game/themes.js'

test('each game has controls and an equal share of random page loads', t => {
  const html = readFileSync('index.html', 'utf8')
  const names = ['blocks', 'bricks', 'pong', 'invaders', 'snake', 'lemmings']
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

test('shuffle offers every game except the one already on screen', t => {
  const names = Object.keys(themes)
  let roll
  t.mock.method(Math, 'random', () => roll)
  for (const current of names) {
    const others = names.filter(name => name !== current)
    for (const [i, other] of others.entries()) {
      roll = (i + .5) / others.length
      assert.equal(shuffleTheme(current), other)
    }
  }
})

test('each preview loads the requested game module', async () => {
  const versioned = await import('../src/game/themes.js?v=test')
  for (const name of Object.keys(themes)) {
    const theme = chooseTheme(name)
    assert.equal(theme, name)
    assert.equal(await themes[theme](), await import(`../src/game/${name}.js`))
    assert.equal(await versioned.themes[theme](), await import(`../src/game/${name}.js?v=test`))
  }
})

test('each game cursor has a hotspot inside its SVG', () => {
  const css = readFileSync('src/style.css', 'utf8')
  const rules = [...css.matchAll(/canvas\[\s*data-theme\s*=\s*["']?(\w+)["']?\s*\][^{]*\{([^}]*)\}/g)]
  for (const name of Object.keys(themes)) {
    const rule = rules.find(([, theme]) => theme === name)?.[2]
    const cursor = rule?.match(/cursor\s*:\s*url\(\s*["']?([^"')\s]+)["']?\s*\)\s+(\d+)\s+(\d+)\s*,/)
    assert.ok(cursor, `Missing cursor or hotspot for ${name}`)
    const [, url, x, y] = cursor
    const [path] = url.split('?')
    assert.equal(path, `../assets/cursors/${name}.svg`)
    const svg = readFileSync('src/' + path, 'utf8').match(/<svg\b[^>]*>/)?.[0]
    const width = Number(svg?.match(/\swidth\s*=\s*["'](\d+)(?:px)?["']/)?.[1])
    const height = Number(svg?.match(/\sheight\s*=\s*["'](\d+)(?:px)?["']/)?.[1])
    assert.ok(x < width && y < height, `Invalid size or hotspot for ${name}`)
  }
})
