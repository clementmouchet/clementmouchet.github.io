import {gray, pixelSprite, shadedSprite} from './renderer.js'

// Clockwise from the right, matching the four rotations of the face.
const steps = [[1, 0], [0, 1], [-1, 0], [0, -1]]
const controls = [['arrowright', 'd'], ['arrowdown', 's'], ['arrowleft', 'a'], ['arrowup', 'w']]
const scale = [
  '..########..',
  '.#*+++++++#.',
  '#+**======-#',
  '#+*=======-#',
  '#+===++===-#',
  '#+==+**+==-#',
  '#+==+**+==-#',
  '#+===++===-#',
  '#+=======--#',
  '#+======---#',
  '.#--------#.',
  '..########..',
]
const face = [
  '....#####.....',
  '...#ooooo#....',
  '..#ooooxxo#...',
  '.#+oooxxxo##..',
  '#++#ooxxxo#+#.',
  '#+**#oooo#==x#',
  '#++==####===-#',
  '#+===####===-#',
  '#+==#oooo#==x#',
  '#--#ooxxxo#-#.',
  '.##oooxxxo##..',
  '..#ooooxxo#...',
  '...#ooooo#....',
  '....#####.....',
]
const fruit = [
  '.....##..####.',
  '......#.#**+#.',
  '......##+++#..',
  '...###.####...',
  '..#*++###++#..',
  '.#+**++++==-#.',
  '#+**+=======-#',
  '#+*+========-#',
  '#++=========-#',
  '#+=========--#',
  '.#========--#.',
  '.#=======---#.',
  '..#----#---#..',
  '...####.###...',
]

function headSprite(direction) {
  let rows = face
  while (direction--) rows = rows.map((_, i) => rows.map(row => row[i]).reverse().join(''))
  return pixelSprite(rows, {
    '#': gray[1], '+': gray[6], '*': gray[8], '=': gray[5], '-': gray[3], o: gray[8], x: gray[0],
  })
}

