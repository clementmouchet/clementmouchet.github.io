import {gray, pixelSprite} from './renderer.js'

// Each little drone has a highlighted shell, a shaded edge and a glass visor.
const hulls = [4, 6, 3]
const drones = [
  [
    '......+......',
    '.....###.....',
    '...**####+...',
    '..########+..',
    '##+xxoooxx+##',
    '++#xxoooxx#++',
    '..++#####++..',
    '....+++++....',
    '....+...+....',
  ],
  [
    '...##...##...',
    '....+...+....',
    '#..**####+..#',
    '###+++++++###',
    '.+#xoxxxox#+.',
    '..+xoxxxox+..',
    '...######+...',
    '..++..+..++..',
    '.++.......++.',
  ],
  [
    '....***#+....',
    '...######+...',
    '...xoxxxox...',
    '.##xoxxxox#+.',
    '############+',
    '.+++++++++++.',
    '...+###+##...',
    '...++...++...',
    '....+...+....',
  ],
]

const rocket = [
  '......+......',
  '.....+*+.....',
  '.....+#+.....',
  '....+ooo+....',
  '..+.+oxo+.+..',
  '.+*+*+++*+*+.',
  '.+#########+.',
  '+*##+++++##*+',
  '+++..###..+++',
  '.....a*a.....',
  '......a......',
]

function sprite({pattern, tone}) {
  return pixelSprite(pattern, {
    '#': gray[tone], '+': gray[1], '*': gray[8], x: gray[0], o: gray[7], a: gray[4],
  })
}

