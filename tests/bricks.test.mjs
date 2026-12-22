import assert from 'node:assert/strict'
import test from 'node:test'
import createBricks from '../src/game/bricks.js'

test('the builder keeps stacking bricks without overlaps or unbounded growth', t => {
  let seed = 41
  t.mock.method(Math, 'random', () => (seed = seed * 16807 % 2147483647) / 2147483647)
  for (const [width, height] of [[384, 800], [1440, 900]]) {
    const {wall, flying, tick} = createBricks({width, height})
    const cols = Math.max(...wall.map(b => b.x + b.studs))
    const initial = [...wall]
    for (let round = 0; round < 8; round++) {
      const incoming = [...flying]
      for (let i = 0; i < 150; i++) tick(.1)
      assert.ok(incoming.every(b => !flying.includes(b)))
      assert.equal(flying.length, incoming.length)
      const occupied = new Set()
      for (const {x, studs, level} of wall) {
        assert.ok(x >= 0 && x + studs <= cols)
        assert.ok(level >= -1 && level < height / (width / cols))
        for (let i = x; i < x + studs; i++) {
          const cell = level * cols + i
          assert.ok(!occupied.has(cell))
          occupied.add(cell)
        }
      }
    }
    assert.ok(initial.some(b => !wall.includes(b)))
  }
})

test('dragging a brick survives another landing and snaps to the studs on release', () => {
  const game = createBricks({width: 384, height: 800})
  const brick = game.flying[0]
  game.pointer('down', (brick.x + brick.studs / 2) * 24, 800 - (brick.level + .5) * 24)
  for (let i = 0; i < 100; i++) game.tick(.1)
  assert.ok(game.active)
  game.pointer('move', 500, 300)
  game.pointer('up', 500, 300)
  assert.equal(game.wall.at(-1), brick)
  assert.equal(brick.x + brick.studs, 16)
  for (let i = 0; i < 41; i++) game.tick(.1)
  assert.equal(game.active, false)
})

test('keyboard placement rests on the highest supporting stud', () => {
  const game = createBricks({width: 384, height: 800})
  assert.equal(game.key('ArrowUp', true), false)
  assert.equal(game.active, false)
  for (let i = 0; i < 16; i++) game.key('ArrowLeft', true)
  assert.ok(game.active)
  game.key(' ', true)
  const brick = game.wall.at(-1)
  assert.equal(brick.x, 0)
  const below = game.wall.slice(0, -1).filter(b => b.x < brick.studs)
  assert.equal(brick.level, 1 + Math.max(...below.map(b => b.level)))
})
