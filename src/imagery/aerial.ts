/**
 * Aerial photos on a zoomable map: which layers there are, and the arithmetic of their tiles (src/ui/aerial/).
 *
 * Why a module of its own: the archives in ./stac.ts and ./gibs.ts answer "which image did this pass take", one crop at
 * a time, and end at 10 m a pixel. These are ground mosaics from planes (and, for Esri, satellites), down to 5 cm, that
 * belong to no pass: they are never captures in a report, and nothing here touches its counts.
 *
 * IGN's names, matrix sets and zooms are the ones its capabilities documents give (read 2026-12-31:
 * data.geopf.fr/annexes/ressources/wmts/ortho.xml and orthohisto.xml, …/wms-r/ortho.xml), and for 2000 to 2024 the
 * layer list of its own map (github.com/IGNF/cartes.gouv.fr-entree-carto, public/data/entreeCarto.json):
 *  - The PCRS's pre-cut tiles exist only on a Lambert-93 grid, so it is asked of the WMS instead, which projects it to
 *    web mercator like the others (EPSG:3857 is in the service's list, inherited by every layer). A WMS picture is
 *    rendered on demand, so its tiles are twice as wide, for a quarter of the requests.
 *  - A historical photo's exact year varies inside its period and the tiles do not say it: the period is all we show.
 * Esri's releases are listed by its own package (src/ui/aerial/wayback.ts).
 */
import type { LatLon, Place } from '@/types'

export const IGN_WMTS = 'https://data.geopf.fr/wmts'
export const IGN_WMS = 'https://data.geopf.fr/wms-r/wms'

export interface TileLayer {
  id: string
  /** The tiles' own zooms: past `maxZoom` the last ones are enlarged */
  minZoom: number
  maxZoom: number
  /** A tile's side on screen, CSS px */
  side: 256 | 512
  url: (z: number, x: number, y: number) => string
  /** A satellite photo is one picture around the place, not tiles: `url` is never called then */
  picture?: Picture
}

/** A square picture centred on `at`, `halfKm` from its centre to its sides. */
export interface Picture {
  at: LatLon
  halfKm: number
  /** Which way north points in it, degrees clockwise from its up (a crop on the place's UTM grid is turned a little) */
  north: number
  /** Where to load it from (images.ts loadPhoto), or it is here already */
  load?: string
  src?: string
  /** The same square with more pixels, for a close look */
  sharper?: string
}

const EQUATOR_M = 40_075_016.685578488
const DEG = Math.PI / 180
/** What the map's whole width is on the ground at a place's latitude, m */
const groundM = ({ lat }: LatLon) => EQUATOR_M * Math.cos(Math.max(-85.05, Math.min(85.05, lat)) * DEG)

function wmts(layer: string, style: string, format: string, matrixSet: string): TileLayer['url'] {
  return (z, x, y) =>
    `${IGN_WMTS}?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${layer}&STYLE=${style}&FORMAT=${encodeURIComponent(format)}` +
    `&TILEMATRIXSET=${matrixSet}&TILEMATRIX=${z}&TILEROW=${y}&TILECOL=${x}`
}

/** WMS 1.3.0 GetMap over the ground of a web-mercator tile (EPSG:3857: x then y, so no axis swap). */
function wms(layer: string, side: number): TileLayer['url'] {
  return (z, x, y) => {
    const m = EQUATOR_M / 2 ** z
    const half = EQUATOR_M / 2
    const box = [x * m - half, half - (y + 1) * m, (x + 1) * m - half, half - y * m].map((v) => v.toFixed(3)).join(',')
    return (
      `${IGN_WMS}?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=${layer}&STYLES=&FORMAT=${encodeURIComponent('image/jpeg')}` +
      `&CRS=EPSG:3857&BBOX=${box}&WIDTH=${side}&HEIGHT=${side}`
    )
  }
}

const historic = (id: string, minZoom: number, matrixSet: string): TileLayer => ({
  id,
  minZoom,
  maxZoom: 18,
  side: 256,
  url: wmts(`ORTHOIMAGERY.ORTHOPHOTOS.${id}`, 'BDORTHOHISTORIQUE', 'image/png', matrixSet),
})

/** BD ORTHO, 20 cm a pixel */
export const IGN_HR: TileLayer = { id: 'hr', minZoom: 6, maxZoom: 19, side: 256, url: wmts('HR.ORTHOIMAGERY.ORTHOPHOTOS', 'normal', 'image/jpeg', 'PM_6_19') }
/** The street-level reference plan's photos, 5 cm a pixel, where a local authority has published them */
export const IGN_PCRS: TileLayer = { id: 'pcrs', minZoom: 6, maxZoom: 20, side: 512, url: wms('PCRS.LAMB93', 512) }

