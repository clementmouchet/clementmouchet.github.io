import assert from 'node:assert/strict'
import test from 'node:test'
import createBrigade from '../src/game/lemmings.js'

for (const [width, height] of [[320, 568], [844, 390], [1440, 900]]) {
  test(`bot brigade autoplay rebuilds bridges and keeps rescuing bots at ${width}×${height}`, () => {
    const game = createBrigade({width, height})
    const first = new Set(game.bots)
    let bridgeWoreOut = false
    for (let frame = 0; frame < 60 * 30; frame++) {
      game.tick(1 / 30)
      assert.ok(game.bots.length < 12)
      assert.ok(game.bots.every(b => !b.falling && b.x > 0 && b.x < width && b.y <= game.bottom.y))
      if (!game.top.uses) bridgeWoreOut = true
    }
    assert.ok(bridgeWoreOut)
    assert.ok(game.rescued > 20)
    assert.ok(game.bots.every(b => !first.has(b)))
    assert.equal(game.active, false)
  })
}

test('tap a gap to build, then turn a parachuting bot toward the exit', () => {
  const game = createBrigade({width: 390, height: 844})
  const {top, bottom} = game
  const glider = game.bots.find(b => b.gliding)
  for (const deck of [top, bottom]) {
    const x = (deck.left + deck.right) / 2
    game.pointer('down', x, deck.y)
    game.pointer('up', x, deck.y)
    assert.equal(deck.uses, 3)
  }
  game.pointer('down', glider.x, glider.y)
  game.pointer('up', glider.x, glider.y)
  assert.equal(glider.dir, -1)
  for (let i = 0; i < 34; i++) game.tick(.1)
  assert.equal(game.active, true)
  assert.equal(glider.deck, bottom)
  assert.ok(glider.x < bottom.right)
  assert.equal(bottom.uses, 2)
  assert.equal(game.rescued, 1)
  for (let i = 0; i < 7; i++) game.tick(.1)
  assert.equal(game.active, false)
})

test('space turns the bot closest to the edge once per press and cancel releases held keys', () => {
  const game = createBrigade({width: 1200, height: 800})
  assert.equal(game.key('ArrowLeft', true), false)
  assert.equal(game.active, false)
  assert.equal(game.key('ArrowUp', true), true)
  assert.equal(game.key('ArrowDown', true), true)
  const first = game.bots.find(b => b.gliding)
  for (let i = 0; i < 13; i++) game.tick(.1)
  const next = game.bots.find(b => b.gliding)
  assert.equal(first.deck, game.bottom)
  assert.equal(game.key(' ', true), true)
  assert.equal(first.dir, -1)
  game.key(' ', true)
  assert.equal(next.dir, 1)
  game.cancel()
  game.key(' ', true)
  assert.equal(next.dir, -1)
  assert.ok(game.bots.every(b => !b.falling))
})

test('missed gaps and missed turns lose bots until autoplay takes over', () => {
  const game = createBrigade({width: 844, height: 390})
  const glider = game.bots.find(b => b.gliding)
  const walker = game.bots.find(b => b.deck === game.top && b.x < game.top.left)
  game.pointer('down', 420, 180)
  for (let i = 0; i < 32; i++) game.tick(.1)
  assert.ok(glider.falling)
  assert.ok(walker.falling)
  for (let i = 0; i < 200; i++) game.tick(.1)
  assert.equal(game.active, false)
  assert.ok(!game.bots.includes(glider) && !game.bots.includes(walker))
  assert.ok(game.rescued > 1)
})
