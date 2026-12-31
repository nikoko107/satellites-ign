/**
 * One image of the place, large, and beside it any other for comparison: the satellites', IGN's from planes since 1950,
 * and Esri's releases (./shots.tsx has the list). A full-viewport ink layer over the results, a portal on <body>, like
 * the time-lapse.
 *
 * Why it works the way it does:
 *  - It opens on the image that was pressed, alone. Two or four views fill at once with images far apart in time
 *    (fillViews), and the first new one is touched, so the next image picked goes there.
 *  - One view (centre and zoom) for every map: the same ground, another year, is the whole point. The mouse over one
 *    shows a cross at the same spot in the others.
 *  - The view follows the image only where it must (viewFor): a street's zoom is a blur on a satellite photo.
 *  - With several views, an image picked replaces the one last touched, which is outlined. One already on screen is only
 *    outlined.
 *  - The reader's rectangles (./notes.ts) show on every view, and are then set on each image apart.
 *
 * It owns the keyboard while open (Esc, arrows, + and −), a back-stack layer, and the overlay contract
 * (<html data-overlay="aerial">), so the globe rests under it.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import enAerial from '@/i18n/en/aerial'
import { useMsgs } from '@/i18n/runtime'
import { clampView, IGN_HR, IGN_PCRS, maxViewZoom, mercator, PHOTO_ZOOM, viewFor, zoomAt, type MapView, type TileLayer } from '@/imagery/aerial'
import { useBackLayer } from '@/lib/backStack'
import { slug } from '@/ui/results/lib/captures'
import type { ResultsModel } from '@/ui/results/model'
import { Button, Glyph, Kbd, cx } from '@/ui/system'
import { ShotThumb } from './Images'
import { NotesBar } from './Notes'
import { useNotes } from './notes'
import { Pane } from './Pane'
import { fillViews, KINDS, useArchiveState, useShots, type Kind, type Shot } from './shots'
import s from './Aerial.module.css'

/** An arrow key's step, CSS px */
const STEP_PX = 120
/** The views offered at once */
const COUNTS = [1, 2, 4] as const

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
  /** One per view; undefined while there is no image for it */
  const [ids, setIds] = useState<readonly (string | undefined)[]>(open.compare ? [open.id, undefined] : [open.id])
  const [active, setActive] = useState(open.compare ? 1 : 0)
  const panes = ids.map((id, i) => ({ i, id, shot: shots.find((x) => x.id === id) }))
  const several = panes.length > 1
  // A view still empty takes the first image that comes for it.
  useEffect(() => setIds((all) => (all.includes(undefined) ? fillViews(all, all.length, shots) : all)), [shots, ids])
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
    setIds(ids.map((id, i) => (i === active ? shot.id : id)))
    settle(shot, !several)
  }
  const showViews = (n: number) => {
    // Fewer views keep the one last touched first.
    if (n < ids.length) {
      setIds([ids[active], ...ids.filter((_, i) => i !== active)].slice(0, n))
      setActive(0)
    } else if (n > ids.length) {
      setIds(fillViews(ids, n, shots))
      setActive(ids.length)
    }
  }

  const { lat, lon } = place
  useEffect(() => {
    useNotes.getState().open({ lat, lon })
    return () => useNotes.getState().edit(false)
  }, [lat, lon])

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
      if ((e.metaKey || e.ctrlKey) && e.key === 'z') {
        e.preventDefault()
        return useNotes.getState().undo()
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return
      e.stopPropagation()
      if (e.key === 'Escape') {
        e.preventDefault()
        // The rectangle in hand first, then the viewer.
        const notes = useNotes.getState()
        if (notes.drawing || notes.selected !== undefined) notes.arm(false)
        else onCloseRef.current()
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        useNotes.getState().remove()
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
  const credits = [...new Set(panes.flatMap((p) => p.shot?.credit ?? []))]

  const [saving, setSaving] = useState<'busy' | 'failed'>()
  const savePng = async () => {
    setSaving('busy')
    try {
      const { comparisonPng, save } = await import('./exportPng')
      const els = [...(stageRef.current?.querySelectorAll<HTMLElement>('[data-pane]') ?? [])]
      const blob = await comparisonPng({
        views: els.map((el, i) => ({ el, image: panes[i].id ?? '', title: panes[i].shot ? titleOf(panes[i].shot) : '', sub: panes[i].shot?.sub })),
        view,
        boxes: useNotes.getState().boxes,
        caption: `Survol · ${label} · ${place.lat.toFixed(4)}, ${place.lon.toFixed(4)}`,
        credits,
      })
      save(blob, `${['survol', slug(label), new Date().toISOString().slice(0, 10)].filter(Boolean).join('-')}.png`)
      setSaving(undefined)
    } catch (err) {
      console.error(err)
      setSaving('failed')
    }
  }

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
        <span className={s.actions}>
          {saving === 'failed' ? (
            <span className={s.failed} role="status">
              {m.pngFailed}
            </span>
          ) : null}
          <Button size="sm" onClick={() => void savePng()} disabled={saving === 'busy' || !panes.some((p) => p.shot)} aria-label={m.png}>
            <Glyph name="download" size={12} />
            {saving === 'busy' ? m.pngBusy : mobile ? 'PNG' : m.png}
          </Button>
          <button type="button" className={s.close} onClick={onClose} aria-label={m.close} aria-keyshortcuts="Escape">
            <span className={s.closeText}>{m.close}</span>
            <Kbd className={s.closeText}>{m.escKey}</Kbd>
            <Glyph name="close" size={14} />
          </button>
        </span>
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
          {mobile ? null : <NotesBar compact={false} />}
          {/* The sources' own credit lines, the same in every language */}
          <span className={s.credit} lang="en">
            {credits.join(' · ')}
          </span>
        </div>
        <aside className={s.side}>
          <div className={s.views} role="group" aria-label={m.compare}>
            <span className={s.viewsLabel}>{m.compare}</span>
            {COUNTS.map((n) => (
              <button key={n} type="button" className={s.tab} aria-pressed={n === ids.length} aria-label={m.nViews(n)} title={m.nViews(n)} onClick={() => showViews(n)}>
                {n}
              </button>
            ))}
          </div>
          {mobile ? <NotesBar compact /> : null}
          {several ? <p className={s.hint}>{m.goesTo(active + 1)}</p> : null}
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
