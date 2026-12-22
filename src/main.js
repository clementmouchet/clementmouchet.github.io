import {Field} from './game/field.js'
import {createRenderer} from './game/renderer.js'

const canvas = document.querySelector('canvas')
const game = document.querySelector('#game')
const mode = document.querySelector('#mode')
const pause = document.querySelector('#pause')
const controls = document.querySelector('#controls')
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const darkMode = matchMedia('(prefers-color-scheme: dark)')
const foreground = document.querySelectorAll('.monogram, #game, .mascot, h1, main p, nav')

let field, renderer
let paused = motion.matches
let frame, lastTime, drag

function resize() {
  renderer = createRenderer(canvas, foreground)
  const {cols, rows} = renderer
  if (field?.cols !== cols || field.rows !== rows) {
    field = new Field(cols, rows)
    drag = null
  }
  draw()
}

function draw() {
  renderer.draw(field, darkMode.matches)
  const label = paused ? 'Paused' : field.active ? 'Playing' : 'Autoplay'
  if (mode.textContent !== label) mode.textContent = label
}

function animate(time) {
  const elapsed = time - lastTime
  if (elapsed >= 1000 / 60 - 1) {
    field.tick(Math.min(elapsed / 1000, .1))
    draw()
    lastTime = time
  }
  frame = requestAnimationFrame(animate)
}

function setPaused(value) {
  paused = value
  document.body.classList.toggle('paused', paused)
  pause.ariaLabel = pause.title = paused ? 'Resume game' : 'Pause game'
  drag = null
  cancelAnimationFrame(frame)
  draw()
  if (!paused) {
    lastTime = performance.now()
    frame = requestAnimationFrame(animate)
  }
}

const actions = {
  ArrowLeft: () => field.move(-1),
  ArrowRight: () => field.move(1),
  ArrowUp: () => field.turn(),
  ArrowDown: () => field.fall(field.active, 1),
  ' ': () => field.drop(),
}

function controlsOpen() {
  return 'popover' in controls && controls.matches(':popover-open')
}

document.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || paused || controlsOpen()) return
  if (event.key === ' ' && !field.active && event.target.closest('button, a')) return
  if (!Object.hasOwn(actions, event.key)) return
  event.preventDefault()
  if (!field.active) {
    const priority = piece => renderer.visibility(piece) - Math.abs(piece.y / field.rows - .25)
    field.control(field.pieces.reduce((a, b) => priority(a) > priority(b) ? a : b))
  }
  field.idle = 0
  actions[event.key]()
})

canvas.addEventListener('pointerdown', event => {
  if (paused || !event.isPrimary || event.button !== 0 || controlsOpen()) return
  const {clientX: x, clientY: y} = event
  const {size, offset} = renderer
  const piece = field.select(x / size, (y - offset) / size)
  canvas.setPointerCapture(event.pointerId)
  drag = {piece, x, y, column: piece.x, moved: false}
})

canvas.addEventListener('pointermove', event => {
  if (!drag || drag.piece !== field.active || !event.isPrimary) return
  const delta = Math.round((event.clientX - drag.x) / renderer.size)
  if (delta) drag.moved = true
  field.move(drag.column + delta - drag.piece.x)
})

canvas.addEventListener('pointerup', event => {
  if (!drag || drag.piece !== field.active || !event.isPrimary) return
  if (event.clientY - drag.y > renderer.size * 1.5) field.drop()
  else if (!drag.moved) field.turn()
  drag = null
})
canvas.addEventListener('lostpointercapture', () => {
  drag = null
})

pause.addEventListener('click', () => setPaused(!paused))
motion.addEventListener('change', () => setPaused(motion.matches))
darkMode.addEventListener('change', draw)
window.addEventListener('resize', resize)
document.fonts.ready.then(resize)
game.hidden = false
resize()
setPaused(paused)
