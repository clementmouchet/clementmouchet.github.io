import {gray, pixelSprite} from './renderer.js'

function createSprites() {
  const ink = {'#': gray[1], x: gray[0], '-': gray[3], '=': gray[5], '+': gray[6], '*': gray[8], o: gray[7]}
  const sprite = rows => pixelSprite(rows, ink)
  const mirror = rows => rows.map(row => [...row].reverse().join(''))
  const bothWays = rows => [sprite(rows), sprite(mirror(rows))]

  // The shirt stays facing the viewer so its prompt always reads >_.
  const body = [
    '..*+=-..',
    '..++=-..',
    '.=oooo=.',
    '=o+++++-',
    '=ox++x+-',
    '=o+++++-',
    '=+x++x+-',
    '.=+xx+=.',
    '..-++-..',
    '*+----+#',
    '#-*----#',
    '#--*---#',
    '#-*-**-#',
    '#------#',
    '+++++++#',
  ]
  const down = [...Array(9).fill('....'), '+...', '=+..', '-=+.', '.-=.', '.++-', '.-.=']
  const wave = [...Array(5).fill('....'), '.=.-', '.=+-', '.=-#', '.+-#', '-=-#', '###.']
  const stride = ['...---...---....', '..#++#...#++#...', '..####...####...']
  const step = ['.....---#--.....', '.....#++###.....', '.....####.......']
  const hang = ['....---..---....', '....#++..#++....', '....###..###....']

  function figure(legs, left, right) {
    const facing = (back, front, feet) => {
      const arm = mirror(back)
      const rows = body.map((row, i) => (arm[i] ?? '....') + row + (front[i] ?? '....'))
      return sprite([...rows, ...feet])
    }
    return [facing(left, right, legs), facing(right, left, mirror(legs))]
  }

  return {
    figures: [
      figure(stride, down, wave),
      figure(step, down, [...wave.slice(1), '##..']),
      figure(hang, wave, wave),
    ],
    canopy: sprite([
      '......########......',
      '....##*++==++-##....',
      '..##*++==--=+++-##..',
      '.#*++===----==+++-#.',
      '#++===--------===+-#',
      '#####.########.#####',
      '..#..#........#..#..',
      '..#..#........#..#..',
      '...#.#........#.#...',
      '...#.#........#.#...',
      '....#..........#....',
    ]),
    turn: bothWays([
      '...=...',
      '...==..',
      '======.',
      '=======',
      '======.',
      '...==..',
      '...=...',
    ]),
    gates: bothWays([
      '....#########....',
      '..##*+++++++-##..',
      '.#*++======---=#.',
      '.#++#########--#.',
      '#*+#xxxxxxxxx#=-#',
      '#++#xxxx*xxxx#=-#',
      '#+=#xxx**xxxx#=-#',
      '#+=#xx******x#=-#',
      '#+=#x*******x#=-#',
      '#+=#xx******x#=-#',
      '#+=#xxx**xxxx#=-#',
      '#+=#xxxx*xxxx#=-#',
      '#+=#xxxxxxxxx#=-#',
      '#--#xxxxxxxxx#--#',
      '####xxxxxxxxx####',
    ]),
    rocks: [0, 1].map(i => sprite([
      '############',
      '#*++++++++=#',
      '#+++====---#',
      '#==---==--##',
      i ? '.##--##--##.' : '..##---##...',
      i ? '...##..##...' : '....###.....',
    ])),
    grass: sprite([
      '....-....',
      '.=..-..=.',
      '..=.-.=..',
      '...---...',
    ]),
  }
}

