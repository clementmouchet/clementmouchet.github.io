import assert from 'node:assert/strict'
import test from 'node:test'
import { createView } from '../src/game/renderer.js'
import { themes } from '../src/game/themes.js'

test('all games draw crisp grayscale sprites during autoplay and player control', async t => {
  const gray = /^#([\da-f]{1,2})\1\1$/i
  const ctx = {
    scale() {}, save() {}, restore() {},
    fillRect() { this.painted = true },
    drawImage(image, x, y, width, height) {
      assert.equal(this.imageSmoothingEnabled, false)
      assert.ok(image.width > 0 && image.height > 0)
      assert.ok([x, y, width, height].every(Number.isFinite))
      this.painted = true
    },
    set fillStyle(color) { assert.match(color, gray) },
    set strokeStyle(color) { assert.match(color, gray) },
  }
  // Check offscreen sprite colors as well as the visible canvas.
  const canvas = {clientWidth: 1200, clientHeight: 800, getContext: () => Object.create(ctx)}
  globalThis.devicePixelRatio = 2
  globalThis.document = {createElement: () => ({...canvas})}
  t.after(() => {
    delete globalThis.document
    delete globalThis.devicePixelRatio
  })

  for (const [name, load] of Object.entries(themes)) {
    const {default: createGame} = await load()
    for (const darkMode of [false, true]) {
      const view = createView(canvas, [])
      const game = createGame(view)
      game.draw(darkMode)
      assert.ok(view.ctx.painted, name)
      game.pointer('down', 120, 200)
      // Keep the selection active long enough for both sides to fire.
      for (let i = 0; i < 12; i++) game.tick(.1)
      assert.equal(game.active, true, name)
      game.draw(darkMode)
    }
  }
})
