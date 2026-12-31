/**
 * One image of the place, large, and beside it any other for comparison: the satellites', IGN's from planes since 1950,
 * and Esri's releases (./shots.tsx has the list). A full-viewport ink layer over the results, a portal on <body>, like
 * the time-lapse.
 *
 * Why it works the way it does:
 *  - It opens on the image that was pressed, alone. "Compare" opens an empty view beside it, and the next image picked
 *    in the list goes there; up to four, and each can be taken away again.
 *  - One view (centre and zoom) for every map: the same ground, another year, is the whole point. The mouse over one
 *    shows a cross at the same spot in the others.
 *  - The view follows the image only where it must (viewFor): a street's zoom is a blur on a satellite photo.
 *  - With several views, an image picked replaces the one last touched, which is outlined. One already on screen is only
 *    outlined.
 *
 * It owns the keyboard while open (Esc, arrows, + and −), a back-stack layer, and the overlay contract
 * (<html data-overlay="aerial">), so the globe rests under it.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import enAerial from '@/i18n/en/aerial'
import { useMsgs } from '@/i18n/runtime'
import { clampView, IGN_HR, IGN_PCRS, MAX_PANES, maxViewZoom, mercator, PHOTO_ZOOM, viewFor, zoomAt, type MapView, type TileLayer } from '@/imagery/aerial'
import { useBackLayer } from '@/lib/backStack'
import type { ResultsModel } from '@/ui/results/model'
import { Button, Glyph, Kbd, cx } from '@/ui/system'
import { ShotThumb } from './Images'
import { Pane } from './Pane'
import { KINDS, useArchiveState, useShots, type Kind, type Shot, type Source } from './shots'
import s from './Aerial.module.css'

/** An arrow key's step, CSS px */
const STEP_PX = 120

export interface AerialProps {
  model: ResultsModel
  /** The place's name as shown */
  label: string
  open: { id: string; compare: boolean }
  mobile: boolean
  onClose: () => void
}

export function Aerial(props: AerialProps) {
  return createPortal(<Viewer {...props} />, document.body)
}

