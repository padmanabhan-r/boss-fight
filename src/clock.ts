import type { Boss } from './rules'
// One boss, described in full. Films are named after the files in public/bosses/clock.
export const clock: Boss = {
  words: 'my alarm clock',
  name: 'OLD SIX A.M.',
  title: 'It rings. You lose.',
  hp: 1400,
  comesBack: 0.3,
  opening: ['ring', 'throw', 'slam', 'sweep'],
  phases: [
    ['ring', 'throw', 'slam', 'sweep'],
    ['ring2', 'throw2', 'slam2', 'sweep2'],
    ['sweep3', 'ring3', 'throw3', 'slam2'],
  ],
  rest: [0.75, 0.45, 0.25],
  moves: {
    ring: {
      film: 'ring',
      length: 2.5,
      cues: [
        { at: 0.2, do: 'say', line: 'wakey' },
        { at: 0.55, do: 'ring', speed: 7.5, gap: 0.75 },
        { at: 1.55, do: 'ring', speed: 7.5, gap: 0.75 },
      ],
    },
    ring2: {
      film: 'ring',
      length: 2.6,
      cues: [
        { at: 0.2, do: 'say', line: 'wakey' },
        { at: 0.55, do: 'ring', speed: 8.5, gap: 0.6 },
        { at: 1.2, do: 'ring', speed: 8.5, gap: 0.6 },
        { at: 1.85, do: 'ring', speed: 8.5, gap: 0.6 },
      ],
    },
    ring3: {
      film: 'ring',
      length: 2.6,
      cues: [
        { at: 0.5, do: 'ring', speed: 9, gap: 0.5 },
        { at: 0.9, do: 'fall', n: 4, every: 0.18 },
        { at: 1.15, do: 'ring', speed: 9, gap: 0.5 },
        { at: 1.8, do: 'ring', speed: 9, gap: 0.5 },
      ],
    },
    throw: {
      film: 'throw',
      length: 2.3,
      cues: [
        { at: 0.2, do: 'say', line: 'time' },
        { at: 0.95, do: 'fan', n: 5, spread: 1.15, speed: 11 },
      ],
    },
    throw2: {
      film: 'throw',
      length: 2.3,
      cues: [
        { at: 0.95, do: 'fan', n: 5, spread: 1.15, speed: 12 },
        { at: 1.5, do: 'fan', n: 6, spread: 1.4, speed: 12 },
      ],
    },
    throw3: {
      film: 'throw',
      length: 2.3,
      cues: [
        { at: 0.85, do: 'fan', n: 5, spread: 1.1, speed: 13 },
        { at: 1.25, do: 'fan', n: 6, spread: 1.4, speed: 13 },
        { at: 1.65, do: 'fan', n: 7, spread: 1.7, speed: 13 },
      ],
    },
    slam: {
      film: 'slam',
      length: 2.5,
      open: [1.15, 2.4],
      cues: [
        { at: 1.12, do: 'ring', speed: 11, gap: 0 },
        { at: 1.2, do: 'fall', n: 5, every: 0.22 },
      ],
    },
    slam2: {
      film: 'slam',
      length: 2.6,
      open: [1.15, 2.4],
      cues: [
        { at: 1.12, do: 'ring', speed: 12, gap: 0 },
        { at: 1.2, do: 'fall', n: 9, every: 0.16 },
      ],
    },
    sweep: {
      film: 'sweep',
      length: 2.9,
      cues: [
        { at: 0.15, do: 'hand', warn: 1.1, time: 1.35 },
        { at: 0.5, do: 'say', line: 'late' },
      ],
    },
    sweep2: {
      film: 'sweep',
      length: 3,
      cues: [
        { at: 0.15, do: 'hand', warn: 1, time: 1.15 },
        { at: 0.4, do: 'say', line: 'late' },
        { at: 1.3, do: 'hand', warn: 0.8, time: 1.1 },
      ],
    },
    sweep3: {
      film: 'sweep',
      length: 3,
      cues: [
        { at: 0.1, do: 'hand', warn: 0.95, time: 1 },
        { at: 1, do: 'hand', warn: 0.75, time: 1 },
        { at: 1.4, do: 'fan', n: 5, spread: 1.3, speed: 11 },
      ],
    },
  },
}
