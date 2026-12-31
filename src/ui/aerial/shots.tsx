/**
 * Every image there is of the place, in one list whatever took it: the week's satellite photos, the older ones of the
 * long time-lapse, IGN's from planes since 1950 and Esri's releases. The results' "all images", the strip along time
 * and the viewer all show this list, so an image has one name, one date and one place in time everywhere.
 *
 * Why a store filled by one component (ArchiveLoader): the panel, the strip and the viewer are three separate trees,
 * and the services must be asked once.
 *
 * What dates say:
 *  - An Esri release stands at the day its photo was TAKEN, once Esri has said it; else at the day it was published.
 *  - An IGN period stands at its first year, a year in its middle.
 *  - The present BD ORTHO and the PCRS carry no date in their tiles: they stand after IGN's newest dated photo.
 */
import { useEffect, useMemo } from 'react'
import { create } from 'zustand'
import enAerial from '@/i18n/en/aerial'
import { useLocale, useMsgs } from '@/i18n/runtime'
import { hasIgn, IGN_HR, IGN_PCRS, IGN_PERIODS, IGN_YEARS, pictureLayer, tileAt, type TileLayer } from '@/imagery/aerial'
import { LONG_HALF_KM } from '@/imagery/longLapse'
import { northInCropDeg, pcCropUrl } from '@/imagery/pcCrop'
import { frugal } from '@/lib/frugal'
import type { LatLon, Place } from '@/types'
import { credit } from '@/ui/results/Gallery'
import { cardSpec, cardUrl, hiResUrl, thumbUrl, type Photo } from '@/ui/results/lib/photos'
import { productLabel } from '@/ui/results/lib/captures'
import type { ResultsModel } from '@/ui/results/model'
import { useTimelapseRun } from '@/ui/timelapse/run'
import { PLACE_ZOOM, useHere, type Here } from './probe'
import { releasesAt, takenOn, type Release } from './wayback'

export type Source = 'sat' | 'ign' | 'esri'
export const SOURCES: readonly Source[] = ['sat', 'ign', 'esri']

/** What an image is, for the viewer's filters: photos of the ground from satellites, radar, weather, and the two archives */
export type Kind = 'photo' | 'radar' | 'weather' | 'ign' | 'esri'
export const KINDS: readonly Kind[] = ['photo', 'radar', 'weather', 'ign', 'esri']
const KIND_OF: Record<Photo['kind'], Kind> = { detailed: 'photo', radar: 'radar', mosaic: 'weather', geo: 'weather' }

export interface Shot {
  id: string
  source: Source
  kind: Kind
  /** Where it stands in time, ms */
  t: number
  /** "Sentinel-2C", "IGN", "Esri" */
  name: string
  /** "3 mai 2025", "1950–1965" */
  when: string
  /** The rest worth saying: resolution, publication day */
  sub: string
  /** The line its source asks for, the same in every language */
  credit: string
  layer: TileLayer
  /** Small: an address of its own, or one images.ts loads and tones */
  thumb: { src: string } | { load: string }
}

/** A satellite frame of the long time-lapse, already loaded */
export interface OldFrame {
  id: string
  t: number
  platform: string
  src: string
  halfKm: number
}
type Releases = Release[] | 'loading' | 'failed'

interface Archive {
  /** The place all this is about */
  key: string
  here: Readonly<Record<string, Here>>
  releases: Releases
  /** When each release's photo was taken; null when Esri does not say */
  taken: Readonly<Record<number, number | null>>
  old: readonly OldFrame[]
  /** Counts the times Esri's list was asked for again */
  attempt: number
  retry: () => void
}
const EMPTY: Pick<Archive, 'here' | 'releases' | 'taken' | 'old'> = { here: {}, releases: 'loading', taken: {}, old: [] }
export const useArchive = create<Archive>((set) => ({
  key: '',
  ...EMPTY,
  attempt: 0,
  retry: () => set((a) => ({ attempt: a.attempt + 1 })),
}))
const keyOf = (p: LatLon) => `${p.lat},${p.lon}`

/** In the order they are asked */
export const IGN_LAYERS = [IGN_HR, ...IGN_PERIODS, IGN_PCRS, ...IGN_YEARS]
const NO_LAYERS: TileLayer[] = []

// ── The list ─────────────────────────────────────────────────────────────────────────────────

