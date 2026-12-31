/**
 * The place's images outside the viewer: "all images" in the results, one row to a source, and the strip that puts the
 * same images in the order they were taken, from 1950 to this week. A press on any of them opens it alone, large.
 *
 * The strip is even, one image after the other, and not to scale: forty years of France are three images and this week
 * alone is a dozen, so a true scale would be empty on one side and unreadable on the other. Every image carries its
 * date, and a line marks each new year.
 */
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import enAerial from '@/i18n/en/aerial'
import { useMsgs } from '@/i18n/runtime'
import { useAerialUi } from '@/state/aerial'
import { cx, prefersReducedMotion } from '@/ui/system'
import { loadPhoto, decodedPhoto } from '@/ui/results/images'
import type { ResultsModel } from '@/ui/results/model'
import { SOURCES, useArchiveState, useShots, type Shot, type Source } from './shots'
import s from './Images.module.css'

/** Where a satellite photo can be shown from once it is loaded and toned. */
export function usePhotoSrc(url: string | undefined): { src?: string; failed?: boolean } {
  const [state, setState] = useState<{ url?: string; src?: string; failed?: boolean }>({})
  useEffect(() => {
    if (!url) return
    const ctl = new AbortController()
    loadPhoto(url, ctl.signal).then(
      (img) => setState({ url, src: img.src }),
      () => !ctl.signal.aborted && setState({ url, failed: true }),
    )
    return () => ctl.abort()
  }, [url])
  if (!url) return {}
  return state.url === url ? state : { src: decodedPhoto(url)?.src }
}

export function ShotThumb({ shot }: { shot: Shot }) {
  const { thumb } = shot
  const ref = useRef<HTMLSpanElement>(null)
  const [near, setNear] = useState(false)
  // Toned photos are loaded by hand: only those about to be seen.
  useEffect(() => {
    if ('src' in thumb || near) return
    const watch = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: '200px' })
    watch.observe(ref.current!)
    return () => watch.disconnect()
  }, [thumb, near])
  const loaded = usePhotoSrc(near && 'load' in thumb ? thumb.load : undefined)
  const src = 'src' in thumb ? thumb.src : loaded.src
  return (
    <span ref={ref} className={s.thumb}>
      {src ? <img src={src} crossOrigin={src.startsWith('blob:') ? undefined : 'anonymous'} alt="" loading="lazy" draggable={false} /> : null}
    </span>
  )
}

function Card({ shot, label, newYear, decade }: { shot: Shot; label: string; newYear?: boolean; decade?: number }) {
  return (
    <button
      type="button"
      data-decade={decade}
      className={cx(s.card, newYear && s.newYear)}
      title={`${shot.name}, ${shot.when}. ${shot.sub}`}
      aria-label={`${shot.name}, ${shot.when}`}
      onClick={() => useAerialUi.getState().show(shot.id)}
    >
      <ShotThumb shot={shot} />
      <span className={s.when}>{shot.when}</span>
      <span className={s.name}>{label}</span>
    </button>
  )
}

/** A row that scrolls sideways, by the wheel too. */
function Scroller({ className, children, atEnd }: { className?: string; children: ReactNode; atEnd?: unknown }) {
  const ref = useRef<HTMLDivElement>(null)
  // The strip stays on its newest images while others arrive, until the reader moves it.
  useLayoutEffect(() => {
    const el = ref.current!
    if (atEnd !== undefined && !el.dataset.moved) el.scrollLeft = getComputedStyle(el).direction === 'rtl' ? -el.scrollWidth : el.scrollWidth
  }, [atEnd])
  useEffect(() => {
    const el = ref.current!
    const onWheel = (e: WheelEvent) => {
      if (atEnd === undefined || Math.abs(e.deltaX) >= Math.abs(e.deltaY) || el.scrollWidth <= el.clientWidth) return
      e.preventDefault()
      el.dataset.moved = ''
      el.scrollLeft += e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [atEnd === undefined])
  const touched = () => void (ref.current!.dataset.moved = '')
  return (
    <div ref={ref} className={cx(s.scroller, className)} onPointerDown={touched} onFocus={touched} onWheel={(e) => e.deltaX && touched()}>
      {children}
    </div>
  )
}

export function AllImages({ model }: { model: ResultsModel }) {
  const m = useMsgs(enAerial)
  const shots = useShots(model)
  const { ign, asking, esri, retry } = useArchiveState(model.report.place)
  const waiting: Record<Source, string | undefined> = {
    sat: undefined,
    ign: asking ? m.asking : m.noPhoto,
    esri: esri === 'loading' ? m.listing : esri === 'failed' ? m.listFailed : m.noReleases,
  }
  return (
    <section className={s.all} aria-label={m.title}>
      <h3 className={s.title}>
        {m.title} <span className={s.count}>{shots.length}</span>
      </h3>
      {SOURCES.filter((k) => (k === 'ign' ? ign : k === 'sat' ? shots.some((x) => x.source === k) : true)).map((k) => {
        const mine = shots.filter((x) => x.source === k).reverse()
        return (
          <div key={k} className={s.source}>
            <h4 className={s.sourceName}>
              {m.source[k]} <span className={s.count}>{mine.length || ''}</span>
            </h4>
            {mine.length ? (
              <Scroller className={s.row}>
                {mine.map((x) => (
                  <Card key={x.id} shot={x} label={x.name} />
                ))}
              </Scroller>
            ) : (
              <p className={cx(s.row, s.wait)} role="status">
                {waiting[k]}
                {k === 'esri' && esri === 'failed' ? (
                  <button type="button" className={s.retry} onClick={retry}>
                    {m.retry}
                  </button>
                ) : null}
              </p>
            )}
          </div>
        )
      })}
    </section>
  )
}

/** The strip's way through seventy years: the decades it has images of, each a press away. In the same frame as it. */
export function Decades({ model }: { model: ResultsModel }) {
  const decades = [...new Set(useShots(model).map(decadeOf))]
  const go = (d: number) => (e: MouseEvent) => {
    const card = e.currentTarget.closest('[data-strip]')?.querySelector<HTMLElement>(`[data-decade="${d}"]`)
    const row = card?.parentElement
    if (!row) return
    row.dataset.moved = ''
    row.scrollBy({ left: card.getBoundingClientRect().left - row.getBoundingClientRect().left, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }
  return decades.map((d) => (
    <button key={d} type="button" className={s.decade} onClick={go(d)}>
      {d}
    </button>
  ))
}

const decadeOf = (x: Shot) => Math.floor(yearOf(x.t) / 10) * 10
const yearOf = (t: number) => new Date(t).getUTCFullYear()

export function Strip({ model }: { model: ResultsModel }) {
  const shots = useShots(model)
  return (
    <Scroller className={s.strip} atEnd={shots}>
      {shots.map((x, i) => (
        <Card key={x.id} shot={x} label={x.name} decade={decadeOf(x)} newYear={i > 0 && yearOf(x.t) !== yearOf(shots[i - 1].t)} />
      ))}
    </Scroller>
  )
}
