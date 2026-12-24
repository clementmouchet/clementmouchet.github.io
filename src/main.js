import {createView} from './game/renderer.js'

// Relative imports don't inherit the entry script's cache version.
const version = new URL(import.meta.url).search
const {chooseTheme, shuffleTheme, themes} = await import('./game/themes.js' + version)

const canvas = document.querySelector('canvas')
const game = document.querySelector('#game')
const mode = document.querySelector('#mode')
const pause = document.querySelector('#pause')
const picker = document.querySelector('#games')
const choices = document.querySelector('#choices')
const controls = document.querySelector('#controls')
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const darkMode = matchMedia('(prefers-color-scheme: dark)')
const foreground = document.querySelectorAll('.monogram, #game, .mascot, h1, main p, nav')
const names = Object.keys(themes)

let view, scene, createGame, pending
let paused = motion.matches
let frame, lastTime, pointerId

async function selectGame(name) {
  // A later choice wins even if an earlier module takes longer to arrive.
  const load = themes[name]()
  pending = load
  const {default: create} = await load
  if (pending !== load || canvas.dataset.theme === name) return

  if (scene) cancelInput()
  canvas.dataset.theme = name
  names.forEach((id, index) => {
    controls.querySelector('#' + id).hidden = id !== name
    choices.children[index].setAttribute('aria-pressed', id === name)
  })
  game.hidden = false
  view ??= createView(canvas, foreground)
  createGame = create
  scene = createGame(view)
  draw()
}

function cancelInput() {
  pointerId = null
  scene.cancel()
}

function resize() {
  if (view?.width === canvas.clientWidth && view.height === canvas.clientHeight &&
      view.ratio === Math.min(2, devicePixelRatio)) {
    view.measure()
  } else {
    view = createView(canvas, foreground)
    scene = createGame(view, scene)
    pointerId = null
  }
  draw()
}

function draw() {
  view.ctx.clearRect(0, 0, view.width, view.height)
  scene.draw(darkMode.matches)
  const label = paused ? 'Paused' : scene.active ? 'Playing' : 'Autoplay'
  if (mode.textContent !== label) mode.textContent = label
}

function animate(time) {
  const elapsed = time - lastTime
  if (elapsed >= 1000 / 60 - 1) {
    scene.tick(Math.min(elapsed / 1000, .1))
    draw()
    lastTime = time
  }
  frame = requestAnimationFrame(animate)
}

function setPaused(value) {
  paused = value
  document.body.classList.toggle('paused', paused)
  pause.ariaLabel = pause.title = paused ? 'Resume game' : 'Pause game'
  cancelInput()
  cancelAnimationFrame(frame)
  draw()
  if (!paused) {
    lastTime = performance.now()
    frame = requestAnimationFrame(animate)
  }
}

function popoverOpen() {
  return 'popover' in controls && (controls.matches(':popover-open') || picker.matches(':popover-open'))
}

names.forEach((name, index) => {
  const button = document.createElement('button')
  button.value = name
  button.textContent = index + 1
  button.setAttribute('aria-label', 'Game ' + (index + 1))
  choices.append(button)
})
picker.addEventListener('click', event => {
  const button = event.target.closest('button')
  if (!button) return
  picker.hidePopover()
  selectGame(button.value || shuffleTheme(canvas.dataset.theme))
})

await selectGame(chooseTheme(new URLSearchParams(location.search).get('theme')))

document.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || paused || popoverOpen()) return
  if (event.key === ' ' && !scene.active && event.target.closest('button, a')) return
  if (scene.key(event.key, true)) event.preventDefault()
})
document.addEventListener('keyup', event => scene.key(event.key, false))

canvas.addEventListener('pointerdown', event => {
  if (paused || !event.isPrimary || event.button !== 0 || popoverOpen()) return
  pointerId = event.pointerId
  canvas.setPointerCapture(pointerId)
  scene.pointer('down', event.clientX, event.clientY)
})
canvas.addEventListener('pointermove', event => {
  if (event.pointerId === pointerId) scene.pointer('move', event.clientX, event.clientY)
})
canvas.addEventListener('pointerup', event => {
  if (event.pointerId !== pointerId) return
  pointerId = null
  scene.pointer('up', event.clientX, event.clientY)
})
canvas.addEventListener('lostpointercapture', event => {
  if (event.pointerId === pointerId) cancelInput()
})

window.addEventListener('blur', cancelInput)
controls.addEventListener('beforetoggle', cancelInput)
picker.addEventListener('beforetoggle', cancelInput)
pause.addEventListener('click', () => setPaused(!paused))
motion.addEventListener('change', () => setPaused(motion.matches))
darkMode.addEventListener('change', draw)
window.addEventListener('resize', resize)
setPaused(paused)
