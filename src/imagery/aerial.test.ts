import { describe, expect, it } from 'vitest'
import { clampView, hasIgn, IGN_HR, IGN_PCRS, IGN_PERIODS, IGN_YEARS, isBlank, maxViewZoom, mercator, PHOTO_ZOOM, pictureBox, pictureLayer, tileAt, tilesFor, viewFor, waybackLayer, zoomAt } from './aerial'

const PARIS = { lat: 48.8584, lon: 2.2945 }

describe('IGN tile URLs', () => {
  it('ask the WMTS for the layer, style, format and matrix set its capabilities name', () => {
    const hr = new URL(IGN_HR.url(17, 66371, 45091)).searchParams
    expect(Object.fromEntries(hr)).toMatchObject({ LAYER: 'HR.ORTHOIMAGERY.ORTHOPHOTOS', STYLE: 'normal', FORMAT: 'image/jpeg', TILEMATRIXSET: 'PM_6_19', TILEMATRIX: '17', TILEROW: '45091', TILECOL: '66371' })
    const old = new URL(IGN_PERIODS[0].url(5, 1, 2)).searchParams
    expect(Object.fromEntries(old)).toMatchObject({ LAYER: 'ORTHOIMAGERY.ORTHOPHOTOS.1950-1965', STYLE: 'BDORTHOHISTORIQUE', FORMAT: 'image/png', TILEMATRIXSET: 'PM_0_18' })
  })
  it('name the BD ORTHO of a period or a year, each on its own matrix set', () => {
    const q = (l: (typeof IGN_YEARS)[number]) => new URL(l.url(17, 1, 2)).searchParams
    expect(IGN_PERIODS.map((l) => l.id)).toEqual(['1950-1965', '1965-1980', '1980-1995', '2000-2005', '2006-2010', '2011-2015', '2016-2020', '2021-2023'])
    expect(Object.fromEntries(q(IGN_PERIODS[3]))).toMatchObject({ LAYER: 'ORTHOIMAGERY.ORTHOPHOTOS2000-2005', STYLE: 'normal', FORMAT: 'image/jpeg', TILEMATRIXSET: 'PM_6_18' })
    const sets = Object.fromEntries(IGN_YEARS.map((l) => [l.id, [q(l).get('TILEMATRIXSET'), l.minZoom, l.maxZoom]]))
    expect(Object.keys(sets)).toHaveLength(25)
    expect(sets).toMatchObject({ 2000: ['PM_6_18', 6, 18], 2012: ['PM_6_18', 6, 18], 2013: ['PM_0_18', 0, 18], 2018: ['PM_0_18', 0, 18], 2019: ['PM_6_18', 6, 18], 2020: ['PM_6_19', 6, 19], 2024: ['PM_6_19', 6, 19] })
  })
  it('ask the WMS for the PCRS over exactly the ground of the tile', () => {
    const q = new URL(IGN_PCRS.url(1, 1, 0)).searchParams
    expect(q.get('LAYERS')).toBe('PCRS.LAMB93')
    expect(q.get('CRS')).toBe('EPSG:3857')
    expect(q.get('BBOX')!.split(',').map(Number)).toEqual([0, 0, 20037508.343, 20037508.343])
  })
  it('fill a Wayback template row before column', () => {
    expect(waybackLayer(10, 'https://e/tile/10/{level}/{row}/{col}').url(3, 4, 5)).toBe('https://e/tile/10/3/5/4')
  })
})

describe('hasIgn', () => {
  it('goes by the country, and by the ground only without one', () => {
    expect(hasIgn({ ...PARIS, countryCode: 'fr' })).toBe(true)
    expect(hasIgn({ lat: -21.1, lon: 55.5, countryCode: 're' })).toBe(true)
    // Brussels is inside mainland France's box
    expect(hasIgn({ lat: 50.85, lon: 4.35, countryCode: 'be' })).toBe(false)
    expect(hasIgn(PARIS)).toBe(true)
    expect(hasIgn({ lat: 25.1, lon: 55.1 })).toBe(false)
  })
})

