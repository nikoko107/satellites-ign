/**
 * Whether the aerial photos are open (src/ui/aerial/). A store of its own, outside their chunk, as the time-lapse's is
 * (./timelapse.ts): the results open it, and must not load the map before someone asks.
 */
import { create } from 'zustand'

export const useAerialUi = create<{ open: boolean; show: () => void; close: () => void }>((set) => ({
  open: false,
  show: () => set({ open: true }),
  close: () => set({ open: false }),
}))
