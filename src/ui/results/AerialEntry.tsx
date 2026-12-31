/**
 * The aerial photos' way in from the results (src/ui/aerial/), and the layer that mounts them. One quiet line under the
 * time-lapse's, offered for every place: Esri's archive covers the world, IGN's layers join it in France. The map is a
 * chunk of its own, fetched on a hover, a touch or the press.
 */
import { useEffect, useState, type ComponentType } from 'react'
import enAerial from '@/i18n/en/aerial'
import { useLocale, useMsgs } from '@/i18n/runtime'
import { hasIgn } from '@/imagery/aerial'
import { useAerialUi } from '@/state/aerial'
import type { Place } from '@/types'
import type { AerialProps } from '@/ui/aerial'
import { Glyph } from '@/ui/system'
import type { ResultsModel } from './model'
import { placeName } from './placeName'
import s from './TimelapseEntry.module.css'

let chunk: Promise<typeof import('@/ui/aerial')> | undefined
function loadAerial() {
  chunk ??= import('@/ui/aerial')
  chunk.catch(() => (chunk = undefined))
  return chunk
}

export function AerialRow({ place }: { place: Place }) {
  const m = useMsgs(enAerial)
  const warm = () => void loadAerial().catch(() => undefined)
  return (
    <button type="button" className={s.row} onClick={() => useAerialUi.getState().show()} onPointerEnter={warm} onPointerDown={warm} onFocus={warm}>
      <span className={s.line}>
        <Glyph name="reticle" size={14} />
        <span className={s.text}>
          <span className={s.title}>{m.title}</span>
          <span className={s.sub}>{hasIgn(place) ? m.subIgn : m.subWorld}</span>
        </span>
        <Glyph name="arrow-right" size={12} className={s.arrow} />
      </span>
    </button>
  )
}

export function AerialLayer({ model, mobile }: { model: ResultsModel | undefined; mobile: boolean }) {
  const open = useAerialUi((a) => a.open)
  const close = useAerialUi((a) => a.close)
  const [Viewer, setViewer] = useState<ComponentType<AerialProps> | null>(null)
  // The place's name is worded in the active language (placeName).
  useLocale()

  // A new place closes it: the map would still be over the last one.
  const placeKey = model ? `${model.report.place.lat},${model.report.place.lon}` : ''
  useEffect(() => close, [placeKey, close])

  useEffect(() => {
    if (!open || Viewer) return
    let alive = true
    loadAerial().then(
      (m) => alive && setViewer(() => m.Aerial),
      () => alive && close(),
    )
    return () => {
      alive = false
    }
  }, [open, Viewer, close])

  if (!open || !model || !Viewer) return null
  const { place } = model.report
  return <Viewer place={{ label: placeName(place), lat: place.lat, lon: place.lon, countryCode: place.countryCode }} mobile={mobile} onClose={close} />
}