export default function createSnake({ctx, width, height, visibility = () => 1}) {
  const size = Math.max(12, Math.min(width / 14, height / 13, Math.max(width, height) / 32))
  const cols = Math.max(14, Math.round(width / size))
  const rows = Math.max(13, Math.round(height / size))
  const w = width / cols, h = height / rows
  const board = Array.from({length: cols * rows}, (_, i) => {
    const x = i % cols, y = Math.floor(i / cols)
    return {x, y, clear: visibility(x * w, y * h, w, h, size) > .6}
  })
  const body = [], turns = []
  const keys = new Set()
  let apple, direction, gesture, idle = 4, elapsed = 0, time = 0

  function cell(x, y) {
    return board[(y + rows) % rows * cols + (x + cols) % cols]
  }

  function placeApple() {
    const free = board.filter(tile => !body.includes(tile))
    const clear = free.filter(tile => tile.clear)
    const choices = clear.length ? clear : free
    apple = choices[Math.floor(Math.random() * choices.length)]
  }

  // Coil around the profile on wide screens and below it on phones.
  function start() {
    direction = 0
    turns.length = 0
    body.length = 0
    const top = Math.min(rows - 4, Math.floor(rows * .78)), bottom = rows - 2
    const bend = Math.round(cols * .4), left = Math.round(cols * .21)
    // On short screens the links may cover the middle of this row.
    const head = cell(Math.round(cols * .6), top)
    body.push(board.find(tile => tile.y === top && tile.x >= head.x && tile.clear) ?? head)
    function extend(x, y) {
      let end = body.at(-1)
      while (end.x !== x || end.y !== y) {
        end = cell(end.x + Math.sign(x - end.x), end.y + Math.sign(y - end.y))
        body.push(end)
      }
    }
    extend(bend, top)
    extend(bend, bottom)
    extend(left, bottom)
    extend(left, top)
    extend(1, top)
    if (cols >= 24) {
      const middle = Math.floor(rows / 2)
      extend(1, middle)
      extend(4, middle)
      extend(4, Math.floor(rows / 4))
    } else extend(1, bottom)
    apple = cell(Math.floor(cols * .86), Math.floor(rows * .26))
    if (!apple.clear) placeApple()
  }
  start()

  // Breadth-first search keeps the first turn on each shortest route. Prefer
  // visible paths, but allow crossing behind the profile on narrow screens.
  function chase(visibleOnly) {
    const queue = [body[0]]
    const first = new Map(body.slice(0, -1).map(tile => [tile, null]))
    for (const tile of queue) {
      for (const [i, [dx, dy]] of steps.entries()) {
        const next = cell(tile.x + dx, tile.y + dy)
        if (first.has(next) || (visibleOnly && !next.clear)) continue
        const turn = first.get(tile) ?? i
        if (next === apple) return turn
        first.set(next, turn)
        queue.push(next)
      }
    }
    // The tail vacates its cell on this move, so it's a safe fallback.
    if (!visibleOnly) return first.get(body.at(-1)) ?? first.get(queue[1])
  }

  function advance() {
    const turn = idle < 4 ? turns.shift() : chase(true) ?? chase(false)
    direction = turn ?? direction
    const [dx, dy] = steps[direction]
    const next = cell(body[0].x + dx, body[0].y + dy)
    if (next !== apple) body.pop()
    if (body.includes(next)) return start()
    body.unshift(next)
    if (body.length === board.length) start()
    else if (next === apple) placeApple()
  }

  function tick(seconds) {
    idle = keys.size || gesture ? 0 : idle + seconds
    time += seconds
    elapsed += seconds
    while (elapsed >= .16) {
      elapsed -= .16
      advance()
    }
  }

  // Buffer quick corners, but never turn back into the neck.
  function steer(turn) {
    idle = 0
    const last = turns.at(-1) ?? direction
    if (turns.length < 2 && turn % 2 !== last % 2) turns.push(turn)
  }

  function key(key, down) {
    const name = key.toLowerCase()
    const turn = controls.findIndex(pair => pair.includes(name))
    if (turn < 0) return false
    if (!down) keys.delete(name)
    else if (!keys.has(name)) {
      keys.add(name)
      steer(turn)
    }
    return true
  }

  function pointer(type, x, y) {
    if (type === 'down') {
      gesture = {x, y}
      idle = 0
    } else if (gesture) {
      let dx = x - gesture.x, dy = y - gesture.y
      const swipe = Math.hypot(dx, dy) >= 14
      if (swipe || (type === 'up' && !gesture.swiped)) {
        if (!swipe) {
          dx = x - (body[0].x + .5) * w
          dy = y - (body[0].y + .5) * h
        }
        steer(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : (dy > 0 ? 1 : 3))
        gesture = {x, y, swiped: true}
      }
      if (type === 'up') gesture = null
    }
  }

  function cancel() {
    keys.clear()
    gesture = null
    turns.length = 0
  }

  let sprites
  function draw(darkMode) {
    sprites ??= {
      apple: shadedSprite(fruit, 3),
      heads: steps.map((_, i) => headSprite(i)),
      scales: [3, 5, 6].map(tone => shadedSprite(scale, tone)),
    }
    function paint(image, {x, y}, factor = 1) {
      const left = Math.round((x + .5 - factor / 2) * w)
      const top = Math.round((y + .5 - factor / 2) * h)
      const width = Math.round((x + .5 + factor / 2) * w) - left
      const height = Math.round((y + .5 + factor / 2) * h) - top
      const alpha = visibility(left, top, width, height, size)
      ctx.globalAlpha = idle < 4 ? Math.max(.35, alpha) : alpha
      ctx.drawImage(image, left, top, width, height)
    }
    ctx.save()
    paint(sprites.apple, apple, 1.12 + .06 * Math.sin(time * 5))
    for (let i = body.length - 1; i > 0; i--) {
      const taper = Math.min(1, .4 + .2 * (body.length - i))
      const {x, y} = body[i]
      paint(sprites.scales[(x + y) % 3], body[i], taper)
    }
    const head = body[0]
    paint(sprites.heads[direction], head, 1.2)
    if (time % 1.2 < .42) {
      const [dx, dy] = steps[direction]
      const p = size / 12
      ctx.fillStyle = darkMode ? gray[7] : gray[1]
      for (const [a, b] of [[7, 0], [8, 0], [9, 0], [10, -1], [10, 1]]) {
        const x = (head.x + .5) * w + (a * dx + b * dy - .5) * p
        const y = (head.y + .5) * h + (a * dy + b * dx - .5) * p
        ctx.fillRect(Math.round(x), Math.round(y), Math.ceil(p), Math.ceil(p))
      }
    }
    ctx.restore()
  }

  return {
    body, tick, draw, key, pointer, cancel,
    get active() { return idle < 4 },
    get apple() { return apple },
  }
}
