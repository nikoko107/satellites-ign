/**
 * Esri's World Imagery Wayback: the releases whose photo of this place differs from the release before, through Esri's
 * own package (@esri/wayback-core), which compares the tile itself across the archive.
 *
 * A release's date is the day Esri PUBLISHED it, not the day the photo was taken: that one is asked per release
 * (`takenOn`) and shown beside it, because the two can be years apart.
 */
import { getMetadata, getWaybackItemsWithLocalChanges } from '@esri/wayback-core'
import { waybackLayer, type TileLayer } from '@/imagery/aerial'
import type { LatLon } from '@/types'

/** The zoom releases are compared at: a tile about 200 m wide in France, close enough to be about the place itself. */
const COMPARE_ZOOM = 17

export interface Release {
  num: number
  /** The day it was published, ms at UTC midnight */
  published: number
  layer: TileLayer
}

const point = (p: LatLon) => ({ latitude: p.lat, longitude: p.lon })

/** Newest first. */
export async function releasesAt(place: LatLon, signal: AbortSignal): Promise<Release[]> {
  const items = await getWaybackItemsWithLocalChanges(point(place), COMPARE_ZOOM, { signal })
  return items
    .map((i) => ({ num: i.releaseNum, published: Date.parse(i.releaseDateLabel), layer: waybackLayer(i.releaseNum, i.itemURL) }))
    .sort((a, b) => b.published - a.published)
}

/** When the photo under the place was taken in this release, ms; undefined when Esri does not say. */
export async function takenOn(place: LatLon, release: number, signal: AbortSignal): Promise<number | undefined> {
  return (await getMetadata(point(place), COMPARE_ZOOM, release, { signal }))?.date || undefined
}
