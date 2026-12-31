import { beforeEach, describe, expect, it } from 'vitest'
import { aim, between, readBoxes, resize, shapeOn, useNotes, type Box } from './notes'

const box: Box = { c: [10, 10], w: 8, h: 4, turn: 0, color: 0 }
const { color: _, ...at } = box
const s = () => useNotes.getState()

describe('a rectangle', () => {
  it('drawn between two corners, whichever comes first', () => {
    expect(between([14, 12], [6, 8], 0)).toEqual(box)
  })
  it('keeps the opposite corner where it is while one is dragged, turned or not', () => {
    expect(resize(box, 1, 1, [16, 14], 1)).toMatchObject({ c: [11, 11], w: 10, h: 6 })
    // A quarter turn: its width runs down the screen. Corner (1, 1) is at (8, 14), the opposite at (12, 6).
    const turned = resize({ ...box, turn: 90 }, 1, 1, [6, 16], 1)
    expect(turned.w).toBeCloseTo(10)
    expect(turned.h).toBeCloseTo(6)
    expect(turned.c.map((v) => +v.toFixed(6))).toEqual([9, 11])
  })
  it('never turns inside out', () => {
    expect(resize(box, 1, 1, [0, 0], 1)).toMatchObject({ w: 1, h: 1 })
  })
  it('points where it is aimed, and catches on right angles', () => {
    expect(aim(box, [10, 0]).turn).toBe(0)
    expect(aim(box, [20, 0]).turn).toBeCloseTo(45)
    expect(aim(box, [20, 10.2]).turn).toBe(90)
    expect(aim(box, [0, 10]).turn).toBe(270)
  })
})

describe('the rectangles of a place', () => {
  beforeEach(() => s().open({ lat: Math.random(), lon: 0 }))

  it('come back one step at a time: a colour, a whole drag, a cleared map', () => {
    s().add(box)
    s().setColor(2)
    expect(s().boxes).toEqual([{ ...box, color: 2 }])
    s().grab()
    s().put('hr', { ...at, turn: 10 })
    s().put('hr', { ...at, turn: 20 })
    s().drop()
    s().clear()
    s().undo()
    expect(shapeOn(s().boxes[0], 'hr').turn).toBe(20)
    s().undo()
    s().undo()
    expect(s().boxes).toEqual([box])
  })
  it('are set on one image without moving on the others; the colour is shared', () => {
    s().add(box)
    s().grab()
    s().put('hr', { c: [11, 9], w: 6, h: 3, turn: 15 })
    s().drop()
    s().setColor(3)
    expect(shapeOn(s().boxes[0], 'hr')).toEqual({ c: [11, 9], w: 6, h: 3, turn: 15 })
    expect(shapeOn(s().boxes[0], '1950-1965')).toMatchObject(at)
    expect(s().boxes[0].color).toBe(3)
    expect(readBoxes(JSON.stringify(s().boxes))).toEqual(s().boxes)
  })
  it('belong to it', () => {
    s().add(box)
    s().open({ lat: 80, lon: 80 })
    expect(s().boxes).toEqual([])
  })
  it('are read back from what was saved, without what is not one', () => {
    expect(readBoxes(JSON.stringify([box, { ...box, color: 99 }, { ...box, w: null }, { c: 3 }, null, 3]))).toEqual([box])
    expect(readBoxes('{')).toEqual([])
    expect(readBoxes(null)).toEqual([])
  })
})
