// Every instruction for making one boss, worked out from its character sheet.
import type { Sheet } from './sheet.ts'
export type Screen = 'green' | 'pink'
export const PAINT: Record<Screen, string> = {
  green: 'pure green (#00B140)',
  pink: 'pure magenta pink (#FF00FF)',
}
export const NOISES = { roar: 2.2, slam: 1.8, throw: 0.8, swing: 1.4, land: 1, hit: 0.5, burst: 3 } as const
export const PROPS = [
  ['throws', '1:1', 256],
  ['falls', '1:1', 384],
  ['swings', '9:16', 1280],
] as const
export function recipe(s: Sheet, avoid: string) {
  const screen: Screen = s.green ? 'pink' : 'green',
    flat = `Background: one perfectly flat, even, solid ${PAINT[screen]} colour everywhere, no floor, no shadow on the background, no gradient, none of that colour on the subject. No text.`
  const puppet =
    'Handmade stop-motion animation puppet, like a high-end feature film miniature: real materials, real scratches and fingerprints, practical studio lighting, crisp focus.'
  const K = `Handmade stop-motion puppet of ${s.short}, powerful expressive animation with weight and snap. Locked-off camera, one shot. The background stays perfectly flat, even, pure ${screen === 'green' ? 'green' : 'magenta pink'} the whole time: no floor, no shadow, no light on it. It stays facing us, the same size, in the middle of the picture, and its whole body stays inside the picture. Its eyes, face, colours and every part of it stay exactly as they are in the first picture. Nothing leaves its body and no loose object flies through the air.`
  const MOVE: Record<string, string> = {
    idle: 'It stands ready to fight, breathing heavily, rocking its weight from foot to foot, twitching with anger, glaring at us.',
    slam: `In the first second it rears back and lifts ${s.slamWith} high. Then it smashes ${s.slamWith} down hard to the ground in front of its feet, its whole body crunching low with the impact, then it heaves itself back up to its ready stance.`,
    ring: `It opens its mouth into a huge roar straight at us, its whole body shaking violently. ${s.roarHow} Then it settles back into its ready stance.`,
    throw: `It winds back ${s.throwWith} in the first second, then whips it forward straight at us in one explosive throwing motion, its whole body twisting with it, then returns to its ready stance.`,
  }
  const room =
      'Behind it, soft and out of focus and gigantic: hills of blue-grey blanket, a tall window with deep blue moonlight, a huge amber bedside lamp glowing on the right, a towering stack of old books on the left.',
    set =
      'Wide cinematic film still, handmade stop-motion miniature film set, crisp and rich. We are at thumb height on a dark walnut bedside table at night.'
  const at = 'on a bedside table at night, handmade stop-motion film, no other creature is ever seen.'
  const prop = (k: 'throws' | 'falls' | 'swings') => {
    const what = s[k],
      long = k === 'swings'
    return `One single ${what}. ${puppet.replace('animation puppet', 'animation prop')} ${long ? 'Seen straight from above, perfectly vertical, handle end at the bottom and tip at the top, long and thin, reaching almost from the bottom to the top of the picture.' : 'Seen from the front, filling most of the picture.'} The whole object is visible with a little empty space on every side. Bright warm light. ${flat}`
  }
  // A picture model draws whatever it is told not to draw, so what to avoid is never written here.
  return {
    screen,
    prop,
    still: `A giant monster: ${s.short}. ${puppet} ${s.look} Menacing but funny. Full body, front view, facing us, standing on two feet in a wide ready stance, whole figure visible from top to feet with generous empty space on every side; the figure fills about 60 percent of the picture height and is centred. Lit warm from the upper right and cool blue from the left. ${flat}`,
    films: Object.fromEntries(Object.entries(MOVE).map(([n, how]) => [n, { prompt: `${how} ${K}` }])),
    scene1: `${set} In the middle of the table, a little back from us, is ${s.asleep}, seen from the front. It has the same colours and materials as the monster in the reference picture but is completely ordinary, small and lifeless: NO face, NO eyes, NO mouth, NO arms, NO legs. ${room} It fills about 40 percent of the picture height. Quiet, still, a little ominous. No text, no other characters.`,
    scene2: `${set} The monster from the reference picture, exactly the same character, towers over us in the middle of the table, roaring, arms or wings spread wide, chips of wood and dust flying round its feet. It fills 85 percent of the picture height. ${room} Dramatic warm rim light from the right, cool blue from the left. No text, no other characters.`,
    // Near a famous character a film model drifts into that character, so there it starts from the finished monster and the game shakes the little thing itself.
    enter: avoid
      ? `One continuous shot ${at} The monster in this picture keeps exactly this body, this face and these eyes the whole time. It rears up over us, shakes off dust and wood chips and roars straight at us with its whole body, then glares, breathing hard. The camera slowly pushes in.`
      : `One continuous shot ${at} For the first second everything is still and only small things tremble. Then it wakes: ${s.wakes} It grows huge, cracking the table under it. It rears up over us and roars straight at us, wood chips and dust flying. The camera slowly pushes in.`,
  }
}
