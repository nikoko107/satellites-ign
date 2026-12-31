/**
 * Whether the images' viewer is open, and on which image (src/ui/aerial/). A store of its own, outside their chunk, as
 * the time-lapse's is (./timelapse.ts): the results and the photo viewer open it, and must not load the map before
 * someone asks.
 */
import { create } from 'zustand'

interface AerialUi {
  /** The image it opens on (src/ui/aerial/shots.ts ids); `compare`: with a second view beside it, waiting for a pick */
  open: { id: string; compare: boolean } | null
  show: (id: string, compare?: boolean) => void
  close: () => void
}
export const useAerialUi = create<AerialUi>((set) => ({
  open: null,
  show: (id, compare = false) => set({ open: { id, compare } }),
  close: () => set({ open: null }),
}))
