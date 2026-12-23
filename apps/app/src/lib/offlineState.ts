import { create } from 'zustand'

// True while what is on screen came from the phone because the server gave no answer.
export const useShowingKept = create<{ kept: boolean; set: (kept: boolean) => void }>((set) => ({
  kept: false,
  set: (kept) => set((s) => (s.kept === kept ? s : { kept })),
}))

// The first time the app is being saved on this phone, and how that ended. Null once it was saved before.
export type Saving = 'saving' | 'saved' | 'failed'
export const useSavingApp = create<{ saving: Saving | null; set: (saving: Saving | null) => void }>((set) => ({
  saving: null,
  set: (saving) => set({ saving }),
}))
