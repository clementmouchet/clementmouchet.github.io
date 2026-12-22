import {gray, shadedSprite, tones} from './renderer.js'

// A stud spans twelve pixels. The three rows above the face interlock
// with the brick on the next course.
function sprite(tone, studs, outline) {
  const width = 12 * studs
  const face = '#+' + '='.repeat(width - 4) + '-#'
  return shadedSprite([
    '...######...'.repeat(studs),
    '...#*++-#...'.repeat(studs),
    '...#+==-#...'.repeat(studs),
    '#'.repeat(width),
    '#*' + '+'.repeat(width - 3) + '#',
    '#+***' + '='.repeat(width - 7) + '-#',
    '#+*' + '='.repeat(width - 5) + '-#',
    ...Array(4).fill(face),
    '#+' + '='.repeat(width - 7) + '-=--#',
    '#+' + '='.repeat(width - 8) + '-=---#',
    '#' + '-'.repeat(width - 2) + '#',
    '#'.repeat(width),
  ], tone, outline)
}

// One column per stud. A brick can bridge a gap but must touch the wall.
export default function createBricks({ctx, width, height, visibility}) {
  const targetSize = Math.max(12, Math.min(height / 22, Math.max(24, width / 42)))
  const cols = Math.max(16, Math.round(width / targetSize))
  const size = width / cols
  const rows = height / size
  const wall = []
  const flying = []
  const heights = Array(cols).fill(0)
  const palette = Object.keys(tones)
  let selected, dragging, idle = 4, scroll = 0

  // Build higher at the sides, leaving the middle open for the profile.
  function goal(x) {
    const edge = Math.abs(2 * x / cols - 1)
    return rows * (.09 + .24 * edge ** 3)
  }

  function landing(x, studs) {
    return Math.max(...heights.slice(x, x + studs))
  }

  function place(brick) {
    const {x, studs} = brick
    brick.level = landing(x, studs)
    heights.fill(brick.level + 1, x, x + studs)
    wall.push(brick)
  }

  // Start with a bonded wall, offsetting the joints on successive courses.
  for (let level = 0; level < goal(0); level++) {
    let index = 0
    for (let x = 0; x < cols;) {
      const studs = Math.min(cols - x, 2 + (x + level) % 3)
      if (level < goal(x + studs / 2)) {
        const color = palette[(index + 2 * level) % palette.length]
        place({x, studs, color})
      }
      index++
      x += studs
    }
  }

  // Stagger the first deliveries around the portrait, even when motion is paused.
  function start(x, y, studs, color) {
    flying.push({x: Math.round(x * (cols - studs)), level: rows * (1 - y) - 1, studs, color})
  }
  start(.05, .22, 3, 'v')
  start(.96, .31, 2, 'a')
  start(.45, .13, 3, 'g')
  if (cols >= 25) {
    start(.16, .63, 2, 'm')
    start(.82, .55, 4, 'p')
  }

  function spawn() {
    const studs = 2 + Math.floor(Math.random() * 3)
    let best = -Infinity, x = 0
    // Prefer flat, unfinished sections with room for the incoming brick.
    for (let i = 0; i <= cols - studs; i++) {
      const level = landing(i, studs)
      const busy = flying.some(b => i < b.x + b.studs && i + studs > b.x)
      const gaps = heights.slice(i, i + studs).reduce((sum, h) => sum + level - h, 0)
      const score = goal(i + studs / 2) - level - gaps + Math.random() - (busy ? rows : 0)
      if (score > best) {
        best = score
        x = i
      }
    }
    const color = palette[Math.floor(Math.random() * palette.length)]
    flying.push({x, studs, level: rows + 1, color})
  }

  function snap(brick) {
    place(brick)
    flying.splice(flying.indexOf(brick), 1)
    if (selected === brick) {
      selected = null
      dragging = false
    }
    // Slide the base out of view as construction advances.
    if (brick.level > goal(brick.x + brick.studs / 2) + 1) {
      for (const b of wall) b.level--
      for (let i = wall.length - 1; i >= 0; i--) {
        if (wall[i].level < -1) wall.splice(i, 1)
      }
      heights.forEach((h, i) => heights[i] = Math.max(0, h - 1))
      scroll = 1
    }
    spawn()
  }

  function tick(seconds) {
    scroll = Math.max(0, scroll - seconds * 4)
    if (!dragging) idle += seconds
    if (idle >= 4) selected = null
    for (const brick of [...flying]) {
      if (brick === selected) continue
      brick.level -= seconds * rows / 10
      if (brick.level <= landing(brick.x, brick.studs)) snap(brick)
    }
  }

  function move(x) {
    idle = 0
    selected.x = Math.min(cols - selected.studs, Math.max(0, Math.round(x)))
    selected.level = Math.max(selected.level, landing(selected.x, selected.studs) + 1)
  }

  function key(key, down) {
    if (!down || !['ArrowLeft', 'ArrowRight', ' '].includes(key)) return false
    selected ??= flying.reduce((a, b) => a.level < b.level ? a : b)
    idle = 0
    if (key === ' ') snap(selected)
    else move(selected.x + (key === 'ArrowRight' ? 1 : -1))
    return true
  }

  function pointer(type, x, y) {
    if (type === 'down') {
      dragging = true
      const distance = b => Math.hypot((b.x + b.studs / 2) * size - x, height - (b.level + .5) * size - y)
      selected = flying.reduce((a, b) => distance(a) < distance(b) ? a : b)
    }
    if (!dragging) return
    selected.level = Math.min(rows - 1.3, (height - y) / size - .5)
    move(x / size - selected.studs / 2)
    if (type === 'up') snap(selected)
  }

  // Reuse a single sprite for each brick size and color.
  const sprites = new Map()
  function drawBrick(brick, offset, darkMode) {
    const {x, studs, level, color} = brick
    const left = Math.round(size * x)
    const top = Math.round(height - (level + 1 + offset) * size)
    if (top >= height) return
    const width = Math.round(size * (x + studs)) - left
    const active = brick === selected
    const tone = active ? (darkMode ? 2 : 7) : tones[color]
    const key = `${tone}-${studs}-${active}`
    if (!sprites.has(key)) {
      const outline = active ? gray[darkMode ? 8 : 0] : undefined
      sprites.set(key, sprite(tone, studs, outline))
    }
    const y = top - Math.round(size / 4)
    const h = Math.round(height - (level + offset) * size) - y
    ctx.globalAlpha = Math.max(active ? .4 : 0, visibility(left, y, width, h, size))
    ctx.drawImage(sprites.get(key), left, y, width, h)
  }

  function draw(darkMode) {
    ctx.save()
    for (const brick of wall) drawBrick(brick, scroll, darkMode)
    if (selected) {
      const {x, studs} = selected
      const top = height - (landing(x, studs) + 1 + scroll) * size
      ctx.globalAlpha = .3
      ctx.fillStyle = darkMode ? gray[8] : gray[0]
      ctx.fillRect(Math.round(x * size), Math.round(top), Math.round(studs * size), Math.round(size))
    }
    for (const brick of flying) drawBrick(brick, 0, darkMode)
    ctx.restore()
  }

  return {
    wall, flying, tick, draw, key, pointer,
    get active() { return idle < 4 },
    cancel() {
      dragging = false
      selected = null
    },
  }
}