// A brigade marches across the upper islands, parachutes down at the
// launch pad and needs a turn back toward the exit on the lower islands.
export default function createBrigade({width, height, ctx, visibility}) {
  const pixel = Math.max(1, Math.min(6, Math.round(Math.min(width / 205, height / 215))))
  const top = {y: Math.round(height * .2), left: width * .30, right: width * .42, dir: 1, uses: 0}
  const bottom = {y: Math.round(height * .88), left: width * .49, right: width * .61, dir: -1, uses: 0}
  const gate = width * .09, launch = width * .81, end = width * .96
  const bots = []
  const keys = new Set()
  let rescued = 0, release = 1.8, time = 0, idle = 4

  function spawn(position, deck = top) {
    const bot = {x: width * position, y: deck.y, deck, dir: deck.dir, turn: 0}
    bots.push(bot)
    return bot
  }

  // Start mid-rescue so the route is visible even with reduced motion.
  spawn(.16)
  spawn(.26)
  spawn(.48)
  spawn(.70)
  const glider = spawn(.81)
  glider.y = height * .4
  glider.gliding = true
  spawn(.75, bottom)
  spawn(.33, bottom)

  function bridge(deck) {
    if (deck.uses) return
    deck.uses = 3
    deck.built = time
  }

  function turn(bot) {
    bot.dir *= -1
    bot.turn = .6
  }

  function key(key, down) {
    if (!['ArrowUp', 'ArrowDown', ' '].includes(key)) return false
    if (!down) keys.delete(key)
    else if (!keys.has(key)) {
      keys.add(key)
      idle = 0
      if (key === 'ArrowUp') bridge(top)
      else if (key === 'ArrowDown') bridge(bottom)
      else {
        const incoming = bots.filter(b => (b.gliding || b.deck === bottom) && !b.falling && b.dir > 0)
        // Give priority to the bot closest to walking off the far edge.
        const next = incoming.sort((a, b) => b.x - a.x || b.y - a.y)[0]
        if (next) turn(next)
      }
    }
    return true
  }

  function pointer(type, x, y) {
    if (type !== 'down') return
    idle = 0
    for (const deck of [top, bottom]) {
      if (!deck.uses && x >= deck.left - 4 && x <= deck.right + 4 &&
          Math.abs(y - deck.y) < Math.max(32, 10 * pixel)) {
        bridge(deck)
        return
      }
    }
    let nearest, distance = Math.max(32, 12 * pixel)
    for (const bot of bots) {
      const d = Math.hypot(x - bot.x, y - bot.y + pixel * 9)
      if (!bot.falling && d < distance) {
        nearest = bot
        distance = d
      }
    }
    if (nearest) turn(nearest)
  }

  function onBridge(bot) {
    return bot.x > bot.deck.left && bot.x < bot.deck.right
  }

  function walk(bot, seconds) {
    const {deck} = bot
    if (idle >= 4) {
      if (bot.dir !== deck.dir && (deck === top || bot.x >= width * .90)) turn(bot)
      const distance = deck === top ? deck.left - bot.x : bot.x - deck.right
      if (distance >= 0 && distance < width * .08) bridge(deck)
    }

    const crossing = onBridge(bot)
    bot.x += seconds * width * .1 * bot.dir
    if (crossing && !onBridge(bot) && deck.uses) deck.uses--
    if (deck === bottom && bot.x <= gate) {
      rescued++
      return false
    }
    if (deck === top && bot.x >= launch) {
      bot.x = launch
      bot.gliding = true
    } else if (bot.x < width * .04 || bot.x > end || (onBridge(bot) && !deck.uses)) {
      bot.falling = true
      bot.speed = 0
    }
    return true
  }

  function tick(seconds) {
    time += seconds
    idle += seconds
    release -= seconds
    if (release <= 0) {
      spawn(.09)
      release += 2.2
    }
    for (let i = bots.length - 1; i >= 0; i--) {
      const bot = bots[i]
      bot.turn -= seconds
      if (bot.falling) {
        bot.speed += seconds * height * 2
        bot.y += bot.speed * seconds
        if (bot.y > height + pixel * 18) bots.splice(i, 1)
      } else if (bot.gliding) {
        bot.y = Math.min(bottom.y, bot.y + seconds * height * .42)
        if (bot.y === bottom.y) {
          bot.deck = bottom
          bot.gliding = false
        }
      } else if (!walk(bot, seconds)) bots.splice(i, 1)
    }
  }

  let sprites
  function paint(image, x, y, opacity = 1, w = image.width * pixel) {
    const h = image.height * pixel
    const left = Math.round(x - w / 2), y0 = Math.round(y - h)
    ctx.globalAlpha = opacity * visibility(left, y0, w, h, pixel * 6)
    ctx.drawImage(image, left, y0, w, h)
  }

  function island(from, to, y) {
    const count = Math.max(1, Math.round((to - from) / (pixel * 12)))
    const size = (to - from) / count
    for (let i = 0; i < count; i++) {
      const left = Math.round(from + i * size)
      const w = Math.round(from + (i + 1) * size) - left
      const x = left + w / 2
      paint(sprites.rocks[i % 2], x, y + pixel * 6, .8, w)
      if (i % 5 === 2) paint(sprites.grass, x, y, .8)
    }
  }

  function lamps(center, y, count, lit, darkMode) {
    ctx.fillStyle = gray[darkMode ? 8 : 0]
    for (let i = 0; i < count; i++) {
      const x = center + ((i - (count - 1) / 2) * 3 - 1) * pixel
      ctx.globalAlpha = (i < lit ? .9 : .16) * visibility(x, y, pixel * 2, pixel * 2)
      ctx.fillRect(Math.round(x), y, pixel * 2, pixel * 2)
    }
  }

  function road(deck, edge, darkMode) {
    const {left, right, y, uses} = deck
    island(width * .04, left, y)
    island(right, edge, y)
    if (uses) lamps((left + right) / 2, y + pixel * 4, 3, uses, darkMode)
    const steps = Math.max(4, Math.round((right - left) / (5 * pixel)))
    const size = (right - left) / steps
    for (let i = 0; i < steps; i++) {
      const x = deck === top ? left + size * (i + .5) : right - size * (i + .5)
      const built = uses && i <= steps * (time - deck.built) * 2
      ctx.globalAlpha = (built ? .9 : .28) * visibility(x, y, size, pixel)
      ctx.fillStyle = gray[darkMode ? 7 : 1]
      ctx.fillRect(Math.round(x - size * .4), y, Math.ceil(size * .8), pixel)
      if (built) {
        ctx.fillStyle = gray[3 + uses]
        ctx.fillRect(Math.round(x - size * .4), y + pixel, Math.ceil(size * .8), pixel * 2)
      }
    }
  }

  function draw(darkMode) {
    sprites ??= createSprites()
    ctx.save()
    road(top, launch, darkMode)
    road(bottom, end, darkMode)
    paint(sprites.gates[1], gate, top.y)
    paint(sprites.gates[0], gate, bottom.y)
    // Count rescues in groups of eight under the exit.
    lamps(gate, bottom.y + pixel * 7, 8, (rescued - 1) % 8 + 1, darkMode)
    for (const {x, y, dir, gliding, falling, turn} of bots) {
      const facing = dir > 0 ? 0 : 1
      const pose = gliding || falling ? 2 : Math.floor(time * 6 + x / width * 5) % 2
      if (gliding) paint(sprites.canopy, x, y - 13 * pixel)
      if (turn > 0) paint(sprites.turn[facing], x, y - (gliding ? 26 : 20) * pixel, Math.min(1, turn * 3))
      paint(sprites.figures[pose][facing], x, y)
    }
    ctx.restore()
  }

  return {
    bots, top, bottom, tick, draw, key, pointer,
    cancel() { keys.clear() },
    get rescued() { return rescued },
    get active() { return idle < 4 },
  }
}
