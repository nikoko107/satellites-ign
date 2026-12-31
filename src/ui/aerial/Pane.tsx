/** One of the views: its image on a map, what it is, and what is missing in words. One without an image waits for a pick. */
import { useState } from 'react'
import enAerial from '@/i18n/en/aerial'
import { useMsgs } from '@/i18n/runtime'
import type { MapView, TileLayer } from '@/imagery/aerial'
import type { LatLon } from '@/types'
import { cx, Glyph } from '@/ui/system'
import { AerialMap, type TileState } from './AerialMap'
import s from './Aerial.module.css'

interface Props {
  /** 1 to 4; none when it is the only view */
  n?: number
  active: boolean
  onActive: () => void
  onRemove?: () => void
  /** None: the next image picked goes here */
  layer: TileLayer | undefined
  bound: TileLayer
  title: string
  sub?: string
  place: LatLon
  view: MapView
  onView: (next: (v: MapView) => MapView) => void
}

export function Pane({ n, active, onActive, onRemove, layer, bound, title, sub, place, view, onView }: Props) {
  const m = useMsgs(enAerial)
  const [centre, setCentre] = useState<TileState>('loading')
  const message = !layer ? m.pickOne : centre === 'blank' ? m.noPhoto : centre === 'failed' ? m.noAnswer : undefined
  return (
    <div className={cx(s.pane, n !== undefined && active && s.paneOn)} onPointerDownCapture={onActive}>
      {layer ? <AerialMap key={layer.picture ? layer.id : 'tiles'} layer={layer} bound={bound} place={place} view={view} onView={onView} onCentre={setCentre} label={`${title}. ${m.map}`} /> : null}
      <span className={s.pointer} aria-hidden />
      {layer ? (
        <p className={s.paneHead}>
          {n === undefined ? null : <span className={s.badge}>{n}</span>}
          <span className={s.rowTitle}>{title}</span>
          {sub ? <span className={s.paneSub}>{sub}</span> : null}
        </p>
      ) : null}
      {onRemove ? (
        <button type="button" className={s.remove} onClick={onRemove} aria-label={m.remove(title)}>
          <Glyph name="close" size={12} />
        </button>
      ) : null}
      {message ? (
        <p className={s.message} role="status">
          {message}
        </p>
      ) : null}
    </div>
  )
}
