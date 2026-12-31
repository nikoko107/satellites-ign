/**
 * What the reader marks on the images: small rectangles, each with its colour, turned any way. A rectangle is held in
 * the map's own coordinates, not the screen's, so it stays on its ground through every move.
 *
 * It is drawn once and shows on every image at the same spot. From there each image has its own: moved, sized or turned
 * on one, it does not follow on the others, because two sources can lie several metres apart on the ground. What was
 * set on an image goes with the image, whichever view it is in. The colour is the rectangle's, everywhere.
 *
 * Kept in this browser alone, by place, and never sent anywhere.
 */
import { create } from 'zustand'
import type { LatLon } from '@/types'

/** Web mercator, 0–1 (src/imagery/aerial.ts MapView); or any flat plane with y down */
export type Point = readonly [x: number, y: number]
export interface Shape {
  c: Point
  w: number
  h: number
  /** Degrees clockwise */
  turn: number
}
/** As it was drawn, and as it was then set on some images, by their ids (./shots.tsx) */
export interface Box extends Shape {
  own?: Readonly<Record<string, Shape>>
  /** Index in COLORS */
  color: number
}

/** Told apart from one another on fields, roofs and grey photos alike. In the order of the i18n `colors`. */
export const COLORS = ['#ff6a1a', '#ffd60a', '#3ddc6b', '#29c7ff', '#ff4fc3', '#ffffff'] as const
const MAX_BOXES = 200

/** Where a rectangle is on one image. */
export const shapeOn = (b: Box, image: string): Shape => b.own?.[image] ?? b

// ── Moving one about ─────────────────────────────────────────────────────────────────────────

const rotate = ([x, y]: Point, deg: number): Point => {
  const [s, c] = [Math.sin((deg * Math.PI) / 180), Math.cos((deg * Math.PI) / 180)]
  return [x * c - y * s, x * s + y * c]
}

/** Drag the corner (`sx`, `sy`: −1 or 1 from the centre) to `p`: the opposite one stays where it is. */
export function resize(b: Shape, sx: number, sy: number, p: Point, min: number): Shape {
  const [fx, fy] = rotate([(-sx * b.w) / 2, (-sy * b.h) / 2], b.turn)
  const fixed: Point = [b.c[0] + fx, b.c[1] + fy]
  const [dx, dy] = rotate([p[0] - fixed[0], p[1] - fixed[1]], -b.turn)
  const [w, h] = [Math.max(min, sx * dx), Math.max(min, sy * dy)]
  const [cx, cy] = rotate([(sx * w) / 2, (sy * h) / 2], b.turn)
  return { turn: b.turn, w, h, c: [fixed[0] + cx, fixed[1] + cy] }
}

/** Point the rectangle's top at `p`; it catches on the four right angles. */
export function aim(b: Shape, p: Point): Shape {
  const deg = (Math.atan2(p[1] - b.c[1], p[0] - b.c[0]) * 180) / Math.PI + 90
  const right = Math.round(deg / 90) * 90
  return { c: b.c, w: b.w, h: b.h, turn: (((Math.abs(deg - right) < 3 ? right : deg) % 360) + 360) % 360 }
}

/** The rectangle between two corners, its sides along the screen's. */
export const between = (a: Point, b: Point, color: number): Box => ({
  c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
  w: Math.abs(a[0] - b[0]),
  h: Math.abs(a[1] - b[1]),
  turn: 0,
  color,
})

// ── Holding them ─────────────────────────────────────────────────────────────────────────────

interface NotesState {
  key: string
  boxes: readonly Box[]
  /** What there was before each change, newest last */
  past: readonly (readonly Box[])[]
  /** The tools are out: rectangles can be taken hold of */
  editing: boolean
  /** The next drag draws a rectangle */
  drawing: boolean
  color: number
  /** Index in `boxes` */
  selected?: number
  open: (place: LatLon) => void
  edit: (on: boolean) => void
  arm: (on: boolean) => void
  select: (i: number | undefined) => void
  setColor: (color: number) => void
  add: (box: Box) => void
  /** A drag: `grab` once as it starts, `put` as it goes, `drop` at its end. One step to undo. */
  grab: () => void
  put: (image: string, shape: Shape) => void
  drop: () => void
  remove: () => void
  clear: () => void
  undo: () => void
}

const keyOf = (p: LatLon) => `survol:notes:${p.lat.toFixed(4)},${p.lon.toFixed(4)}`

const isShape = (b: Partial<Shape> | null | undefined): b is Shape => !!b && Array.isArray(b.c) && b.c.length === 2 && [...b.c, b.w, b.h, b.turn].every((v) => Number.isFinite(v))

/** Rectangles as they were saved; anything else is dropped. */
export function readBoxes(json: string | null): Box[] {
  try {
    const all: unknown = JSON.parse(json ?? '[]')
    if (!Array.isArray(all)) return []
    return (all as Partial<Box>[]).filter((b): b is Box => isShape(b) && (b as Partial<Box>).color! in COLORS && Object.values((b as Partial<Box>).own ?? {}).every(isShape))
  } catch {
    return []
  }
}

export const useNotes = create<NotesState>((set, get) => {
  const save = () => {
    const { key, boxes } = get()
    try {
      if (boxes.length) localStorage.setItem(key, JSON.stringify(boxes))
      else localStorage.removeItem(key)
    } catch {
      // a browser that keeps nothing: they last as long as the page
    }
  }
  const grab = () => set(({ past, boxes }) => ({ past: [...past.slice(-49), boxes] }))
  const change = (boxes: readonly Box[], selected?: number) => {
    grab()
    set({ boxes, selected })
    save()
  }
  const swap = (i: number, box: Box) => get().boxes.map((b, k) => (k === i ? box : b))
  return {
    key: '',
    boxes: [],
    past: [],
    editing: false,
    drawing: false,
    color: 0,
    open: (place) => {
      const key = keyOf(place)
      if (key === get().key) return
      let saved: string | null = null
      try {
        saved = localStorage.getItem(key)
      } catch {
        // as above
      }
      set({ key, boxes: readBoxes(saved), past: [], selected: undefined })
    },
    edit: (editing) => set({ editing, drawing: editing, selected: undefined }),
    arm: (drawing) => set({ drawing, selected: undefined }),
    select: (selected) => set({ selected }),
    setColor: (color) => {
      const { selected: i, boxes } = get()
      set({ color })
      if (i !== undefined && boxes[i].color !== color) change(swap(i, { ...boxes[i], color }), i)
    },
    add: (box) => {
      const boxes = [...get().boxes, box].slice(-MAX_BOXES)
      change(boxes, boxes.length - 1)
      set({ drawing: false })
    },
    grab,
    put: (image, shape) => {
      const { selected: i, boxes } = get()
      if (i !== undefined) set({ boxes: swap(i, { ...boxes[i], own: { ...boxes[i].own, [image]: shape } }) })
    },
    drop: save,
    remove: () => {
      const { selected, boxes } = get()
      if (selected !== undefined) change(boxes.filter((_, i) => i !== selected))
    },
    clear: () => {
      if (get().boxes.length) change([])
    },
    undo: () => {
      const { past } = get()
      const boxes = past.at(-1)
      if (!boxes) return
      set({ boxes, past: past.slice(0, -1), selected: undefined })
      save()
    },
  }
})
