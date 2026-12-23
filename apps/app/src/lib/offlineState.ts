import { create } from 'zustand'

// True while what is on screen came from the phone because the server gave no answer.
export const useShowingKept = create<{ kept: boolean; set: (kept: boolean) => void }>((set) => ({
  kept: false,
  set: (kept) => set((s) => (s.kept === kept ? s : { kept })),
}))