/** A BD ORTHO of the past, a period's or a year's. The matrix set names its own zooms ("PM_6_18"). */
const dated = (id: string, matrixSet: 'PM_0_18' | 'PM_6_18' | 'PM_6_19'): TileLayer => {
  const [minZoom, maxZoom] = matrixSet.split('_').slice(1).map(Number)
  return { id, minZoom, maxZoom, side: 256, url: wmts(`ORTHOIMAGERY.ORTHOPHOTOS${id}`, 'normal', 'image/jpeg', matrixSet) }
}

/** IGN's mosaics by period, oldest first */
export const IGN_PERIODS: readonly TileLayer[] = [
  historic('1950-1965', 0, 'PM_0_18'),
  historic('1965-1980', 3, 'PM_3_18'),
  historic('1980-1995', 3, 'PM_3_18'),
  dated('2000-2005', 'PM_6_18'),
  dated('2006-2010', 'PM_6_18'),
  dated('2011-2015', 'PM_6_18'),
  dated('2016-2020', 'PM_6_19'),
  dated('2021-2023', 'PM_6_19'),
]

const yearSet = (y: number) => (y >= 2020 ? 'PM_6_19' : y >= 2013 && y <= 2018 ? 'PM_0_18' : 'PM_6_18')
/** …and year by year, 2000 to 2024. IGN flies part of the départements each year, so none covers all of France. */
export const IGN_YEARS: readonly TileLayer[] = Array.from({ length: 25 }, (_, i) => dated(String(2000 + i), yearSet(2000 + i)))

/** A Wayback release, from the URL template its configuration gives. Zoom 19 is the last with photos nearly everywhere. */
export const waybackLayer = (releaseNum: number, template: string): TileLayer => ({
  id: `wb${releaseNum}`,
  minZoom: 1,
  maxZoom: 19,
  side: 256,
  url: (z, x, y) => template.replace('{level}', String(z)).replace('{row}', String(y)).replace('{col}', String(x)),
})

/** A satellite photo as a layer of the same map, `px` pixels wide. It may be enlarged some six times. */
export const pictureLayer = (id: string, px: number, picture: Picture): TileLayer => ({
  id,
  minZoom: 0,
  maxZoom: Math.log2((px / 256) * (groundM(picture.at) / (picture.halfKm * 2000))) + 1.6,
  side: 256,
  url: () => '',
  picture,
})

// ── Where IGN has photos ─────────────────────────────────────────────────────────────────────

/** France and its overseas parts, by the country code the place list gives them */
const FRENCH = new Set(['fr', 'gp', 'mq', 'gf', 're', 'yt', 'pm', 'bl', 'mf'])
/** The same, as boxes [west, south, east, north], for a place that came with no country (a link, a pin) */
const BOXES: readonly (readonly [number, number, number, number])[] = [
  [-5.2, 42.3, 8.3, 51.1],
  [8.5, 41.3, 9.6, 43.1],
  [-61.9, 15.8, -61, 16.6],
  [-61.3, 14.3, -60.8, 14.9],
  [-54.7, 2.1, -51.6, 5.8],
  [55.2, -21.4, 55.9, -20.8],
  [44.9, -13.1, 45.4, -12.6],
  [-56.5, 46.7, -56.1, 47.2],
  [-63.2, 17.8, -62.7, 18.2],
]

/** Whether to offer IGN's layers here. Without a country, a box says yes over a border too: the map then says it has no photo. */
export function hasIgn(place: Pick<Place, 'lat' | 'lon' | 'countryCode'>): boolean {
  if (place.countryCode) return FRENCH.has(place.countryCode.toLowerCase())
  return BOXES.some(([w, s, e, n]) => place.lon >= w && place.lon <= e && place.lat >= s && place.lat <= n)
}

// ── The map's arithmetic ─────────────────────────────────────────────────────────────────────

/** The map's centre in web mercator, 0–1 from the north-west corner, and its zoom (256 px tiles, fractional) */
export interface MapView {
  x: number
  y: number
  z: number
}
export interface MapTile {
  url: string
  /** CSS px from the map's top left corner */
  left: number
  top: number
  side: number
  /** The tile under the map's centre */
  centre: boolean
}

export const MIN_VIEW_ZOOM = 5
/** One step past the layer's own pixels. */
export const maxViewZoom = (l: TileLayer) => l.maxZoom + Math.log2(l.side / 256) + 1

export const mercator = ({ lat, lon }: LatLon) => ({
  x: (lon + 180) / 360,
  y: (1 - Math.asinh(Math.tan(Math.max(-85.05, Math.min(85.05, lat)) * DEG)) / Math.PI) / 2,
})

