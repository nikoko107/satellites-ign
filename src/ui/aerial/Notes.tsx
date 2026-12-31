/**
 * The rectangles on one map, and their toolbar (./notes.ts holds them). "Rectangle" makes the next drag draw one; it is
 * then taken hold of, on each image apart: its body moves it, a corner sizes it, the round handle over it turns it. A
 * colour paints it everywhere. Any other drag still moves the map.
 */
import { useRef, useState, type PointerEvent, type ReactNode } from 'react'
import enAerial from '@/i18n/en/aerial'
import { useMsgs } from '@/i18n/runtime'
import type { MapView } from '@/imagery/aerial'
import { cx } from '@/ui/system'
import { aim, between, COLORS, resize, shapeOn, useNotes, type Box, type Point, type Shape } from './notes'
import s from './Notes.module.css'

/** Screen sizes, CSS px: what a press without a drag puts down, the smallest side, and the turning handle's stalk */
const [PRESS_W, PRESS_H] = [72, 36]
const MIN_SIDE = 8
const MIN_DRAG = 6
const STALK = 26
const CORNERS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
] as const

/** `image`: the id of the one it lies on */
export function NotesLayer({ image, view, w, h }: { image: string; view: MapView; w: number; h: number }) {
  const { boxes, selected, editing, drawing, color, select, add, grab, put, drop } = useNotes()
  const k = 256 * 2 ** view.z
  const ref = useRef<SVGSVGElement>(null)
  /** What the pointer that is down does as it moves */
  const drag = useRef<((p: Point) => void) | null>(null)
  /** …and once it is up */
  const done = useRef<(() => void) | null>(null)
  const [draft, setDraft] = useState<Box>()

  const ground = (e: PointerEvent): Point => {
    const box = ref.current!.getBoundingClientRect()
    return [view.x + (e.clientX - box.left - w / 2) / k, view.y + (e.clientY - box.top - h / 2) / k]
  }
  const hold = (e: PointerEvent, change: (from: Shape, p: Point, start: Point) => Shape, i = selected) => {
    // The map under it stays still.
    e.stopPropagation()
    if (e.button || i === undefined) return
    ref.current!.setPointerCapture(e.pointerId)
    select(i)
    const [from, start] = [shapeOn(boxes[i], image), ground(e)]
    let moved = false
    drag.current = (p) => {
      if (!moved && Math.hypot(p[0] - start[0], p[1] - start[1]) * k < 2) return
      if (!moved) grab()
      moved = true
      put(image, change(from, p, start))
    }
    done.current = drop
  }
  const end = (finish: boolean) => {
    if (finish) done.current?.()
    drag.current = done.current = null
    setDraft(undefined)
  }

  const shape = (box: Box, i?: number) => {
    const b = shapeOn(box, image)
    const [bw, bh] = [b.w * k, b.h * k]
    const on = i !== undefined && i === selected
    const paint = COLORS[box.color]
    const rect = { x: -bw / 2, y: -bh / 2, width: bw, height: bh }
    return (
      <g key={i ?? 'draft'} transform={`translate(${(b.c[0] - view.x) * k + w / 2} ${(b.c[1] - view.y) * k + h / 2}) rotate(${b.turn})`} data-box={i}>
        <rect className={s.halo} {...rect} />
        <rect
          className={cx(s.box, editing && !drawing && s.held)}
          {...rect}
          stroke={paint}
          fill={paint}
          onPointerDown={(e) => hold(e, (from, p, start) => ({ ...from, c: [from.c[0] + p[0] - start[0], from.c[1] + p[1] - start[1]] }), i)}
        />
        {on && editing ? (
          <>
            <path className={s.stalk} d={`M0 ${-bh / 2}v${-STALK}`} stroke={paint} />
            <circle className={cx(s.handle, s.turn)} cy={-bh / 2 - STALK} r="7" stroke={paint} data-handle="turn" onPointerDown={(e) => hold(e, aim)} />
            {CORNERS.map(([sx, sy]) => (
              <rect
                key={`${sx}${sy}`}
                className={s.handle}
                x={(sx * bw) / 2 - 5}
                y={(sy * bh) / 2 - 5}
                width="10"
                height="10"
                stroke={paint}
                data-handle="corner"
                onPointerDown={(e) => hold(e, (from, p) => resize(from, sx, sy, p, MIN_SIDE / k))}
              />
            ))}
          </>
        ) : null}
      </g>
    )
  }

  return (
    <svg
      ref={ref}
      className={cx(s.layer, drawing && s.drawing)}
      width={w}
      height={h}
      aria-hidden
      onPointerDown={(e) => {
        if (!drawing || e.button) return
        e.stopPropagation()
        e.currentTarget.setPointerCapture(e.pointerId)
        const start = ground(e)
        let last = start
        drag.current = (p) => {
          last = p
          setDraft(between(start, p, color))
        }
        done.current = () => {
          const b = between(start, last, color)
          add(Math.max(b.w, b.h) * k < MIN_DRAG ? { ...b, c: start, w: PRESS_W / k, h: PRESS_H / k } : { ...b, w: Math.max(b.w, MIN_SIDE / k), h: Math.max(b.h, MIN_SIDE / k) })
        }
      }}
      onPointerMove={(e) => drag.current?.(ground(e))}
      onPointerUp={() => end(true)}
      onPointerCancel={() => end(false)}
    >
      {boxes.map(shape)}
      {draft ? shape(draft) : null}
    </svg>
  )
}

const ICONS = {
  box: <path d="m2.5 6.5 9-3 2 6-9 3z" />,
  remove: <path d="m4 4 8 8M12 4l-8 8" />,
  undo: <path d="M6 3 3 6l3 3M3 6h6.5a3.5 3.5 0 0 1 0 7H6" />,
  clear: <path d="M3 4.5h10M6 4.5v-2h4v2M4.5 4.5l.5 9h6l.5-9" />,
} satisfies Record<string, ReactNode>

export function NotesBar({ compact }: { compact: boolean }) {
  const m = useMsgs(enAerial)
  const { editing, drawing, color, selected, boxes, past, edit, arm, setColor, remove, clear, undo } = useNotes()
  const button = (k: keyof typeof ICONS, onClick: () => void, enabled = true, pressed?: boolean) => (
    <button type="button" className={s.tool} title={m.tools[k]} aria-label={m.tools[k]} aria-pressed={pressed} disabled={!enabled} onClick={onClick}>
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
        {ICONS[k]}
      </svg>
      {compact ? null : <span>{m.tools[k]}</span>}
    </button>
  )
  const painted = selected !== undefined ? boxes[selected]?.color : color
  return (
    <div className={cx(s.bar, compact && s.inPanel)} role="toolbar" aria-label={m.annotate}>
      <button type="button" className={cx(s.tool, s.toggle)} aria-expanded={editing} onClick={() => edit(!editing)}>
        {m.annotate}
      </button>
      {editing ? (
        <>
          {button('box', () => arm(!drawing), true, drawing)}
          <span className={s.colors} role="group" aria-label={m.color}>
            {COLORS.map((c, i) => (
              <button key={c} type="button" className={s.color} style={{ color: c }} title={m.colors[i]} aria-label={m.colors[i]} aria-pressed={i === painted} onClick={() => setColor(i)}>
                <i />
              </button>
            ))}
          </span>
          {button('remove', remove, selected !== undefined)}
          {button('undo', undo, past.length > 0)}
          {button('clear', clear, boxes.length > 0)}
        </>
      ) : null}
    </div>
  )
}
