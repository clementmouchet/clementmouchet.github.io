// The skyline is read from the outside edges in, starting at ground level.
const left = [
  'bbpppmaaaavvgggbb.',
  'bbppmmmbvvvgg..b..',
  'ggbaaabb..v.......',
  'vggba..b..........',
  'vvvb..............',
  'v.................',
]
const right = [
  'pvvvgggbbpppaaaamm',
  'ppvagg.bbpp....mm.',
  'mpaaa..b..........',
  'mmmbbb............',
  'gaab..............',
  'gga...............',
  '.ga...............',
]

const shapes = [
  [[0, 0], [1, 0], [2, 0], [1, 1]],
  [[0, 1], [1, 1], [1, 0], [2, 0]],
  [[0, 0], [0, 1], [0, 2], [1, 2]],
  [[0, 0], [1, 0], [0, 1], [1, 1]],
  [[0, 0], [1, 0], [2, 0], [3, 0]],
  [[0, 0], [1, 0], [1, 1], [2, 1]],
  [[0, 0], [1, 0], [0, 1]],
  [[0, 0], [0, 1], [1, 1], [2, 1], [2, 0]],
]

function rotate(cells) {
  const maxY = Math.max(...cells.map(([, y]) => y))
  return cells.map(([x, y]) => [maxY - y, x])
}

function width(cells) {
  return Math.max(...cells.map(([x]) => x)) + 1
}

function random(items) {
  return items[Math.floor(Math.random() * items.length)]
}

// Keep a hollow in the middle so the landscape frames the links.
export class Field {
  constructor(cols, rows) {
    this.cols = cols
    this.rows = rows
    this.board = Array.from({length: rows}, (_, y) =>
      Array.from({length: cols}, (_, x) => {
        const side = x < cols / 2 ? left : right
        const edge = Math.min(x, cols - x - 1)
        const color = side[rows - 1 - y]?.[edge]
        return color && color !== '.' ? color : null
      })
    )
    this.pieces = []
    this.active = null
    this.idle = 0
    this.measureSurface()

    // Stagger the streams so there are pieces in flight on the first frame.
    this.spawn(.13, .17, 0, 'v')
    this.spawn(.86, .23, 2, 'a')
    this.spawn(.60, cols < 25 ? .12 : .035, 1, 'g')
    this.spawn(.07, .49, 1, 'm')
    this.spawn(.94, .52, 3, 'p')
    if (cols >= 25) {
      this.spawn(.32, -.07, 4, 'b')
      this.spawn(.73, .71, 5, 'v')
      this.spawn(.48, -.22, 6, 'm')
    } else {
      this.spawn(.31, -.12, 6, 'b')
    }
  }

  // Only steer above the skyline. A row clear must never lower an overhang
  // onto another piece that's still falling.
  measureSurface() {
    this.surface = Array.from({length: this.cols}, (_, x) => {
      const top = this.board.findIndex(row => row[x])
      return top === -1 ? this.rows : top
    })
  }

  spawn(home, start, shape, color) {
    const cells = shapes[shape]
    const x = Math.max(0, Math.min(this.cols - width(cells), Math.round(home * this.cols - width(cells) / 2)))
    const piece = {home, x, y: start * this.rows, cells, color, steerIn: 0}
    while (!this.fits(piece, x, piece.y)) piece.y--
    this.pieces.push(piece)
  }

  fits(piece, x, y, cells = piece.cells) {
    return cells.every(([dx, dy]) => {
      const col = x + dx
      const row = y + dy
      return col >= 0 && col < this.cols && row <= this.surface[col] - 1 &&
        !this.pieces.some(other => other !== piece && other.cells.some(([ox, oy]) =>
          other.x + ox === col && Math.abs(other.y + oy - row) < .9999
        ))
    })
  }

  select(x = this.cols / 2, y = this.rows / 3) {
    let best = Infinity
    for (const piece of this.pieces) {
      for (const [dx, dy] of piece.cells) {
        const distance = Math.hypot(piece.x + dx + .5 - x, piece.y + dy + .5 - y)
        if (distance < best) {
          this.active = piece
          best = distance
        }
      }
    }
    return this.control(this.active)
  }

  control(piece) {
    this.active = piece
    this.idle = 0
    delete piece.target
    return piece
  }

