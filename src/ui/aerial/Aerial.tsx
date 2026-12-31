/**
 * Aerial photos of the place, on a map: IGN's in France (BD ORTHO at 20 cm, the PCRS at 5 cm, and the mosaics of its
 * Remonter le temps since 1950, by period and by year), and everywhere the past releases of Esri's World Imagery (Wayback). A full-viewport
 * ink layer over the results, a portal on <body>, like the time-lapse.
 *
 * Why it works the way it does:
 *  - The view stays put when the layer changes: the same ground, another year, is the whole point.
 *  - The two sources are two tabs, and Esri's release list is asked for only when its tab opens: finding the releases
 *    that differ here reads a tile from much of the archive.
 *  - Not every layer covers every place (the PCRS least of all), so the map says when it has no photo at its centre.
 *  - A Wayback release is named by the day it was published; the day its photo was taken is said apart (./wayback.ts).
 *
 * It owns the keyboard while open (Esc, arrows, + and −), a back-stack layer, and the overlay contract
 * (<html data-overlay="aerial">), so the globe rests under it.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import enAerial from '@/i18n/en/aerial'
import { useMsgs } from '@/i18n/runtime'
import { clampView, hasIgn, IGN_HR, IGN_PCRS, IGN_PERIODS, IGN_YEARS, mercator, zoomAt, type MapView, type TileLayer } from '@/imagery/aerial'
import { useBackLayer } from '@/lib/backStack'
import type { Place } from '@/types'
import { Button, Glyph, Kbd, cx } from '@/ui/system'
import { AerialMap, type TileState } from './AerialMap'
import { releasesAt, takenOn, type Release } from './wayback'
import s from './Aerial.module.css'

const START_ZOOM = 17
/** An arrow key's step, CSS px */
const STEP_PX = 120

type Source = 'ign' | 'wayback'
type Releases = Release[] | 'loading' | 'failed'

export interface AerialProps {
  /** `label` as shown */
  place: Pick<Place, 'label' | 'lat' | 'lon' | 'countryCode'>
  mobile: boolean
  onClose: () => void
}

export function Aerial(props: AerialProps) {
  return createPortal(<Viewer {...props} />, document.body)
}

