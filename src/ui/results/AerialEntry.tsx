/**
 * The place's images in the results (src/ui/aerial/), all sources together: the rows under the lead photo, the strip
 * along time, which shares its place with the week's passes, and the layer that mounts the viewer. All of it is one
 * chunk of its own, asked for when the results are up; until it is here each part keeps its room.
 */
import { useEffect, useState, type ReactNode } from 'react'
import enAerial from '@/i18n/en/aerial'
import { useLocale, useMsgs } from '@/i18n/runtime'
import { hasIgn } from '@/imagery/aerial'
import { useAerialUi } from '@/state/aerial'
import { cx } from '@/ui/system'
import type { ResultsModel } from './model'
import { placeName } from './placeName'
import s from './AerialEntry.module.css'

type Chunk = typeof import('@/ui/aerial')
let chunk: Promise<Chunk> | undefined
let ready: Chunk | undefined
function useChunk(): Chunk | undefined {
  const [here, setHere] = useState(ready)
  useEffect(() => {
    if (here) return
    let alive = true
    chunk ??= import('@/ui/aerial')
    chunk.then(
      (c) => {
        ready = c
        if (alive) setHere(c)
      },
      (err: unknown) => {
        chunk = undefined
        console.error(err)
      },
    )
    return () => {
      alive = false
    }
  }, [here])
  return here
}

export function AllImagesSection({ model }: { model: ResultsModel }) {
  const c = useChunk()
  const rows = 1 + Number(hasIgn(model.report.place)) + Number(model.photos.length > 0)
  return c ? <c.AllImages model={model} /> : <div style={{ height: 34 + rows * 162 }} />
}

/**
 * The strip's two scales: every image since 1950, and the week's passes. It opens on the images, and on the week while
 * a pass is selected (the globe and the strip then show the same moment), until the reader says which.
 */
export function useStrip(selected: boolean) {
  const [picked, setPicked] = useState<'images' | 'week'>()
  const shown = picked ?? (selected ? 'week' : 'images')
  const m = useMsgs(enAerial)
  const tabs = (
    <span className={s.tabs} role="group" aria-label={m.strip}>
      {(['images', 'week'] as const).map((k) => (
        <button key={k} type="button" className={s.tab} aria-pressed={k === shown} onClick={() => setPicked(k)}>
          {k === 'images' ? m.stripImages : m.stripWeek}
        </button>
      ))}
    </span>
  )
  return { shown, tabs }
}

/** `children`: the week's passes, where they take the images' place in the same frame (phones). */
export function ImageStrip({ model, tabs, compact, children }: { model: ResultsModel; tabs: ReactNode; compact?: boolean; children?: ReactNode }) {
  const c = useChunk()
  return (
    <div className={cx(s.strip, compact && s.compact)} data-strip>
      <div className={s.head}>
        {tabs}
        {c && !children ? (
          <span className={s.decades}>
            <c.Decades model={model} />
          </span>
        ) : null}
      </div>
      <div className={cx(s.track, !!children && s.week)}>{children ?? (c ? <c.Strip model={model} /> : null)}</div>
    </div>
  )
}

export function AerialLayer({ model, mobile }: { model: ResultsModel | undefined; mobile: boolean }) {
  const open = useAerialUi((a) => a.open)
  const close = useAerialUi((a) => a.close)
  const c = useChunk()
  // The place's name is worded in the active language (placeName).
  useLocale()

  // A new place closes it: the map would still be over the last one.
  const placeKey = model ? `${model.report.place.lat},${model.report.place.lon}` : ''
  useEffect(() => close, [placeKey, close])

  if (!model || !c) return null
  const { place } = model.report
  return (
    <>
      <c.ArchiveLoader key={placeKey} place={place} />
      {open ? <c.Aerial model={model} label={placeName(place)} mobile={mobile} open={open} onClose={close} /> : null}
    </>
  )
}