describe('the map', () => {
  const view = { ...mercator(PARIS), z: 17 }
  it('covers the map with no gap, and knows the tile under its centre', () => {
    for (const layer of [IGN_HR, IGN_PCRS]) {
      const tiles = tilesFor(layer, { ...view, z: 17.4 }, 900, 600)
      expect(Math.min(...tiles.map((t) => t.left))).toBeLessThanOrEqual(0)
      expect(Math.min(...tiles.map((t) => t.top))).toBeLessThanOrEqual(0)
      expect(Math.max(...tiles.map((t) => t.left + t.side))).toBeGreaterThanOrEqual(900)
      expect(Math.max(...tiles.map((t) => t.top + t.side))).toBeGreaterThanOrEqual(600)
      const [c, ...more] = tiles.filter((t) => t.centre)
      expect(more).toEqual([])
      expect(c.left <= 450 && c.left + c.side >= 450 && c.top <= 300 && c.top + c.side >= 300).toBe(true)
    }
  })
  it('enlarges the last tiles past the layer’s own zoom', () => {
    const [t] = tilesFor(IGN_PERIODS[0], { ...view, z: 19 }, 10, 10)
    expect(t.url).toContain('TILEMATRIX=18')
    expect(t.side).toBe(512)
  })
  it('keeps the ground under the pointer while it zooms, and stops at the layer’s end', () => {
    const at = (v: typeof view) => v.x + 200 / (256 * 2 ** v.z)
    expect(at(zoomAt(view, 1.3, 200, 0, IGN_HR))).toBeCloseTo(at(view), 12)
    expect(zoomAt(view, 9, 200, 0, IGN_HR).z).toBe(20)
    expect(maxViewZoom(IGN_PCRS)).toBe(22)
    expect(clampView({ x: 1.25, y: 2, z: 30 }, IGN_PERIODS[0])).toEqual({ x: 0.25, y: 1, z: 19 })
  })
})

it('tells a tile with no photo from a dark or a bright one', () => {
  expect(isBlank([0, 0, 0, 0, 9, 9, 9, 0])).toBe(true)
  expect(isBlank([255, 255, 255, 255, 254, 255, 255, 255])).toBe(true)
  expect(isBlank([0, 0, 0, 255, 1, 0, 2, 255])).toBe(true)
  expect(isBlank([255, 255, 255, 255, 200, 210, 190, 255])).toBe(false)
})

describe('a satellite photo on the same map', () => {
  const home = mercator(PARIS)
  const s2 = pictureLayer('s2', 1000, { at: PARIS, halfKm: 5, north: 0 })

  it('covers its own ground: 10 km is as wide as 10 km of tiles', () => {
    const { side, x, y } = pictureBox(s2.picture!, { ...home, z: 13 }, 800, 600)
    // 156543 m/px at zoom 0, shrunk by the latitude
    expect(side).toBeCloseTo(10_000 / ((156_543.034 * Math.cos((PARIS.lat * Math.PI) / 180)) / 2 ** 13), 1)
    expect([x, y]).toEqual([400, 300])
  })

  it('is shown whole when a street was on screen, and leaves a view it can be read in alone', () => {
    const v = viewFor(s2, { ...home, z: 17 }, PARIS, 700, true)
    expect(pictureBox(s2.picture!, v, 700, 700).side).toBeCloseTo(700)
    const near = { x: home.x + 1e-6, y: home.y, z: 13.5 }
    expect(viewFor(s2, near, PARIS, 700, true)).toEqual(near)
    expect(viewFor(s2, { ...home, z: 17 }, PARIS, 700, false).z).toBeCloseTo(s2.maxZoom)
  })

  it('gives way to a street again for an aerial photo opened alone, not for one beside it', () => {
    expect(viewFor(IGN_HR, { ...home, z: 12.8 }, PARIS, 700, true).z).toBe(PHOTO_ZOOM)
    expect(viewFor(IGN_HR, { ...home, z: 12.8 }, PARIS, 700, false).z).toBe(12.8)
  })
})

describe('the list’s small photos', () => {
  it('names the tile the place is in, within the layer’s own zooms', () => {
    expect(tileAt(IGN_HR, PARIS, 17)).toContain('TILEMATRIX=17&TILEROW=45091&TILECOL=66371')
    expect(tileAt(IGN_PERIODS[0], PARIS, 30)).toContain('TILEMATRIX=18&')
  })
})
