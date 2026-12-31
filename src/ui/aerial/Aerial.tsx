/**
 * Aerial photos of the place: IGN's in France (BD ORTHO at 20 cm, the PCRS at 5 cm, and the mosaics of its Remonter le
 * temps since 1950, by period and by year), and everywhere the past releases of Esri's World Imagery (Wayback). One, two
 * or four of them side by side over the same ground. A full-viewport ink layer over the results, a portal on <body>,
 * like the time-lapse.
 *
 * Why it works the way it does:
 *  - One view (centre and zoom) for every map: the same ground, another year, is the whole point. The mouse over one
 *    shows a cross at the same spot in the others.
 *  - It opens on several photos far apart in time (paneChoices), not on one and a list to try.
 *  - The list has only what exists at the place, each with its own photo of it (./probe.ts); what has none is named
 *    under it. Away from the place a map can still run out of photos, and says so.
 *  - A photo picked in the list goes to the view last touched, which is outlined. One already on screen is only outlined.
 *  - A Wayback release is named by the day it was published; the day its photo was taken is said apart (./wayback.ts).
 *
 * It owns the keyboard while open (Esc, arrows, + and −), a back-stack layer, and the overlay contract
 * (<html data-overlay="aerial">), so the globe rests under it.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import enAerial from '@/i18n/en/aerial'
import { useMsgs } from '@/i18n/runtime'
import {
  clampView,
  fillPanes,
  hasIgn,
  IGN_HR,
  IGN_PCRS,
  IGN_PERIODS,
  IGN_YEARS,
  MAX_PANES,
  maxViewZoom,
  mercator,
  paneChoices,
  tileAt,
  zoomAt,
  type MapView,
  type TileLayer,
} from '@/imagery/aerial'
import { useBackLayer } from '@/lib/backStack'
import type { Place } from '@/types'
import { Button, Glyph, Kbd, cx } from '@/ui/system'
import { Pane } from './Pane'
import { PLACE_ZOOM, useHere } from './probe'
import { releasesAt, takenOn, type Release } from './wayback'
import s from './Aerial.module.css'

const START_ZOOM = 17
/** An arrow key's step, CSS px */
const STEP_PX = 120

