import { Easing } from 'react-native-reanimated'

// Every number of how the character moves. Distances and squashes are shares of the picture's height,
// so he moves the same on Home's card and full size; times are ms.
export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1)
export const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1)

export const CHARACTER = {
  breath: { ms: 1500, tall: 0.018, thin: 0.01 },
  /** Eyes shut for `shutMs`, then open for somewhere between the two. */
  blink: { shutMs: 120, minMs: 2200, maxMs: 5200 },
  cheer: { crouch: 0.1, crouchMs: 90, up: 0.13, upMs: 210, downMs: 190, stretch: 0.06, squash: 0.12, squashMs: 70, spring: { stiffness: 280, damping: 11, mass: 1 }, holdMs: 1300, poseMs: 60 },
  sparks: { count: 16, ms: 900, reach: 0.62 },
  /** The scene in which one form becomes the next, on one clock. */
  evolve: {
    fadeMs: 260,
    whiteAt: 700, whiteMs: 700,
    /** The two outlines trade places, each turn shorter than the last. Never faster than three a second. */
    swapAt: 1600, swaps: [520, 460, 400, 360, 340],
    flashInMs: 160, flashOutMs: 700,
    popFrom: 0.9, spring: { stiffness: 170, damping: 12, mass: 1 },
    raysMs: 16000, reducedMs: 250,
  },
} as const

const E = CHARACTER.evolve
/** From the scene opening to the new form showing. */
export const EVOLVED_MS = E.swapAt + E.swaps.reduce((a, b) => a + b, 0) + E.flashInMs
