import {Field} from './field.js'
import {gray, shadedSprite, tones} from './renderer.js'

const tile = [
  '.##########.',
  '#++++++++++#',
  '#+**======-#',
  '#+*=======-#',
  '#+========-#',
  '#+========-#',
  '#+========-#',
  '#+========-#',
  '#+=======--#',
  '#+======-=-#',
  '#----------#',
  '.##########.',
]

export default function createBlocks({ctx, width, height, visibility}, previous) {
  const targetSize = Math.max(12, Math.min(height / 20, Math.max(30, width / 36)))
  const cols = Math.max(18, Math.round(width / targetSize))
  const size = width / cols
  const rows = Math.ceil(height / size)
  const offset = height - size * rows
  const field = previous?.field.cols === cols && previous.field.rows === rows
    ? previous.field : new Field(cols, rows)
  let drag

  const sprites = {}
  for (const [key, tone] of Object.entries(tones)) sprites[key] = shadedSprite(tile, tone)
  const selected = [shadedSprite(tile, 7, gray[0]), shadedSprite(tile, 2, gray[8])]

  function drawTile(image, x, y) {
    const left = Math.round(x * size)
    const top = Math.round(offset + y * size)
    const right = Math.round((x + 1) * size)
    const bottom = Math.round(offset + (y + 1) * size)
    ctx.drawImage(image, left, top, right - left, bottom - top)
  }

  function pieceVisibility({x, y, cells}) {
    const w = Math.max(...cells.map(([dx]) => dx + 1))
    const h = Math.max(...cells.map(([, dy]) => dy + 1))
    return visibility(x * size, offset + y * size, w * size, h * size, size)
  }

  function draw(darkMode) {
    ctx.globalAlpha = .8
    field.board.forEach((row, y) => row.forEach((color, x) => {
      if (color) drawTile(sprites[color], x, y)
    }))
    for (const piece of field.pieces) {
      const active = piece === field.active
      const image = active ? selected[darkMode ? 1 : 0] : sprites[piece.color]
      ctx.globalAlpha = Math.max(pieceVisibility(piece), active ? .4 : 0)
      for (const [dx, dy] of piece.cells) drawTile(image, piece.x + dx, piece.y + dy)
    }
  }

  const actions = {
    ArrowLeft: () => field.move(-1),
    ArrowRight: () => field.move(1),
    ArrowUp: () => field.turn(),
    ArrowDown: () => field.fall(field.active, 1),
    ' ': () => field.drop(),
  }

  function key(key, down) {
    if (!down || !Object.hasOwn(actions, key)) return false
    if (!field.active) {
      const priority = piece => pieceVisibility(piece) - Math.abs(piece.y / rows - .25)
      field.control(field.pieces.reduce((a, b) => priority(a) > priority(b) ? a : b))
    }
    field.idle = 0
    actions[key]()
    return true
  }

  function pointer(type, x, y) {
    if (type === 'down') {
      const piece = field.select(x / size, (y - offset) / size)
      drag = {piece, x, y, column: piece.x, moved: false}
    } else if (drag && drag.piece === field.active) {
      if (type === 'move') {
        const delta = Math.round((x - drag.x) / size)
        if (delta) drag.moved = true
        field.move(drag.column + delta - drag.piece.x)
      } else {
        if (y - drag.y > size * 1.5) field.drop()
        else if (!drag.moved) field.turn()
        drag = null
      }
    }
  }

  return {
    tick: seconds => field.tick(seconds),
    field, draw, key, pointer,
    get active() { return !!field.active },
    cancel() { drag = null },
  }
}