/** The views offered at once */
const COUNTS = [1, 2, MAX_PANES] as const
/** In the order they are asked: what the views open on first */
const IGN_LAYERS = [IGN_HR, ...IGN_PERIODS, IGN_PCRS, ...IGN_YEARS]
const NO_LAYERS: TileLayer[] = []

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
  const [releases, setReleases] = useState<Releases>('loading')
  const [attempt, setAttempt] = useState(0)
  const [count, setCount] = useState<number>(mobile ? 2 : MAX_PANES)
  const [active, setActive] = useState(0)
  const [picks, setPicks] = useState<readonly (string | undefined)[]>([])

  const list = Array.isArray(releases) ? releases : undefined
  const here = useHere(ign ? IGN_LAYERS : NO_LAYERS, place)
  const choices = useMemo(() => paneChoices(ign, list?.map((r) => r.layer.id) ?? [], count), [ign, list, count])
  const ids = fillPanes(picks, count, choices, (id) => here[id] === 'none')
  const layerOf = (id: string | undefined) => IGN_LAYERS.find((l) => l.id === id) ?? list?.find((r) => r.layer.id === id)?.layer
  // A view with nothing for it waits for the releases, one at a time; once they are known it is not drawn.
  const waiting = releases === 'loading' ? ids.indexOf(undefined) : -1
  const panes = ids.map((id, i) => ({ i, layer: layerOf(id) })).filter((p) => p.layer || p.i === waiting)
  const on = panes.some((p) => p.i === active) ? active : (panes[0]?.i ?? 0)
  const bound = panes.reduce<TileLayer>((a, { layer }) => (layer && maxViewZoom(layer) > maxViewZoom(a) ? layer : a), panes.find((p) => p.layer)?.layer ?? IGN_HR)

  const pick = (id: string) => {
    const shown = ids.indexOf(id)
    if (shown >= 0) setActive(shown)
    else setPicks(Object.assign([...ids], { [on]: id }))
  }
  const showViews = (n: number) => {
    // Fewer views keep the one last touched, and the others behind it for when there is room again.
    if (n < count) setPicks([ids[on], ...ids.filter((id, i) => i !== on && id), ...picks.slice(count)])
    setCount(n)
    setActive(n < count ? 0 : on)
  }

  const [view, setView] = useState<MapView>(() => ({ ...mercator(place), z: START_ZOOM }))
  const move = useCallback((next: (v: MapView) => MapView) => setView(next), [])
  // Layers with coarser pixels than the last end sooner.
  useEffect(() => setView((v) => clampView(v, bound)), [bound])

  const { lat, lon } = place
  useEffect(() => {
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
  }, [lat, lon, attempt])

  // When each release's photo was taken: null when Esri does not say.
  const [taken, setTaken] = useState<Record<number, number | null>>({})
  useEffect(() => {
    if (!list) return
    const ctl = new AbortController()
    for (const { num } of list) {
      const set = (t?: number) => !ctl.signal.aborted && setTaken((all) => ({ ...all, [num]: t ?? null }))
      takenOn({ lat, lon }, num, ctl.signal).then(set, () => set())
    }
    return () => ctl.abort()
  }, [list, lat, lon])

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
      } else {
        const pan = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
        const dz = e.key === '+' || e.key === '=' ? 1 : e.key === '-' ? -1 : 0
        if (!pan && !dz) return
        e.preventDefault()
        setView((v) => {
          if (!pan) return zoomAt(v, dz, 0, 0, bound)
          const k = STEP_PX / (256 * 2 ** v.z)
          return clampView({ ...v, x: v.x + pan[0] * k, y: v.y + pan[1] * k }, bound)
        })
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [bound])

  const zoomBy = (dz: number) => () => setView((v) => zoomAt(v, dz, 0, 0, bound))
  const titleOf = (id: string) => {
    if (id === IGN_HR.id) return m.hr
    if (id === IGN_PCRS.id) return m.pcrs
    const r = list?.find((x) => x.layer.id === id)
    return r ? m.day(r.published) : id.replace('-', '–')
  }
  const takenLine = (r: Release) => (taken[r.num] === undefined ? '…' : taken[r.num] ? m.taken(m.day(taken[r.num]!)) : m.takenUnknown)

  /** A photo in the list: itself, small, its name, and the view it is in. */
  const item = (l: TileLayer, sub?: string, small?: boolean) => {
    const at = ids.indexOf(l.id)
    return (
      <button key={l.id} type="button" className={small ? s.year : s.row} aria-pressed={at >= 0} data-on={at === on ? '' : undefined} onClick={() => pick(l.id)}>
        <span className={s.thumb}>
          {here[l.id] === 'photo' || l.id.startsWith('wb') ? <img src={tileAt(l, place, PLACE_ZOOM)} crossOrigin="anonymous" alt="" loading="lazy" draggable={false} /> : null}
          {at >= 0 && panes.length > 1 ? <span className={s.badge}>{at + 1}</span> : null}
        </span>
        <span className={s.rowText}>
          <span className={s.rowTitle}>{titleOf(l.id)}</span>
          {sub ? <span className={s.rowSub}>{sub}</span> : null}
        </span>
      </button>
    )
  }
  const kept = (all: readonly TileLayer[]) => all.filter((l) => here[l.id] && here[l.id] !== 'none').reverse()
  const periods = kept(IGN_PERIODS)
  const years = kept(IGN_YEARS)
  const asking = IGN_LAYERS.some((l) => !here[l.id])
  const none = [IGN_PCRS, ...IGN_PERIODS, ...IGN_YEARS].filter((l) => here[l.id] === 'none').map((l) => titleOf(l.id))
  const credits = [
    panes.some((p) => p.layer && !p.layer.id.startsWith('wb')) && '© IGN – Géoplateforme',
    panes.some((p) => p.layer?.id.startsWith('wb')) && 'Esri World Imagery Wayback · Esri, Vantor, Earthstar Geographics, and the GIS User Community',
  ].filter(Boolean)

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
          <div
            className={s.panes}
            data-panes={panes.length}
            onPointerMove={(e) => {
              // Where the mouse is from its own map's centre, for the crosses in the others.
              const box = (e.target as HTMLElement).closest(`.${s.pane}`)?.getBoundingClientRect()
              if (!box) return
              e.currentTarget.style.setProperty('--px', `${e.clientX - box.left - box.width / 2}px`)
              e.currentTarget.style.setProperty('--py', `${e.clientY - box.top - box.height / 2}px`)
            }}
          >
            {panes.map(({ i, layer }) => {
              const r = list?.find((x) => x.layer === layer)
              return (
                <Pane
                  key={i}
                  n={panes.length > 1 ? i + 1 : undefined}
                  active={i === on}
                  onActive={() => {
                    setActive(i)
                    if (layer && ign) setSource(r ? 'wayback' : 'ign')
                  }}
                  layer={layer}
                  bound={bound}
                  title={layer ? (r ? `Esri ${titleOf(layer.id)}` : `IGN ${titleOf(layer.id)}`) : ''}
                  sub={r ? takenLine(r) : undefined}
                  place={place}
                  view={view}
                  onView={move}
                />
              )
            })}
          </div>
          {!panes.length ? (
            <p className={s.message} role="status">
              {releases === 'failed' ? m.listFailed : m.noReleases}
            </p>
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
            {credits.join(' · ')}
          </span>
        </div>
        <aside className={s.side}>
          <div className={s.views} role="group" aria-label={m.views}>
            <span className={s.viewsLabel}>{m.views}</span>
            {COUNTS.map((n) => (
              <button key={n} type="button" className={s.tab} aria-pressed={n === count} aria-label={m.nViews(n)} onClick={() => showViews(n)}>
                {n}
              </button>
            ))}
          </div>
          {panes.length > 1 ? <p className={s.hint}>{m.goesTo(on + 1)}</p> : null}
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
                {here[IGN_HR.id] === 'none' ? null : item(IGN_HR, m.hrSub)}
                {here[IGN_PCRS.id] && here[IGN_PCRS.id] !== 'none' ? item(IGN_PCRS, m.pcrsSub) : null}
                {periods.length ? <h3 className={s.group}>{m.historic}</h3> : null}
                {periods.map((l) => item(l))}
                {years.length ? <h3 className={s.group}>{m.byYear}</h3> : null}
                <div className={s.years}>{years.map((l) => item(l, undefined, true))}</div>
                {asking ? (
                  <p className={s.listNote} role="status">
                    {m.asking}
                  </p>
                ) : none.length ? (
                  <p className={s.listNote}>{m.noneHere(none.join(', '))}</p>
                ) : null}
              </>
            ) : list?.length ? (
              list.map((r) => item(r.layer, takenLine(r)))
            ) : (
              <div className={s.listNote} role="status">
                <p>{list ? m.noReleases : releases === 'failed' ? m.listFailed : m.listing}</p>
                {releases === 'failed' ? (
                  <Button size="sm" onClick={() => setAttempt((a) => a + 1)}>
                    {m.retry}
                  </Button>
                ) : null}
              </div>
            )}
          </div>
          <p className={s.note}>{source === 'ign' ? m.noteIgn : m.noteWayback}</p>
        </aside>
      </div>
    </div>
  )
}
