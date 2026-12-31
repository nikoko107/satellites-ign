import { describe, expect, it } from 'vitest'
import enAerial from '@/i18n/en/aerial'
import { waybackLayer } from '@/imagery/aerial'
import { buildShots, fillViews, platformTitle } from './shots'

const place = { lat: 46.3237, lon: -0.4588 }
const day = (s: string) => Date.parse(`${s}T00:00:00Z`)
const release = (num: number, published: string) => ({ num, published: day(published), layer: waybackLayer(num, 'https://e/{level}/{row}/{col}') })
const archive = {
  here: { hr: 'photo', pcrs: 'none', '1950-1965': 'photo', '2000-2005': 'unknown', '2023': 'photo', '2024': 'none' } as const,
  releases: [release(2, '2026-03-26'), release(1, '2014-02-20')],
  taken: { 2: day('2025-05-03'), 1: null },
  old: [{ id: 'LT05_X', t: day('1986-07-01'), platform: 'Landsat 5', src: 'blob:a', halfKm: 7.5 }],
}
const shots = buildShots({ photos: [], satName: () => undefined, place, archive }, enAerial)

describe('every image of a place', () => {
  it('is in one list, oldest first, without the layers that have no photo here', () => {
    expect(shots.map((s) => s.id)).toEqual(['1950-1965', 'old:LT05_X', '2000-2005', 'wb1', '2023', 'hr', 'wb2'])
  })
  it('puts an Esri release at the day its photo was taken, and says when Esri does not know it', () => {
    const [old, now] = shots.filter((s) => s.source === 'esri')
    expect([now.when, now.sub]).toEqual([enAerial.day(day('2025-05-03')), `Published ${enAerial.day(day('2026-03-26'))}`])
    expect(old.sub).toContain(enAerial.takenUnknown)
  })
})

it('names a satellite from its archive’s spelling', () => {
  expect(['sentinel-2c', 'SENTINEL-1D', 'landsat-9', 'noaa-20', 'Landsat 5', 'terra'].map(platformTitle)).toEqual(['Sentinel-2C', 'Sentinel-1D', 'Landsat 9', 'NOAA-20', 'Landsat 5', 'Terra'])
})

describe('several views', () => {
  it('fill with images far apart in time, the reader’s kept', () => {
    expect(fillViews(['2023'], 4, shots)).toEqual(['2023', '1950-1965', 'hr', 'wb2'])
    expect(fillViews(['1950-1965'], 2, shots)).toEqual(['1950-1965', 'hr'])
  })
  it('turn to satellites when there is nothing else, and stay empty when there is nothing', () => {
    const sat = shots.filter((s) => s.kind === 'photo')
    expect(fillViews(['x'], 4, sat)).toEqual(['x', 'old:LT05_X', undefined, undefined])
  })
})
