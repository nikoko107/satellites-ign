/**
 * The zoomable picture under the aerial photos: one tile layer, a drag to move, the wheel or two fingers to zoom, and
 * the place's reticle, which stays on the ground.
 *
 * Why it is written here and not a map library: it shows one layer of square pictures and nothing else, and the whole
 * of it is smaller than any library's first import. The arithmetic is src/imagery/aerial.ts, tested there.
 *
 * Under the sharp tiles lie a few from three zooms up, so a zoom or a drag uncovers blurred ground, never a hole. A tile
 * that failed or holds no photo is not drawn; `onCentre` says which of the two the one under the centre was, so the
 * screen can say it in words.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type SyntheticEvent } from 'react'
import { isBlank, mercator, tilesFor, zoomAt, clampView, type MapView, type TileLayer } from '@/imagery/aerial'
import type { LatLon } from '@/types'
import { Reticle } from '@/ui/results/Reticle'
import { cx } from '@/ui/system'
import s from './Aerial.module.css'

export type TileState = 'loading' | 'photo' | 'blank' | 'failed'

/** The wait before a failed tile is asked for once more, ms */
const AGAIN_MS = 800
/** The same tile under another address: a bad answer can sit in the browser's cache, and would only be read again. */
const again = (url: string) => `${url}${url.includes('?') ? '&' : '?'}again=1`

const SAMPLE = 16
let sampler: CanvasRenderingContext2D | null | undefined
function read(img: HTMLImageElement): TileState {
  sampler ??= Object.assign(document.createElement('canvas'), { width: SAMPLE, height: SAMPLE }).getContext('2d', { willReadFrequently: true })
  if (!sampler) return 'photo'
  sampler.clearRect(0, 0, SAMPLE, SAMPLE)
  sampler.drawImage(img, 0, 0, SAMPLE, SAMPLE)
  return isBlank(sampler.getImageData(0, 0, SAMPLE, SAMPLE).data) ? 'blank' : 'photo'
}

interface Props {
  layer: TileLayer
  place: LatLon
  view: MapView
  onView: (next: (v: MapView) => MapView) => void
  onCentre: (state: TileState) => void
  label: string
}

export function AerialMap({ layer, place, view, onView, onCentre, label }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [states, setStates] = useState<Record<string, TileState>>({})
  const [retried, setRetried] = useState<ReadonlySet<string>>(new Set())

  useLayoutEffect(() => {
    const el = ref.current!
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  // The last layer's tiles are not coming back under the same URLs: forget what they were.
  useEffect(() => {
    setStates({})
    setRetried(new Set())
  }, [layer])

  const { w, h } = size
  const sharp = useMemo(() => (w ? tilesFor(layer, view, w, h) : []), [layer, view, w, h])
  const under = useMemo(() => (w ? tilesFor(layer, view, w, h, 3) : []), [layer, view, w, h])

  const centre = sharp.find((t) => t.centre)
  const state = (centre && states[centre.url]) ?? 'loading'
  useEffect(() => onCentre(state), [state, onCentre])

  // The wheel is not React's: its listener is passive, and the page would zoom or scroll with the map.
  useEffect(() => {
    const el = ref.current!
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const box = el.getBoundingClientRect()
      const px = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY
      const dz = Math.max(-1, Math.min(1, -px / (e.ctrlKey ? 60 : 240)))
      onView((v) => zoomAt(v, dz, e.clientX - box.left - box.width / 2, e.clientY - box.top - box.height / 2, layer))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [layer, onView])

  // One finger or the mouse drags; two also zoom, about the point between them.
  const fingers = useRef(new Map<number, { x: number; y: number }>())
  const grip = () => {
    const [a, b] = [...fingers.current.values()]
    return b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) } : { ...a, d: 0 }
  }
  const lift = (e: React.PointerEvent) => void fingers.current.delete(e.pointerId)

  const loaded = (url: string) => (e: SyntheticEvent<HTMLImageElement>) => {
    const next = read(e.currentTarget)
    setStates((all) => ({ ...all, [url]: next }))
  }
  // IGN drops a tile now and then under a burst of them, which looks the same here as ground it has no photo of.
  const failed = (url: string) => () => {
    if (retried.has(url)) setStates((all) => ({ ...all, [url]: 'failed' }))
    else setTimeout(() => setRetried((all) => new Set(all).add(url)), AGAIN_MS)
  }

  const at = mercator(place)
  const scale = 256 * 2 ** view.z
  return (
    <div
      ref={ref}
      className={s.map}
      role="application"
      aria-label={label}
      tabIndex={0}
      onPointerDown={(e) => {
        if (e.button) return
        e.currentTarget.setPointerCapture(e.pointerId)
        if (fingers.current.size < 2) fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
      }}
      onPointerMove={(e) => {
        if (!fingers.current.has(e.pointerId)) return
        const from = grip()
        fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
        const to = grip()
        const box = e.currentTarget.getBoundingClientRect()
        onView((v) => {
          const k = 256 * 2 ** v.z
          const moved = clampView({ ...v, x: v.x - (to.x - from.x) / k, y: v.y - (to.y - from.y) / k }, layer)
          return from.d && to.d ? zoomAt(moved, Math.log2(to.d / from.d), to.x - box.left - box.width / 2, to.y - box.top - box.height / 2, layer) : moved
        })
      }}
      onPointerUp={lift}
      onPointerCancel={lift}
    >
      {[under, sharp].map((tiles, k) =>
        tiles.map((t) => (
          <img
            key={`${k}${t.url}`}
            className={cx(s.tile, states[t.url] === 'photo' && s.tileOn)}
            style={{ transform: `translate(${t.left}px, ${t.top}px)`, width: t.side + 0.5, height: t.side + 0.5 }}
            src={retried.has(t.url) ? again(t.url) : t.url}
            crossOrigin="anonymous"
            alt=""
            draggable={false}
            onLoad={loaded(t.url)}
            onError={failed(t.url)}
          />
        )),
      )}
      <span className={s.reticle} style={{ transform: `translate(${(at.x - view.x) * scale + w / 2}px, ${(at.y - view.y) * scale + h / 2}px)` }}>
        <Reticle size={56} />
      </span>
    </div>
  )
}