function Viewer({ place, mobile, onClose }: AerialProps) {
  const m = useMsgs(enAerial)
  const rootRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  const ign = hasIgn(place)
  const [source, setSource] = useState<Source>(ign ? 'ign' : 'wayback')
  const [ignLayer, setIgnLayer] = useState<TileLayer>(IGN_HR)
  const [releases, setReleases] = useState<Releases>('loading')
  const [picked, setPicked] = useState<number>()
  const [attempt, setAttempt] = useState(0)
  const [centre, setCentre] = useState<TileState>('loading')

  const list = Array.isArray(releases) ? releases : undefined
  const release = list?.find((r) => r.num === picked) ?? list?.[0]
  const layer = source === 'ign' ? ignLayer : release?.layer

  const [view, setView] = useState<MapView>(() => ({ ...mercator(place), z: START_ZOOM }))
  const move = useCallback((next: (v: MapView) => MapView) => setView(next), [])
  // A layer with coarser pixels than the last ends sooner.
  useEffect(() => {
    if (layer) setView((v) => clampView(v, layer))
  }, [layer])

  const { lat, lon } = place
  const wanted = source === 'wayback'
  const listed = !!list
  useEffect(() => {
    if (!wanted || listed) return
    const ctl = new AbortController()
    setReleases('loading')
    releasesAt({ lat, lon }, ctl.signal).then(
      (r) => !ctl.signal.aborted && setReleases(r),
      (err: unknown) => {
        if (ctl.signal.aborted) return
        console.error(err)
        setReleases('failed')
      },
    )
    return () => ctl.abort()
  }, [wanted, listed, lat, lon, attempt])

  const [taken, setTaken] = useState<{ num: number; t?: number }>()
  const num = wanted ? release?.num : undefined
  useEffect(() => {
    if (num === undefined) return
    const ctl = new AbortController()
    const set = (t?: number) => !ctl.signal.aborted && setTaken({ num, t })
    takenOn({ lat, lon }, num, ctl.signal).then(set, () => set())
    return () => ctl.abort()
  }, [num, lat, lon])

  useBackLayer('aerial', true, () => onCloseRef.current())

  useLayoutEffect(() => {
    const root = document.documentElement
    const prev = root.dataset.overlay
    root.dataset.overlay = 'aerial'
    return () => {
      if (root.dataset.overlay !== 'aerial') return
      if (prev) root.dataset.overlay = prev
      else delete root.dataset.overlay
    }
  }, [])

  // Focus in on open, back where it was on close.
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    rootRef.current?.focus({ preventScroll: true })
    return () => {
      if (prev?.isConnected) prev.focus({ preventScroll: true })
    }
  }, [])

  // A modal owns the keyboard, before the app under it; the browser's own chords pass through.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      e.stopPropagation()
      if (e.key === 'Escape') {
        e.preventDefault()
        onCloseRef.current()
      } else if (e.key === 'Tab') {
        const root = rootRef.current
        const all = [...(root?.querySelectorAll<HTMLElement>('button, [tabindex="0"]') ?? [])]
        const on = document.activeElement
        const to = e.shiftKey ? (on === all[0] || on === root ? all.at(-1) : undefined) : on === all.at(-1) ? all[0] : undefined
        if (to) {
          e.preventDefault()
          to.focus()
        }
      } else if (layer) {
        const pan = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
        const dz = e.key === '+' || e.key === '=' ? 1 : e.key === '-' ? -1 : 0
        if (!pan && !dz) return
        e.preventDefault()
        setView((v) => {
          if (!pan) return zoomAt(v, dz, 0, 0, layer)
          const k = STEP_PX / (256 * 2 ** v.z)
          return clampView({ ...v, x: v.x + pan[0] * k, y: v.y + pan[1] * k }, layer)
        })
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [layer])

  const row = (l: TileLayer, title: string, sub?: string) => (
    <button key={l.id} type="button" className={s.row} aria-pressed={ignLayer.id === l.id} onClick={() => setIgnLayer(l)}>
      <span className={s.rowTitle}>{title}</span>
      {sub ? <span className={s.rowSub}>{sub}</span> : null}
    </button>
  )
  const zoomBy = (dz: number) => () => layer && setView((v) => zoomAt(v, dz, 0, 0, layer))
  const message = !layer
    ? releases === 'failed'
      ? m.listFailed
      : list
        ? m.noReleases
        : m.listing
    : centre === 'blank'
      ? m.noPhoto
      : centre === 'failed'
        ? m.noAnswer
        : undefined

  return (
    <div ref={rootRef} className={cx(s.overlay, mobile && s.mobile)} role="dialog" aria-modal="true" aria-label={m.dialog(place.label)} tabIndex={-1}>
      <header className={s.bar}>
        <span className={s.barLabel}>
          {`${m.title} `}
          <span className={s.dim}>/ </span>
          <span className={s.place}>
            <bdi>{place.label}</bdi>
          </span>
        </span>
        <button type="button" className={s.close} onClick={onClose} aria-label={m.close} aria-keyshortcuts="Escape">
          <span className={s.closeText}>{m.close}</span>
          <Kbd className={s.closeText}>{m.escKey}</Kbd>
          <Glyph name="close" size={14} />
        </button>
      </header>
      <div className={s.body}>
        <div className={s.stage}>
          {layer ? <AerialMap layer={layer} place={place} view={view} onView={move} onCentre={setCentre} label={m.map} /> : null}
          {message ? (
            <div className={s.message} role="status">
              <p>{message}</p>
              {releases === 'failed' && !layer ? (
                <Button size="sm" onClick={() => setAttempt((a) => a + 1)}>
                  {m.retry}
                </Button>
              ) : null}
            </div>
          ) : null}
          <div className={s.zoom}>
            <button type="button" onClick={zoomBy(1)} aria-label={m.zoomIn}>
              +
            </button>
            <button type="button" onClick={zoomBy(-1)} aria-label={m.zoomOut}>
              −
            </button>
          </div>
          {/* The sources' own credit lines, the same in every language */}
          <span className={s.credit} lang="en">
            {source === 'ign' ? '© IGN – Géoplateforme' : 'Esri World Imagery Wayback · Esri, Vantor, Earthstar Geographics, and the GIS User Community'}
          </span>
        </div>
        <aside className={s.side}>
          {ign ? (
            <div className={s.tabs} role="group" aria-label={m.sources}>
              {(['ign', 'wayback'] as const).map((k) => (
                <button key={k} type="button" className={s.tab} aria-pressed={k === source} onClick={() => setSource(k)}>
                  {k === 'ign' ? 'IGN' : 'Esri Wayback'}
                </button>
              ))}
            </div>
          ) : null}
          <div className={s.list}>
            {source === 'ign' ? (
              <>
                {row(IGN_HR, m.hr, m.hrSub)}
                {row(IGN_PCRS, m.pcrs, m.pcrsSub)}
                <h3 className={s.group}>{m.historic}</h3>
                {[...IGN_PERIODS].reverse().map((l) => row(l, l.id.replace('-', '–')))}
                <h3 className={s.group}>{m.byYear}</h3>
                <div className={s.years}>
                  {[...IGN_YEARS].reverse().map((l) => (
                    <button key={l.id} type="button" className={s.year} aria-pressed={ignLayer.id === l.id} onClick={() => setIgnLayer(l)}>
                      {l.id}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              list?.map((r) => (
                <button key={r.num} type="button" className={s.row} aria-pressed={r === release} onClick={() => setPicked(r.num)}>
                  <span className={s.rowTitle}>{m.day(r.published)}</span>
                  {r === release ? <span className={s.rowSub}>{taken?.num !== r.num ? '…' : taken.t ? m.taken(m.day(taken.t)) : m.takenUnknown}</span> : null}
                </button>
              ))
            )}
          </div>
          <p className={s.note}>{source === 'ign' ? m.noteIgn : m.noteWayback}</p>
        </aside>
      </div>
    </div>
  )
}
