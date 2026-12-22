// Keep both a shadow and a highlight available for every tile face.
export const gray = [
  '#202020', '#404040', '#5c5c5c', '#787878', '#949494',
  '#b0b0b0', '#cccccc', '#e8e8e8', '#ffffff',
]
export const tones = {v: 3, m: 6, b: 2, a: 7, p: 4, g: 5}

// Each character is one pixel. Dots leave the background visible.
export function pixelSprite(rows, ink) {
  const image = document.createElement('canvas')
  image.width = rows[0].length
  image.height = rows.length
  const ctx = image.getContext('2d')
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] === '.') continue
      ctx.fillStyle = ink[row[x]]
      ctx.fillRect(x, y, 1, 1)
    }
  })
  return image
}

// Bricks, tiles and paddles share the same bevel. A custom outline also
// replaces the bottom shadow to make a selected piece stand out.
export function shadedSprite(rows, tone, outline) {
  return pixelSprite(rows, {
    '#': outline ?? gray[1], '*': gray[8], '+': gray[tone + 1],
    '=': gray[tone], '-': outline ?? gray[tone - 1],
  })
}

// Games draw and receive pointer coordinates in CSS pixels.
export function createView(canvas, elements) {
  const ctx = canvas.getContext('2d')
  const width = Math.max(1, canvas.clientWidth)
  const height = Math.max(1, canvas.clientHeight)
  const ratio = Math.min(2, devicePixelRatio)
  canvas.width = width * ratio
  canvas.height = height * ratio
  ctx.scale(ratio, ratio)
  ctx.imageSmoothingEnabled = false

  let foreground
  function measure() {
    foreground = Array.from(elements, element => element.getBoundingClientRect())
  }
  measure()

  // Fade a whole object as it passes behind profile text or a control.
  function visibility(x, y, w, h, padding = 40) {
    if (y + h < 0) return 0
    let gap = Infinity
    for (const rect of foreground) {
      gap = Math.min(gap, Math.max(x - rect.right, rect.left - x - w, y - rect.bottom, rect.top - y - h))
    }
    return Math.max(.035, Math.min(1, (gap / padding + .3) / 1.65))
  }

  return {ctx, width, height, ratio, measure, visibility}
}