  move(steps) {
    const piece = this.active
    const direction = Math.sign(steps)
    while (steps && this.fits(piece, piece.x + direction, piece.y)) {
      piece.x += direction
      steps -= direction
    }
    this.idle = 0
  }

  turn() {
    const piece = this.active
    const cells = rotate(piece.cells)
    for (const shift of [0, -1, 1, -2, 2, -3]) {
      if (this.fits(piece, piece.x + shift, piece.y, cells)) {
        piece.x += shift
        piece.cells = cells
        break
      }
    }
    this.idle = 0
  }

  // Try nearby pockets and orientations, preferring tight fits and low stacks.
  plan(piece) {
    let best = Infinity
    let chosen = piece.cells
    let cells = piece.cells
    for (let turn = 0; turn < 4; turn++, cells = rotate(cells)) {
      if (!this.fits(piece, piece.x, piece.y, cells)) continue
      for (let x = piece.x - 4; x <= piece.x + 4; x++) {
        if (!this.fits(piece, x, piece.y, cells)) continue
        let y = Math.ceil(piece.y)
        while (this.fits(piece, x, y + 1, cells)) y++
        let holes = 0
        for (const [dx, dy] of cells) {
          const below = this.board[y + dy + 1]
          if (below && !below[x + dx] && !cells.some(([cx, cy]) => cx === dx && cy === dy + 1)) holes++
        }
        const distance = Math.abs((x + width(cells) / 2) / this.cols - .5) * 2
        const goal = this.rows * (.12 + .2 * distance ** 3)
        const excess = Math.max(0, this.rows - y - goal)
        const cost = this.rows - y - goal + excess * 3 + holes * 3 + Math.abs(x - piece.x) * .45
        if (cost < best) {
          best = cost
          piece.target = x
          chosen = cells
        }
      }
    }
    piece.cells = chosen
  }

  drop() {
    const piece = this.active
    while (this.fits(piece, piece.x, Math.floor(piece.y) + 1)) piece.y = Math.floor(piece.y) + 1
    this.fall(piece, 1)
  }

  fall(piece, amount) {
    if (this.fits(piece, piece.x, piece.y + amount)) {
      piece.y += amount
      return
    }

    // Wait when another falling piece is in the way.
    const y = Math.ceil(piece.y)
    if (!this.fits(piece, piece.x, y)) return
    const resting = piece.cells.some(([dx, dy]) => y + dy + 1 === this.surface[piece.x + dx])
    if (!resting) return
    // Let lower pieces settle first, even if a ledge already touches the pile.
    if (this.pieces.some(other => other !== piece && other.cells.some(([ox, oy]) =>
      piece.cells.some(([dx, dy]) => other.x + ox === piece.x + dx && other.y + oy > y + dy)
    ))) return
    for (const [dx, dy] of piece.cells) {
      if (y + dy >= 0) this.board[y + dy][piece.x + dx] = piece.color
    }
    this.pieces.splice(this.pieces.indexOf(piece), 1)
    if (piece === this.active) this.active = null
    this.clearRows()
    this.spawn(piece.home, -3 / this.rows, Math.floor(Math.random() * shapes.length),
      random('bgvpma'.replace(piece.color, '')))
  }

  clearRows() {
    this.board = this.board.filter(row => row.includes(null))
    // Retire the lowest row as well if a pile starts crowding the foreground.
    const crowded = this.board.some((row, y) => row.some((cell, x) => {
      const distance = Math.abs((x + .5) / this.cols - .5) * 2
      return cell && this.board.length - y > this.rows * (.225 + .18 * distance ** 3)
    }))
    if (crowded) this.board.pop()
    while (this.board.length < this.rows) this.board.unshift(Array(this.cols).fill(null))
    this.measureSurface()
  }

  tick(seconds) {
    this.idle += seconds
    if (this.idle > 4) this.active = null
    for (const piece of [...this.pieces]) {
      if (piece !== this.active && piece.y > this.rows * .55) {
        if (piece.target == null) this.plan(piece)
        const step = Math.sign(piece.target - piece.x)
        piece.steerIn -= seconds
        if (step && piece.steerIn <= 0 && this.fits(piece, piece.x + step, piece.y)) {
          piece.x += step
          piece.steerIn = .18
        }
      }
      this.fall(piece, seconds * this.rows / (piece === this.active ? 10 : 24))
    }
  }
}