export default function createInvaders({ctx, width, height, visibility}) {
  const columns = Math.max(5, Math.min(12, Math.round(width / 110)))
  const spacing = width / (columns + 1)
  const pixel = Math.max(1, Math.min(7, Math.floor(Math.min(spacing / 19, height / 145))))
  // On phones the header buttons extend past the center of the playfield.
  const top = width < 550 ? Math.max(18, height * .04) + 44 + 11 * pixel : Math.max(height * .09, 86)
  const ship = {x: spacing, y: height - Math.max(height * .09, 10 * pixel), tone: 5, pattern: rocket}
  const aliens = []
  const shots = [{x: ship.x, y: height * .64, enemy: false}]
  const bursts = []
  const keys = new Set()
  let time = 0, idle = 4, wave = 0, cooldown = 0, incoming = 1, respawn = 0
  let dragging = false

  // The formation curves up over the profile and down along the outer edges.
  function launch() {
    for (let row = 2; row >= 0; row--) {
      for (let i = 0; i < columns; i++) {
        const edge = 2 * i / (columns - 1) - 1
        if (row === 2 && Math.abs(edge) < .38) continue
        const x = spacing * (i + 1)
        const y = Math.min(height * .2, top) + row * pixel * 13 + edge ** 2 * Math.min(height * .18, width * .12)
        const type = (row + wave) % drones.length
        aliens.push({x, y, home: x, pattern: drones[type], tone: hulls[type]})
      }
    }
    wave++
  }
  launch()

  function steer(x) {
    ship.x = Math.max(10 * pixel, Math.min(width - 10 * pixel, x))
  }

  function takeOver() {
    if (idle >= 4) cooldown = 0
    idle = 0
  }

  function fire() {
    if (cooldown > 0 || respawn > 0) return
    shots.push({x: ship.x, y: ship.y - 7 * pixel, enemy: false})
    cooldown = idle < 4 ? .19 : .75
  }

  function key(key, down) {
    const name = key.toLowerCase()
    if (!['arrowleft', 'arrowright', 'a', 'd', ' '].includes(name)) return false
    if (!down) keys.delete(name)
    else if (!keys.has(name)) {
      takeOver()
      keys.add(name)
      if (name === ' ') fire()
      else steer(ship.x + (name === 'a' || name === 'arrowleft' ? -2 : 2) * pixel)
    }
    return true
  }

  function pointer(type, x) {
    dragging = type !== 'up'
    if (!dragging) return
    takeOver()
    steer(x)
    fire()
  }

  function cancel() {
    keys.clear()
    dragging = false
  }

  function drift(t) {
    return spacing * .47 * Math.sin(t * .75)
  }

  function tick(seconds) {
    time += seconds
    idle = keys.size || dragging ? 0 : idle + seconds
    cooldown -= seconds
    incoming -= seconds
    respawn -= seconds
    for (const alien of aliens) alien.x = alien.home + drift(time)

    const step = Math.max(width * .55, 250) * seconds
    if (idle < 4) {
      const left = keys.has('a') || keys.has('arrowleft')
      const right = keys.has('d') || keys.has('arrowright')
      steer(ship.x + (right - left) * step)
      if (dragging || keys.has(' ')) fire()
    } else {
      const target = aliens[0]
      const flight = (ship.y - target.y - 7 * pixel) / height
      const distance = target.home + drift(time + flight) - ship.x
      steer(ship.x + Math.max(-step, Math.min(step, distance)))
      if (Math.abs(distance) < 3 * pixel) fire()
    }
    if (incoming <= 0) {
      const {x, y} = aliens[Math.floor(Math.random() * aliens.length)]
      shots.push({x, y, enemy: true})
      incoming = 1.65
    }

    for (let i = shots.length - 1; i >= 0; i--) {
      const shot = shots[i]
      const from = shot.y
      shot.y += (shot.enemy ? .38 : -1) * height * seconds
      // Sweep the full path so a slow frame can't skip a small target.
      let hit
      if (shot.enemy) {
        if (respawn <= 0 && from <= ship.y && shot.y >= ship.y && Math.abs(ship.x - shot.x) <= 8 * pixel) hit = ship
      } else {
        hit = aliens.find(a => from >= a.y && shot.y <= a.y && Math.abs(a.x - shot.x) <= 6 * pixel)
      }
      if (hit) {
        bursts.push({x: hit.x, y: hit.y, age: 0})
        if (shot.enemy) respawn = .7
        else aliens.splice(aliens.indexOf(hit), 1)
      }
      if (hit || shot.y < 0 || shot.y > height) shots.splice(i, 1)
    }
    for (const burst of bursts) burst.age += seconds
    while (bursts[0]?.age > .45) bursts.shift()
    if (!aliens.length) launch()
  }

  const sprites = new Map()
  function drawSprite(body, size) {
    if (!sprites.has(body.pattern)) sprites.set(body.pattern, sprite(body))
    const image = sprites.get(body.pattern)
    const w = image.width * size, h = image.height * size
    const x = Math.round(body.x - w / 2), y = Math.round(body.y - h / 2)
    ctx.globalAlpha = visibility(x, y, w, h, pixel * 5)
    ctx.drawImage(image, x, y, w, h)
  }

  function draw(darkMode) {
    ctx.save()
    for (const alien of aliens) drawSprite(alien, pixel)
    if (respawn <= 0) drawSprite(ship, Math.round(pixel * 1.4))
    ctx.fillStyle = darkMode ? gray[7] : gray[1]
    for (const {x, y, enemy} of shots) {
      const left = Math.round(x - pixel)
      const top = Math.round(y - 2 * pixel)
      ctx.globalAlpha = visibility(left, top, 2 * pixel, 4 * pixel)
      if (enemy) {
        // Incoming bolts zigzag. The ship fires a straight beam.
        for (let i = 0; i < 4; i++) {
          ctx.fillRect(left + (i % 2) * pixel, top + i * pixel, pixel, pixel)
        }
      } else {
        ctx.fillRect(left, top, 2 * pixel, 4 * pixel)
      }
    }
    for (const {x, y, age} of bursts) {
      ctx.globalAlpha = (1 - age / .45) * visibility(x, y, 0, 0)
      for (let i = 0; i < 8; i++) {
        const r = 3 + 22 * age
        const dx = Math.round(Math.cos(i * Math.PI / 4) * r)
        const dy = Math.round(Math.sin(i * Math.PI / 4) * r)
        ctx.fillRect(Math.round(x) + dx * pixel, Math.round(y) + dy * pixel, pixel, pixel)
      }
    }
    ctx.restore()
  }

  return {ship, aliens, shots, get active() { return idle < 4 }, key, pointer, cancel, tick, draw}
}
