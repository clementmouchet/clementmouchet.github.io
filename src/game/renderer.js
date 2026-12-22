const colors = {
  v: ['#b490ff', '#8256f3'],
  m: ['#57e5ff', '#1ba6ea'],
  b: ['#709bff', '#3d5bf2'],
  a: ['#ffda67', '#ff9c32'],
  p: ['#ff809b', '#f54975'],
  g: ['#60f9cc', '#19bf99'],
}

// Cache the tile and its glow so autoplay doesn't blur every tile every frame.
function sprite([light, dark], pixels) {
  const tile = document.createElement('canvas')
  tile.width = tile.height = pixels
  const c = tile.getContext('2d')
  c.scale(tile.width / 40, tile.height / 40)

  const fill = c.createLinearGradient(8, 0, 30, 40)
  fill.addColorStop(0, light)
  fill.addColorStop(1, dark)
  c.beginPath()
  c.roundRect(1, 1, 38, 38, 5)
  c.fillStyle = fill
  c.fill()
  c.clip()
  c.fillStyle = '#07052531'
  c.fillRect(1, 35, 38, 4)
  c.fillStyle = '#ffffff52'
  c.fillRect(1, 1, 38, 2)
  c.lineWidth = 2
  c.strokeStyle = '#ffffff28'
  c.stroke()
  const glow = document.createElement('canvas')
  const n = tile.width
  glow.width = glow.height = n * 3
  const g = glow.getContext('2d')
  g.shadowColor = dark + '48'
  g.shadowBlur = n * .52
  g.drawImage(tile, n, n)
  return {tile, glow}
}

// Each layout has its own grid, tile cache and measured foreground.
export function createRenderer(canvas, elements) {
  const ctx = canvas.getContext('2d')
  const width = Math.max(1, canvas.clientWidth)
  const height = Math.max(1, canvas.clientHeight)
  const ratio = Math.min(2, devicePixelRatio)
  canvas.width = width * ratio
  canvas.height = height * ratio
  ctx.scale(ratio, ratio)
  const targetSize = Math.max(12, Math.min(height / 20, Math.max(30, width / 36)))
  const cols = Math.max(18, Math.round(width / targetSize))
  const size = width / cols
  const rows = Math.ceil(height / size)
  const offset = height - size * rows

  const foreground = Array.from(elements, element => element.getBoundingClientRect())
  const sprites = {}
  const pixels = Math.max(1, Math.round(size * ratio))
  for (const [key, pair] of Object.entries(colors)) sprites[key] = sprite(pair, pixels)

  // Fade an entire piece together as it passes behind text or a control.
  function visibility({x, y, cells}) {
    const left = size * x
    const top = offset + size * y
    const right = left + size * Math.max(...cells.map(([dx]) => dx + 1))
    const bottom = top + size * Math.max(...cells.map(([, dy]) => dy + 1))
    if (bottom < 0) return 0
    let gap = Infinity
    for (const rect of foreground) {
      gap = Math.min(gap, Math.max(left - rect.right, rect.left - right, top - rect.bottom, rect.top - bottom))
    }
    return Math.max(.035, Math.min(1, (gap / size + .3) / 1.65))
  }

  function drawPiece(piece, active, darkMode) {
    const {x, y, cells, color} = piece
    ctx.globalAlpha = Math.max(visibility(piece), active ? .32 : 0)

    for (const [dx, dy] of cells) {
      const left = size * (x + dx)
      const top = offset + size * (y + dy)
      ctx.drawImage(sprites[color].glow, left - size, top - size, size * 3, size * 3)
      if (!active) continue
      ctx.strokeStyle = darkMode ? '#fff' : '#131827'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.roundRect(left + 2, top + 2, size - 4, size - 4, size / 10)
      ctx.stroke()
    }
  }

  function draw(field, darkMode) {
    ctx.clearRect(0, 0, width, height)
    ctx.globalAlpha = .84
    field.board.forEach((row, y) => row.forEach((color, x) => {
      if (color) ctx.drawImage(sprites[color].tile, x * size, offset + y * size, size, size)
    }))
    for (const piece of field.pieces) drawPiece(piece, piece === field.active, darkMode)
  }

  return {cols, rows, size, offset, visibility, draw}
}