/** "sentinel-2c" → "Sentinel-2C", "landsat-9" → "Landsat 9" */
export function platformTitle(p: string): string {
  const s = p.replace(/^landsat-/i, 'Landsat ').replace(/^sentinel/i, 'Sentinel').replace(/^(noaa|goes|nisar)/i, (w) => w.toUpperCase())
  return (s[0]?.toUpperCase() ?? '') + s.slice(1).replace(/(\d)([a-d])$/, (_, d: string, l: string) => d + l.toUpperCase())
}

type Words = Pick<typeof enAerial, 'day' | 'hr' | 'hrSub' | 'pcrs' | 'pcrsSub' | 'latest' | 'noDate' | 'published' | 'takenUnknown' | 'archivePhoto'>
export interface ShotsInput {
  photos: readonly Photo[]
  /** A satellite's name, when the report knows it */
  satName: (p: Photo) => string | undefined
  place: LatLon
  archive: Pick<Archive, 'here' | 'releases' | 'taken' | 'old'>
}

/** Every image, oldest first. */
export function buildShots({ photos, satName, place, archive }: ShotsInput, m: Words): Shot[] {
  const at = { lat: place.lat, lon: place.lon }
  const sats = photos.map((p): Shot => {
    const c = p.capture
    const load = cardUrl(c)
    const { halfSizeKm, px } = cardSpec(c)
    return {
      id: p.key,
      source: 'sat',
      kind: KIND_OF[p.kind],
      t: c.datetime,
      name: platformTitle(satName(p) ?? c.platform),
      when: m.day(c.datetime),
      sub: productLabel(c),
      credit: credit(c),
      layer: pictureLayer(p.key, px, { at, halfKm: halfSizeKm, north: northInCropDeg(load), load, sharper: hiResUrl(c) }),
      thumb: { load: thumbUrl(c) },
    }
  })
  const seen = new Set(photos.map((p) => p.capture.itemId))
  // Every crop of a place is cut on the same grid, so any scene's name gives the turn.
  const north = archive.old.length ? northInCropDeg(pcCropUrl('landsat-c2-l2', 'x', at, { halfSizeKm: LONG_HALF_KM, px: 500 })) : 0
  const old = archive.old
    .filter((f) => !seen.has(f.id))
    .map((f): Shot => ({
      id: `old:${f.id}`,
      source: 'sat',
      kind: 'photo',
      t: f.t,
      name: platformTitle(f.platform),
      when: m.day(f.t),
      sub: m.archivePhoto,
      credit: credit({ collection: /sentinel/i.test(f.platform) ? 'sentinel-2-l2a' : 'landsat-c2-l2', datetime: f.t }),
      layer: pictureLayer(`old:${f.id}`, /sentinel/i.test(f.platform) ? 1000 : 500, { at, halfKm: f.halfKm, north, src: f.src }),
      thumb: { src: f.src },
    }))

  const has = (l: TileLayer) => archive.here[l.id] === 'photo' || archive.here[l.id] === 'unknown'
  const ign = (l: TileLayer, t: number, name: string, when: string, sub = ''): Shot => ({ id: l.id, source: 'ign', kind: 'ign', t, name, when, sub, credit: '© IGN – Géoplateforme', layer: l, thumb: { src: tileAt(l, at, PLACE_ZOOM) } })
  const periods = IGN_PERIODS.filter(has).map((l) => ign(l, Date.UTC(+l.id.slice(0, 4), 0), 'IGN', l.id.replace('-', '–')))
  const years = IGN_YEARS.filter(has).map((l) => ign(l, Date.UTC(+l.id, 6), 'IGN', l.id))
  const last = Math.max(Date.UTC(2020, 0), ...[...periods, ...years].map((s) => s.t))
  const now = [has(IGN_PCRS) && ign(IGN_PCRS, last + 1, m.pcrs, m.noDate, m.pcrsSub), has(IGN_HR) && ign(IGN_HR, last + 2, m.hr, m.latest, m.hrSub)].filter((s) => !!s)

  const esri = (Array.isArray(archive.releases) ? archive.releases : []).map((r): Shot => {
    const taken = archive.taken[r.num]
    const published = m.published(m.day(r.published))
    return {
      id: r.layer.id,
      source: 'esri',
      kind: 'esri',
      t: taken ?? r.published,
      name: 'Esri',
      when: m.day(taken ?? r.published),
      sub: taken === null ? `${published}. ${m.takenUnknown}` : published,
      credit: 'Esri World Imagery Wayback · Esri, Vantor, Earthstar Geographics, and the GIS User Community',
      layer: r.layer,
      thumb: { src: tileAt(r.layer, at, PLACE_ZOOM) },
    }
  })
  return [...sats, ...old, ...periods, ...years, ...now, ...esri].sort((a, b) => a.t - b.t)
}

