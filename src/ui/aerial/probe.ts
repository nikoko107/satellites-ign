/**
 * Which layers have a photo of the place, asked of the one tile it is in. The list shows that tile small, so the asking
 * costs nothing twice. A 404 or an empty tile is "none"; a service that does not answer is "unknown", never "none".
 */
import { useEffect, useState } from 'react'
import { isBlank, tileAt, type TileLayer } from '@/imagery/aerial'
import type { LatLon } from '@/types'

export type Here = 'photo' | 'none' | 'unknown'

/** A tile about 200 m wide in France */
export const PLACE_ZOOM = 17
const AT_ONCE = 6
const AGAIN_MS = 800

const SAMPLE = 16
let sampler: CanvasRenderingContext2D | null | undefined
export function holdsPhoto(img: CanvasImageSource): boolean {
  sampler ??= Object.assign(document.createElement('canvas'), { width: SAMPLE, height: SAMPLE }).getContext('2d', { willReadFrequently: true })
  if (!sampler) return true
  sampler.clearRect(0, 0, SAMPLE, SAMPLE)
  sampler.drawImage(img, 0, 0, SAMPLE, SAMPLE)
  return !isBlank(sampler.getImageData(0, 0, SAMPLE, SAMPLE).data)
}

async function ask(url: string, signal: AbortSignal, last = false): Promise<Here> {
  try {
    const res = await fetch(url, { signal, cache: last ? 'reload' : 'default' })
    if (res.status === 404) return 'none'
    if (res.ok) return holdsPhoto(await createImageBitmap(await res.blob())) ? 'photo' : 'none'
  } catch {
    // asked once more below
  }
  if (last || signal.aborted) return 'unknown'
  await new Promise((done) => setTimeout(done, AGAIN_MS))
  return ask(url, signal, true)
}

/** Each layer's answer as it comes, by id; `layers` in the order to ask, and the same array between renders. */
export function useHere(layers: readonly TileLayer[], { lat, lon }: LatLon): Readonly<Record<string, Here>> {
  const [here, setHere] = useState<Record<string, Here>>({})
  useEffect(() => {
    const ctl = new AbortController()
    const queue = [...layers]
    const next = async () => {
      for (let l = queue.shift(); l && !ctl.signal.aborted; l = queue.shift()) {
        const { id } = l
        const answer = await ask(tileAt(l, { lat, lon }, PLACE_ZOOM), ctl.signal)
        if (!ctl.signal.aborted) setHere((all) => ({ ...all, [id]: answer }))
      }
    }
    for (let i = 0; i < AT_ONCE; i++) void next()
    return () => ctl.abort()
  }, [layers, lat, lon])
  return here
}
