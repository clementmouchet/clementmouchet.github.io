import {gray, pixelSprite, shadedSprite} from './renderer.js'

// Each row of a score digit is three pixels wide.
const digits = [
  [7, 5, 5, 5, 7], [2, 6, 2, 2, 7], [7, 1, 7, 4, 7], [7, 1, 7, 1, 7], [5, 5, 7, 1, 1],
  [7, 4, 7, 1, 7], [7, 4, 7, 5, 7], [7, 1, 1, 1, 1], [7, 5, 7, 5, 7], [7, 5, 7, 1, 7],
]

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value))
}

export default function createPong({width, height, ctx, visibility}, previous) {
  const size = Math.min(24, width / 32, height / 36)
  const radius = size * .65
  const half = Math.min(size * 6, height * .095)
  const top = Math.min(height * .2, Math.max(18, height * .04) + 56)
  const bottom = height * .96
  const inset = width * .045
  const left = {x: inset, y: height * .78, tone: 3, score: previous?.left.score ?? 0}
  const right = {x: width - inset, y: height * .32, tone: 6, score: previous?.right.score ?? 0}
  const ball = {x: width * .24, y: height * .76, vx: width * .42, vy: height * .29}
  const trail = Array.from({length: 8}, (_, i) => ({
    x: ball.x - ball.vx * (i + 1) / 40,
    y: ball.y - ball.vy * (i + 1) / 40,
  }))

  const keys = new Set()
  let dragging = false
  let idle = 4
  function move(y) {
    left.y = clamp(y, top + half, bottom - half)
    idle = 0
  }

  function key(key, down) {
    const name = key.toLowerCase()
    if (!['arrowup', 'arrowdown', 'w', 's'].includes(name)) return false
    if (!down) keys.delete(name)
    else if (!keys.has(name)) {
      keys.add(name)
      move(left.y + (name === 'arrowup' || name === 'w' ? -size : size))
    }
    return true
  }

  function pointer(type, x, y) {
    dragging = type !== 'up'
    move(y)
  }

  function cancel() {
    dragging = false
    keys.clear()
  }

  function chase(paddle, seconds) {
    // Recover toward the middle and commit to the return in the last third.
    const distance = (paddle.x - ball.x) * Math.sign(ball.vx)
    const center = (top + bottom) / 2
    const target = distance > 0 && distance < width * .3 ? ball.y : center + (ball.y - center) * .35
    const step = height * seconds * .36
    paddle.y = clamp(paddle.y + clamp(target - paddle.y, -step, step), top + half, bottom - half)
  }

  function advanceBall(seconds) {
    ball.x += ball.vx * seconds
    ball.y += ball.vy * seconds
    const wall = ball.vy < 0 ? top + radius : bottom - radius
    if ((ball.y - wall) * ball.vy > 0) {
      ball.y = 2 * wall - ball.y
      ball.vy *= -1
    }
  }

  function tick(seconds) {
    const paddle = ball.vx < 0 ? left : right
    const startY = paddle.y
    idle += seconds
    if (keys.size) {
      const up = keys.has('arrowup') || keys.has('w')
      const down = keys.has('arrowdown') || keys.has('s')
      move(left.y + (down - up) * height * seconds * .86)
    } else if (dragging) idle = 0
    else if (idle >= 4) chase(left, seconds)
    chase(right, seconds)

    if (!trail.length || Math.hypot(ball.x - trail[0].x, ball.y - trail[0].y) >= size * .8) {
      trail.unshift({x: ball.x, y: ball.y})
      if (trail.length > 8) trail.pop()
    }
    // Test both positions at the instant the ball reaches the paddle.
    const face = paddle.x - Math.sign(ball.vx) * (size / 2 + radius)
    const contact = (face - ball.x) / ball.vx
    if (contact > 0 && contact <= seconds) {
      advanceBall(contact)
      const y = startY + (paddle.y - startY) * contact / seconds
      const offset = (ball.y - y) / (half + radius)
      if (Math.abs(offset) <= 1) {
        ball.vx = -Math.sign(ball.vx) * Math.min(width * .72, Math.abs(ball.vx) * 1.09)
        ball.vy = Math.sign(offset || ball.vy) * height * (.26 + Math.abs(offset) * .32)
      }
      seconds -= contact
    }
    advanceBall(seconds)

    if (ball.x < -radius || ball.x > width + radius) {
      const scorer = ball.x < 0 ? right : left
      if (++scorer.score === 10) left.score = right.score = 0
      ball.x = width / 2
      ball.y = height * .81
      ball.vx = Math.sign(ball.vx) * width * .42
      ball.vy = -height * (.24 + Math.random() * .15)
      trail.length = 0
    }
  }

  // The grips and end caps stay square even on a tall, narrow court.
  function paddleSprite(tone) {
    const shaft = Array(Math.max(1, Math.round(half * 8 / size) - 7)).fill('#+====-#')
    return shadedSprite([
      '.######.', '#*+++++#', '#+*===-#', '#+*===-#', '#+====-#',
      ...shaft,
      '#+----=#', '#+====-#', '#+----=#', '#+====-#', '#+----=#',
      ...shaft,
      '#+====-#', '#+===--#', '#------#', '.######.',
    ], tone)
  }

  let ballSprite
  function draw(darkMode) {
    const pixel = Math.max(1, Math.round(Math.min(width / 62, height / 94, 12)))
    const scoreTop = Math.round(width < 600 ? top + 4 : height * .04)
    const mid = Math.round(width / 2)
    ctx.save()
    const ink = darkMode ? gray[7] : gray[1]
    ctx.fillStyle = ink
    for (let y = scoreTop; y < bottom; y += pixel * 2.5) {
      ctx.globalAlpha = .24 * visibility(mid, y, pixel, pixel)
      ctx.fillRect(Math.round(mid - pixel / 4), Math.round(y), Math.round(pixel / 2), Math.round(pixel * 1.4))
    }
    for (const paddle of [left, right]) {
      const x = mid + (paddle === left ? -7 : 4) * pixel
      ctx.globalAlpha = .75 * visibility(x, scoreTop, pixel * 3, pixel * 5, 10)
      digits[paddle.score].forEach((bits, row) => {
        for (let i = 0; i < 3; i++) {
          if (bits & (4 >> i)) ctx.fillRect(x + pixel * i, scoreTop + row * pixel, pixel, pixel)
        }
      })
      const px = paddle.x - size / 2
      const py = paddle.y - half
      paddle.sprite ??= paddleSprite(paddle.tone)
      ctx.globalAlpha = Math.max(.7, visibility(px, py, size, half * 2, 8))
      ctx.drawImage(paddle.sprite, Math.round(px), Math.round(py), Math.round(size), Math.round(half * 2))
    }
    trail.forEach(({x, y}, i) => {
      const r = radius * (1 - i / 9)
      ctx.globalAlpha = .48 * r / radius * visibility(x - r, y - r, r * 2, r * 2)
      ctx.fillRect(Math.round(x - r), Math.round(y - r), Math.round(r * 2), Math.round(r * 2))
    })
    const x = ball.x - radius
    const y = ball.y - radius
    const d = radius * 2
    ballSprite ??= pixelSprite([
      '..####..',
      '.#++++#.',
      '#+**===#',
      '#+*===-#',
      '#+====-#',
      '#====--#',
      '.#----#.',
      '..####..',
    ], {'#': gray[0], '*': gray[8], '+': gray[7], '=': gray[5], '-': gray[3]})
    ctx.globalAlpha = Math.max(.32, visibility(x, y, d, d))
    ctx.drawImage(ballSprite, Math.round(x), Math.round(y), Math.round(d), Math.round(d))
    ctx.restore()
  }

  return {ball, left, right, tick, draw, key, pointer, cancel, get active() { return idle < 4 }}
}
