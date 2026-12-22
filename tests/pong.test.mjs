import assert from 'node:assert/strict'
import test from 'node:test'
import createPong from '../src/game/pong.js'

test('the paddles rally automatically on desktop and phone screens', () => {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    const game = createPong({width, height})
    let returns = 0
    for (let frame = 0; frame < 60 * 30; frame++) {
      const speed = game.ball.vx
      game.tick(1 / 60)
      if (speed * game.ball.vx < 0) returns++
      for (const item of [game.left, game.right, game.ball]) {
        assert.ok(item.y > 0 && item.y < height)
      }
    }
    assert.ok(returns >= 2)
    assert.equal(game.active, false)
  }
})

test('hitting the left paddle sends the ball back, missing gives the right paddle one point', () => {
  const game = createPong({width: 1000, height: 600})
  const {ball, left, right} = game
  game.pointer('down', 0, 300)
  Object.assign(ball, {x: 90, y: 310, vx: -500, vy: 100})
  game.tick(.1)
  assert.ok(ball.vx > 0)
  assert.equal(right.score, 0)

  Object.assign(ball, {x: 90, y: 450, vx: -500, vy: 100})
  game.tick(.1)
  game.pointer('move', 0, 460)
  game.tick(.1)
  game.tick(.1)
  assert.equal(left.score, 0)
  assert.equal(right.score, 1)
  assert.equal(ball.x, 500)
  const resized = createPong({width: 600, height: 1000}, game)
  assert.equal(resized.right.score, 1)
})

test('keys and dragging take over the left paddle until released and idle', () => {
  const game = createPong({width: 1000, height: 600})
  const {left} = game
  assert.equal(game.key('ArrowLeft', true), false)
  assert.equal(game.active, false)
  const start = left.y
  assert.ok(game.key('ArrowUp', true))
  for (let i = 0; i < 50; i++) game.tick(.1)
  assert.ok(left.y < start)
  assert.equal(game.active, true)
  game.key('ArrowUp', false)
  const top = left.y
  game.key('s', true)
  game.tick(.1)
  assert.ok(left.y > top)
  game.cancel()

  game.pointer('down', 500, 300)
  game.pointer('move', 500, 250)
  for (let i = 0; i < 50; i++) game.tick(.1)
  assert.equal(left.y, 250)
  assert.equal(game.active, true)
  game.pointer('up', 500, 250)
  for (let i = 0; i < 41; i++) game.tick(.1)
  assert.equal(game.active, false)
})

test('a slow frame still returns a ball that grazes the paddle', () => {
  const game = createPong({width: 1000, height: 600})
  game.pointer('down', 0, 300)
  Object.assign(game.ball, {x: 65, y: 356, vx: -500, vy: 250})
  game.tick(.1)
  assert.ok(game.ball.vx > 0)
})