function Viewer({ model, label, open, mobile, onClose }: AerialProps) {
  const m = useMsgs(enAerial)
  const { place } = model.report
  const rootRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  const shots = useShots(model)
  const { ign, asking, none, esri, retry } = useArchiveState(place)
  const [kind, setKind] = useState<Kind>()
  /** One per view; undefined where one waits for its image */
  const [ids, setIds] = useState<readonly (string | undefined)[]>(open.compare ? [open.id, undefined] : [open.id])
  const [active, setActive] = useState(ids.length - 1)
  const panes = ids.map((id, i) => ({ i, id, shot: shots.find((x) => x.id === id) }))
  const several = panes.length > 1
  const empty = ids.indexOf(undefined)
  const bound = panes.reduce<TileLayer>((a, { shot }) => (shot && maxViewZoom(shot.layer) > maxViewZoom(a) ? shot.layer : a), panes.find((p) => p.shot)?.shot?.layer ?? IGN_HR)

  const [view, setView] = useState<MapView>(() => ({ ...mercator(place), z: PHOTO_ZOOM }))
  const move = useCallback((next: (v: MapView) => MapView) => setView(next), [])
  const settle = (shot: Shot, alone: boolean) => {
    const box = stageRef.current?.getBoundingClientRect()
    setView((v) => viewFor(shot.layer, v, place, box ? Math.min(box.width, box.height) : 600, alone))
  }
  // Before the first paint: the image it opens on, whole or close as its kind asks.
  useLayoutEffect(() => {
    const shot = panes[0].shot
    if (shot) settle(shot, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // Layers with coarser pixels than the last end sooner.
  useEffect(() => setView((v) => clampView(v, bound)), [bound])

  const pick = (shot: Shot) => {
    const shown = ids.indexOf(shot.id)
    if (shown >= 0) return setActive(shown)
    const to = empty >= 0 ? empty : active
    setIds(ids.map((id, i) => (i === to ? shot.id : id)))
    setActive(to)
    settle(shot, !several)
  }
  const compare = () => {
    if (empty >= 0) return setActive(empty)
    setIds([...ids, undefined])
    setActive(ids.length)
    listRef.current?.scrollTo({ top: 0 })
  }
  const remove = (i: number) => {
    setIds(ids.filter((_, k) => k !== i))
    setActive((a) => Math.max(0, a > i || a === ids.length - 1 ? a - 1 : a))
  }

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
  const titleOf = (x: Shot) => `${x.name} · ${x.when}`
  const listed = shots.filter((x) => !kind || x.kind === kind).reverse()
  const counts = KINDS.map((k) => ({ k, n: shots.filter((x) => x.kind === k).length })).filter(({ k, n }) => n || k === 'esri' || (k === 'ign' && ign))
  const on = (k: Source) => panes.some((p) => p.shot?.source === k)
  const credits = [
    on('ign') && '© IGN – Géoplateforme',
    on('esri') && 'Esri World Imagery Wayback · Esri, Vantor, Earthstar Geographics, and the GIS User Community',
    on('sat') && 'Copernicus Sentinel, USGS/NASA Landsat, NASA GIBS, EUMETSAT',
  ].filter(Boolean)

  return (
    <div ref={rootRef} className={cx(s.overlay, mobile && s.mobile)} role="dialog" aria-modal="true" aria-label={m.dialog(label)} tabIndex={-1}>
      <header className={s.bar}>
        <span className={s.barLabel}>
          {`${m.title} `}
          <span className={s.dim}>/ </span>
          <span className={s.place}>
            <bdi>{label}</bdi>
          </span>
        </span>
        <button type="button" className={s.close} onClick={onClose} aria-label={m.close} aria-keyshortcuts="Escape">
          <span className={s.closeText}>{m.close}</span>
          <Kbd className={s.closeText}>{m.escKey}</Kbd>
          <Glyph name="close" size={14} />
        </button>
      </header>
      <div className={s.body}>
        <div ref={stageRef} className={s.stage}>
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
            {panes.map(({ i, shot }) => (
              <Pane
                key={i}
                n={several ? i + 1 : undefined}
                active={i === active}
                onActive={() => setActive(i)}
                onRemove={several ? () => remove(i) : undefined}
                layer={shot?.layer}
                bound={bound}
                title={shot ? titleOf(shot) : ''}
                sub={shot?.sub}
                place={place}
                view={view}
                onView={move}
              />
            ))}
          </div>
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
          {empty >= 0 ? (
            <p className={cx(s.hint, s.ask)} role="status">
              {m.pickOne}
            </p>
          ) : panes.length < MAX_PANES ? (
            <Button variant="primary" className={s.compare} onClick={compare}>
              {m.compare}
            </Button>
          ) : null}
          {several && empty < 0 ? <p className={s.hint}>{m.goesTo(active + 1)}</p> : null}
          <div className={s.tabs} role="group" aria-label={m.sources}>
            {[{ k: undefined, n: shots.length }, ...counts].map(({ k, n }) => (
              <button key={k ?? 'all'} type="button" className={s.tab} aria-pressed={k === kind} onClick={() => (setKind(k), listRef.current?.scrollTo({ top: 0 }))}>
                {k ? m.kind[k] : m.every} <span className={s.dim}>{n}</span>
              </button>
            ))}
          </div>
          <div ref={listRef} className={s.list}>
            {listed.map((x) => {
              const at = ids.indexOf(x.id)
              return (
                <button key={x.id} type="button" className={s.row} aria-pressed={at >= 0} data-on={at >= 0 && at === active ? '' : undefined} onClick={() => pick(x)}>
                  <span className={s.thumb}>
                    <ShotThumb shot={x} />
                    {at >= 0 && several ? <span className={s.badge}>{at + 1}</span> : null}
                  </span>
                  <span className={s.rowText}>
                    <span className={s.rowTitle}>{x.when}</span>
                    <span className={s.rowSub}>{x.name}</span>
                    {x.sub ? <span className={s.rowSub}>{x.sub}</span> : null}
                  </span>
                </button>
              )
            })}
            {(!kind || kind === 'esri') && esri !== 'listed' ? (
              <div className={s.listNote} role="status">
                <p>{esri === 'failed' ? m.listFailed : m.listing}</p>
                {esri === 'failed' ? (
                  <Button size="sm" onClick={retry}>
                    {m.retry}
                  </Button>
                ) : null}
              </div>
            ) : null}
            {kind === 'ign' && asking ? (
              <p className={s.listNote} role="status">
                {m.asking}
              </p>
            ) : kind === 'ign' && none.length ? (
              <p className={s.listNote}>{m.noneHere(none.map((l) => (l === IGN_HR ? m.hr : l === IGN_PCRS ? m.pcrs : l.id.replace('-', '–'))).join(', '))}</p>
            ) : null}
          </div>
        </aside>
      </div>
    </div>
  )
}
