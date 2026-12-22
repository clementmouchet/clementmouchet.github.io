import assert from 'node:assert/strict'
import test from 'node:test'
import { Field } from '../src/game/field.js'

for (const [cols, rows] of [[18, 37], [23, 31], [36, 21], [46, 20]]) {
  test(`autoplay keeps landing and spawning pieces on a ${cols}×${rows} board`, t => {
    // Repeat the same sequence of shapes on every run.
    let seed = 41
    t.mock.method(Math, 'random', () => (seed = seed * 16807 % 2147483647) / 2147483647)
    const field = new Field(cols, rows)
    for (let round = 0; round < 6; round++) {
      const start = [...field.pieces]
      assert.ok(start.length > 0)
      for (let frame = 0; frame < 30 * 30; frame++) {
        field.tick(1 / 30)
        for (const piece of field.pieces) {
          assert.ok(field.fits(piece, piece.x, piece.y), 'piece overlaps or leaves the field')
        }
      }
      assert.equal(field.pieces.length, start.length)
      assert.ok(start.every(piece => !field.pieces.includes(piece)), 'stuck falling piece')
      assert.equal(field.board.length, rows)
      assert.ok(field.board.every(row => row.length === cols))
    }
  })
}

test('selecting, moving and rotating a piece delays the return to autoplay', () => {
  const field = new Field(36, 21)
  const piece = field.pieces[0]
  // Give the piece room to fall for the full input / timeout sequence.
  field.board.forEach(row => row.fill(null))
  field.measureSurface()
  field.pieces = [piece]
  piece.y = 0
  assert.equal(field.select(piece.x + .5, piece.y + .5), piece)
  field.move(-field.cols)
  assert.equal(piece.x, 0)
  const original = piece.cells
  field.turn()
  assert.notDeepEqual(piece.cells, original)
  assert.ok(field.fits(piece, piece.x, piece.y))

  for (let i = 0; i < 90; i++) field.tick(1 / 30)
  field.move(1)
  assert.equal(piece.x, 1)
  for (let i = 0; i < 90; i++) field.tick(1 / 30)
  assert.equal(field.active, piece)
  for (let i = 0; i < 60; i++) field.tick(1 / 30)
  assert.equal(field.active, null)
})

test('a piece cannot pin another falling piece under an overhang', () => {
  const field = new Field(18, 37)
  field.board.forEach(row => row.fill(null))
  field.board.at(-1)[0] = 'a'
  field.board.at(-2)[0] = 'a'
  field.measureSurface()
  const ledge = { x: 0, y: 34, home: .1, color: 'g', cells: [[0, 0], [1, 0]] }
  const lower = { x: 1, y: 35, home: .2, color: 'b', cells: [[0, 0], [1, 0]] }
  field.pieces = [ledge, lower]
  field.fall(ledge, 1)
  assert.equal(field.board[34][0], null)
  field.control(lower)
  field.drop()
  field.fall(ledge, 1)
  assert.equal(field.board[34][0], 'g')
  assert.equal(field.board[36][1], 'b')
})

test('dropping into a gap clears the completed line and shifts the row above', () => {
  const field = new Field(18, 37)
  field.board.forEach(row => row.fill(null))
  field.board.at(-1).fill('b', 2)
  field.measureSurface()
  field.pieces = [{ x: 0, y: 1.5, home: .1, color: 'v', cells: [[0, 0], [1, 0], [0, 1], [1, 1]] }]
  field.select()
  field.drop()
  assert.equal(field.active, null)
  assert.deepEqual(field.board.at(-1).slice(0, 2), ['v', 'v'])
  assert.equal(field.board.flat().filter(Boolean).length, 2)
})
