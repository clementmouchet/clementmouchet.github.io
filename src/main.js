import {createView} from './game/renderer.js'
import {chooseTheme, themes} from './game/themes.js'

const canvas = document.querySelector('canvas')
const game = document.querySelector('#game')
const mode = document.querySelector('#mode')
const pause = document.querySelector('#pause')
const controls = document.querySelector('#controls')
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const darkMode = matchMedia('(prefers-color-scheme: dark)')
const foreground = document.querySelectorAll('.monogram, #game, .mascot, h1, main p, nav')
const theme = chooseTheme(new URLSearchParams(location.search).get('theme'))
const {default: createGame} = await themes[theme]()

let view, scene
let paused = motion.matches
let frame, lastTime, pointerId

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

function controlsOpen() {
  return 'popover' in controls && controls.matches(':popover-open')
}

document.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || paused || controlsOpen()) return
  if (event.key === ' ' && !scene.active && event.target.closest('button, a')) return
  if (scene.key(event.key, true)) event.preventDefault()
})
document.addEventListener('keyup', event => scene.key(event.key, false))

canvas.addEventListener('pointerdown', event => {
  if (paused || !event.isPrimary || event.button !== 0 || controlsOpen()) return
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
pause.addEventListener('click', () => setPaused(!paused))
motion.addEventListener('change', () => setPaused(motion.matches))
darkMode.addEventListener('change', draw)
window.addEventListener('resize', resize)
document.fonts.ready.then(resize)
controls.querySelector('#' + theme).hidden = false
canvas.dataset.theme = theme
game.hidden = false
resize()
setPaused(paused)