/**
 * As many views as asked for: those there are, then images far apart in time that read at the same zoom. The oldest and
 * the newest from planes, Esri's newest and oldest, then its others, and satellite photos only when nothing else is left.
 */
export function fillViews(ids: readonly (string | undefined)[], count: number, shots: readonly Shot[]): (string | undefined)[] {
  const of = (k: Kind) => shots.filter((x) => x.kind === k)
  const [ign, esri, sat] = [of('ign'), of('esri'), of('photo')]
  const best = [ign[0], ign.at(-1), esri.at(-1), esri[0], ...esri, ...ign, sat[0], ...sat.toReversed()].flatMap((x) => (x ? [x.id] : []))
  const used = new Set(ids.slice(0, count))
  return Array.from({ length: count }, (_, i) => {
    const id = ids[i] ?? best.find((b) => !used.has(b))
    used.add(id)
    return id
  })
}

export function useShots(model: ResultsModel): Shot[] {
  const m = useMsgs(enAerial)
  const locale = useLocale()
  const { place } = model.report
  const key = keyOf(place)
  const archive = useArchive()
  const { here, releases, taken, old } = archive.key === key ? archive : EMPTY
  return useMemo(
    () =>
      buildShots({ photos: model.photos, satName: (p) => (p.pass ? model.meta(p.pass.norad).name : undefined), place, archive: { here, releases, taken, old } }, m),
    // `locale`: the products are named in the active language.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [model, key, here, releases, taken, old, m, locale],
  )
}

/** What is still being looked for, by source, and what IGN does not have here. */
export function useArchiveState(place: Pick<Place, 'lat' | 'lon' | 'countryCode'>) {
  const archive = useArchive()
  const { here, releases } = archive.key === keyOf(place) ? archive : EMPTY
  const ign = hasIgn(place)
  return {
    ign,
    asking: ign && IGN_LAYERS.some((l) => !here[l.id]),
    none: ign ? IGN_LAYERS.filter((l) => here[l.id] === 'none') : [],
    esri: Array.isArray(releases) ? ('listed' as const) : releases,
    retry: archive.retry,
  }
}

// ── Filling it ───────────────────────────────────────────────────────────────────────────────

/** Mounted once per place, with the results. */
export function ArchiveLoader({ place }: { place: Pick<Place, 'lat' | 'lon' | 'countryCode'> }) {
  const { lat, lon } = place
  const key = keyOf(place)
  const attempt = useArchive((a) => a.attempt)
  useEffect(() => {
    if (useArchive.getState().key !== key) useArchive.setState({ key, ...EMPTY })
  }, [key])

  const here = useHere(hasIgn(place) ? IGN_LAYERS : NO_LAYERS, place)
  useEffect(() => useArchive.setState({ here }), [here])

  useEffect(() => {
    const ctl = new AbortController()
    const set = (a: Partial<Archive>) => !ctl.signal.aborted && useArchive.setState(a)
    set({ releases: 'loading', taken: {} })
    releasesAt({ lat, lon }, ctl.signal).then(
      (releases) => {
        set({ releases })
        // Each as it comes: some of Esri's answers take 15 s and more, others half a second.
        for (const { num } of releases) {
          const say = (t?: number) => set({ taken: { ...useArchive.getState().taken, [num]: t ?? null } })
          takenOn({ lat, lon }, num, ctl.signal).then(say, () => say())
        }
      },
      (err: unknown) => {
        if (ctl.signal.aborted) return
        console.error(err)
        set({ releases: 'failed' })
      },
    )
    return () => ctl.abort()
  }, [lat, lon, attempt])

  return frugal() ? null : <OldPhotos place={place} />
}

/** The long time-lapse's frames: one satellite photo every three years or so since the 1980s. The player takes over the same ones. */
function OldPhotos({ place }: { place: LatLon }) {
  const run = useTimelapseRun(place, 'long', 0, 0)
  useEffect(() => {
    if (run.phase !== 'ready') return
    const { frames, halfKm } = run.timelapse
    useArchive.setState({ old: frames.map((f) => ({ id: f.scene.id, t: f.scene.t, platform: f.scene.platform, src: f.src, halfKm })) })
  }, [run])
  return null
}
