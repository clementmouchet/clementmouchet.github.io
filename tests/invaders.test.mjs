import assert from 'node:assert/strict'
import test from 'node:test'
import createInvaders from '../src/game/invaders.js'

for (const [width, height] of [[320, 568], [844, 390], [1440, 900]]) {
  test(`invaders autoplay clears and replenishes a ${width}×${height} formation`, t => {
    t.mock.method(Math, 'random', () => .5)
    const game = createInvaders({width, height})
    const firstWave = new Set(game.aliens)
    let returnedFire = false
    for (let frame = 0; frame < 60 * 30; frame++) {
      game.tick(1 / 30)
      assert.ok(game.ship.x > 0 && game.ship.x < width)
      assert.ok(game.aliens.every(a => a.x > 0 && a.x < width && a.y < game.ship.y))
      assert.ok(game.shots.every(s => s.y >= 0 && s.y <= height))
      if (game.shots.some(s => s.enemy)) returnedFire = true
    }
    assert.ok(returnedFire)
    assert.ok(game.aliens.length && game.aliens.every(a => !firstWave.has(a)))
    assert.equal(game.active, false)
  })
}

test('a tap takes over immediately even when autoplay has just fired', () => {
  const game = createInvaders({width: 1440, height: 900})
  const start = game.shots.length
  for (let i = 0; i < 10 && game.shots.length === start; i++) game.tick(.05)
  assert.equal(game.shots.length, start + 1)
  game.pointer('down', 750)
  assert.equal(game.shots.length, start + 2)
  assert.equal(game.shots.at(-1).x, 750)
  game.pointer('move', 850)
  game.pointer('up', 850)
  assert.equal(game.ship.x, 850)
  assert.equal(game.active, true)
  for (let i = 0; i < 41; i++) game.tick(.1)
  assert.equal(game.active, false)
})

test('short key presses move, holding fires continuously, cancel releases inputs', () => {
  const game = createInvaders({width: 390, height: 844})
  const start = game.ship.x
  assert.equal(game.key('ArrowUp', true), false)
  assert.equal(game.key('ArrowLeft', true), true)
  game.key('ArrowLeft', false)
  assert.ok(game.ship.x < start)
  game.key('D', true)
  const shots = game.shots.length
  game.key(' ', true)
  game.tick(.1)
  game.tick(.1)
  assert.ok(game.ship.x > start)
  assert.equal(game.shots.length, shots + 2)
  game.cancel()
  const stopped = game.ship.x
  for (let i = 0; i < 39; i++) game.tick(.1)
  assert.equal(game.ship.x, stopped)
  assert.equal(game.active, true)
  game.tick(.1)
  game.tick(.1)
  assert.equal(game.active, false)
})

test('shots cannot skip over an alien on a slow frame', () => {
  const game = createInvaders({width: 390, height: 844})
  const target = game.aliens[0]
  game.shots.push({x: target.x, y: target.y + 35, enemy: false})
  game.tick(.1)
  assert.equal(game.aliens.includes(target), false)
})

test('a hit briefly disables the ship before it returns to play', () => {
  const game = createInvaders({width: 390, height: 844})
  game.key('a', true)
  game.key('a', false)
  game.shots.length = 0
  game.shots.push({x: game.ship.x, y: game.ship.y - 5, enemy: true})
  game.tick(.1)
  game.key(' ', true)
  assert.equal(game.shots.length, 0)
  for (let i = 0; i < 8; i++) game.tick(.1)
  assert.ok(game.shots.some(s => !s.enemy))
})