export function clampView(v: MapView, layer: TileLayer): MapView {
  return { x: ((v.x % 1) + 1) % 1, y: Math.max(0, Math.min(1, v.y)), z: Math.max(MIN_VIEW_ZOOM, Math.min(maxViewZoom(layer), v.z)) }
}

/** Zoom by `dz` keeping the ground under the point (`px`, `py` from the map's centre) where it is. */
export function zoomAt(v: MapView, dz: number, px: number, py: number, layer: TileLayer): MapView {
  const z = clampView({ ...v, z: v.z + dz }, layer).z
  const d = 1 / (256 * 2 ** v.z) - 1 / (256 * 2 ** z)
  return clampView({ x: v.x + px * d, y: v.y + py * d, z }, layer)
}

/** Where a picture lies on a `w` × `h` map: its side and its centre, CSS px from the map's top left corner. */
export function pictureBox({ at, halfKm }: Picture, v: MapView, w: number, h: number) {
  const k = 256 * 2 ** v.z
  const c = mercator(at)
  return { side: (halfKm * 2000 * k) / groundM(at), x: (c.x - v.x) * k + w / 2, y: (c.y - v.y) * k + h / 2 }
}

/** The zoom an aerial photo opens at: some 800 m of ground on a laptop */
export const PHOTO_ZOOM = 17
/** Farther out than this, an aerial photo opened alone comes closer */
const FAR_ZOOM = 14

/**
 * The view for a photo that has just been picked, on a map whose short side is `px`: where the reader was, if the photo can be read
 * there. A street's zoom is a blur on a satellite photo, and a region's hides what a plane saw. Compared with others
 * (`alone` false) an aerial photo keeps their view, however far out.
 */
export function viewFor(layer: TileLayer, v: MapView, place: LatLon, px: number, alone: boolean): MapView {
  const home = mercator(place)
  if (!layer.picture) return alone && v.z < FAR_ZOOM ? { ...home, z: PHOTO_ZOOM } : v
  const whole = Math.log2((px / 256) * (groundM(layer.picture.at) / (layer.picture.halfKm * 2000)))
  if (v.z > layer.maxZoom) return clampView({ ...home, z: alone ? whole : layer.maxZoom }, layer)
  return v.z < whole - 0.5 ? clampView({ ...home, z: whole }, layer) : v
}

/** The tiles that cover a `w` × `h` map. `coarser` asks for that many zooms less: the blurred ground under them. */
export function tilesFor(layer: TileLayer, v: MapView, w: number, h: number, coarser = 0): MapTile[] {
  const z = Math.max(layer.minZoom, Math.min(layer.maxZoom, Math.round(v.z - Math.log2(layer.side / 256))) - coarser)
  const n = 2 ** z
  const side = (256 * 2 ** v.z) / n
  const [cx, cy] = [v.x * n, v.y * n]
  const tiles: MapTile[] = []
  for (let ty = Math.max(0, Math.floor(cy - h / 2 / side)); ty <= Math.min(n - 1, Math.floor(cy + h / 2 / side)); ty++) {
    for (let tx = Math.floor(cx - w / 2 / side); tx <= Math.floor(cx + w / 2 / side); tx++) {
      tiles.push({
        url: layer.url(z, ((tx % n) + n) % n, ty),
        left: (tx - cx) * side + w / 2,
        top: (ty - cy) * side + h / 2,
        side,
        centre: tx === Math.floor(cx) && ty === Math.min(n - 1, Math.floor(cy)),
      })
    }
  }
  return tiles
}

/** The tile of `layer` the place is in: what says whether the layer has a photo there, and shows it small in the list. */
export function tileAt(layer: TileLayer, place: LatLon, zoom: number): string {
  const z = Math.max(layer.minZoom, Math.min(layer.maxZoom, zoom))
  const { x, y } = mercator(place)
  return layer.url(z, Math.min(2 ** z - 1, Math.floor(x * 2 ** z)), Math.min(2 ** z - 1, Math.floor(y * 2 ** z)))
}

// ── Several photos side by side ──────────────────────────────────────────────────────────────

export const MAX_PANES = 4

/** Whether a tile's RGBA samples hold no photo: all transparent, all white or all black, which is how the services fill
 * ground they have none of. */
export function isBlank(rgba: ArrayLike<number>): boolean {
  let [clear, white, black] = [true, true, true]
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] > 8) clear = false
    if (Math.min(rgba[i], rgba[i + 1], rgba[i + 2]) < 252) white = false
    if (Math.max(rgba[i], rgba[i + 1], rgba[i + 2]) > 3) black = false
  }
  return clear || white || black
}
