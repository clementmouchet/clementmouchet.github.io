import assert from 'node:assert/strict'
import test from 'node:test'
import createSnake from '../src/game/snake.js'

for (const [width, height] of [[320, 568], [844, 390], [1440, 900]]) {
  test(`snake autoplay finds apples around the profile at ${width}×${height}`, t => {
    let seed = 41
    t.mock.method(Math, 'random', () => (seed = seed * 16807 % 2147483647) / 2147483647)
    const visibility = (x, y, w, h) => x + w < width * .15 || x > width * .85 ||
      y + h < height * .26 || y > height * .7 ? 1 : 0
    const game = createSnake({width, height, visibility})
    let eaten = 0
    for (let i = 0; i < 600; i++) {
      const {apple, body} = game
      const length = body.length
      game.tick(.1)
      assert.equal(apple.clear, true)
      assert.equal(body.includes(game.apple), false)
      assert.equal(new Set(body).size, body.length)
      if (body.length > length) {
        assert.equal(body[0], apple)
        assert.equal(body.length, length + 1)
        eaten++
      }
    }
    assert.ok(eaten > 5)
    assert.equal(game.active, false)
  })
}

test('the initial head stays visible beside the contact links on short screens', () => {
  const visibility = x => x >= 640 ? 1 : 0
  const game = createSnake({width: 844, height: 390, visibility})
  assert.ok(game.body[0].clear)
  assert.equal(new Set(game.body).size, game.body.length)
})

test('keys queue quick turns, ignore reversals and restart on self collision', () => {
  const game = createSnake({width: 960, height: 600})
  const start = [...game.body]
  const {x, y} = start[0]
  assert.equal(game.key(' ', true), false)
  assert.equal(game.active, false)
  function press(key) {
    assert.equal(game.key(key, true), true)
    game.key(key, false)
  }
  press('ArrowLeft')
  game.tick(.16)
  assert.equal(game.body[0].x, x + 1)
  press('W')
  press('ArrowDown')
  press('a')
  game.tick(.16)
  assert.equal(game.body[0].y, y - 1)
  game.tick(.16)
  assert.equal(game.body[0].x, x)
  press('s')
  game.tick(.16)
  assert.deepEqual(game.body, start)
  assert.equal(game.active, true)
})

test('crossing the edge wraps and stepping onto the departing tail is safe', () => {
  const game = createSnake({width: 960, height: 600})
  game.key('d', true)
  const y = game.body[0].y
  for (let i = 0; i < 32 && game.body[0].x; i++) game.tick(.16)
  assert.equal(game.body[0].x, 0)
  assert.equal(game.body[0].y, y)
  const tail = game.body.at(-1)
  game.tick(.16)
  assert.equal(game.body[0], tail)
})

test('swipes and taps steer, cancellation clears queued turns and idle restores autoplay', () => {
  const game = createSnake({width: 960, height: 600})
  const {x, y} = game.body[0]
  game.pointer('down', 40, 100)
  assert.equal(game.active, true)
  game.pointer('move', 40, 150)
  game.pointer('up', 40, 152)
  game.tick(.16)
  assert.equal(game.body[0].y, y + 1)
  game.pointer('down', 20, 500)
  game.pointer('up', 20, 500)
  game.tick(.16)
  assert.equal(game.body[0].x, x - 1)
  game.pointer('down', 20, 500)
  game.pointer('move', 20, 400)
  game.cancel()
  game.pointer('up', 20, 400)
  game.tick(.16)
  assert.equal(game.body[0].x, x - 2)
  assert.equal(game.active, true)
  for (let i = 0; i < 40; i++) game.tick(.1)
  assert.equal(game.active, false)
})
