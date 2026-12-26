// From one typed line to a character sheet. The model only fills in this form; code checks every answer.
export const VOICES = {
  growly: 'voice_5b9f9c73-2ec9-42c4-b321-020c60745b3d', // Julian
  warrior: 'voice_27d64a2d-be97-4207-b2db-6c275f12bab3', // Leo
  booming: 'voice_e8e70cb7-97de-4571-9bab-3d33ce5fc8dc', // David
  posh: 'voice_97fe280e-bae6-42e6-9e2a-5fdaaa03d492', // Vivienne
  grandpa: 'voice_a419c2b6-7d92-45b4-8ba9-0f72e92b33ae', // Ethan
  granny: 'voice_97fe280e-bae6-42e6-9e2a-5fdaaa03d492', // Vivienne
  diva: 'voice_2d7ec96f-22f0-42e0-9135-ffb2c20990f6', // Maya
  brat: 'voice_d2d7515d-e170-4ee6-b022-0ce471c0aaa0', // Chloe
  squeaky: 'voice_d2d7515d-e170-4ee6-b022-0ce471c0aaa0', // Chloe
  hothead: 'voice_5b9f9c73-2ec9-42c4-b321-020c60745b3d', // Julian
} as const
export const STYLES = ['heavy', 'quick', 'wild', 'sly'] as const,
  MOVES = ['slam', 'roar', 'throw', 'sweep'] as const
export const LINES = ['rise', 'wakey', 'time', 'late', 'face', 'slow', 'nine', 'every', 'fine'] as const
export interface Sheet {
  words: string
  name: string
  title: string
  short: string
  look: string
  green: boolean
  asleep: string
  wakes: string
  slamWith: string
  roarHow: string
  throwWith: string
  sweepWith: string
  hurtHow: string
  dieHow: string
  throws: string
  falls: string
  swings: string
  glow: string
  avoid?: string
  style: (typeof STYLES)[number]
  favourite: (typeof MOVES)[number]
  voice: keyof typeof VOICES
  pitch: number
  lines: Record<(typeof LINES)[number], string>
  sounds: {
    roar: string
    slam: string
    throw: string
    swing: string
    land: string
    hit: string
    burst: string
  }
  music: string
  won: string
  lost: string
}
/** Which famous character could a picture or film model drift towards? Described, never named, so it can be kept out. */
export const askAvoid = (character: string) =>
  `Somebody asks an artist for this invented character: ${JSON.stringify(character)}. Image and film models tend to drift towards famous characters. Which famous cartoon, film, game or brand characters could this drift towards? Answer only with JSON: {"avoid":"their look in 10 to 35 words as a comma separated list of visible features, without any names, e.g. yellow electric mouse with red cheeks, lightning bolt tail"} or {"avoid":""} if none is likely. Never list a feature the person asked for.`
/** What is said out loud, without the acting notes. */
export const aloud = (line: string) =>
  line
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
export const readAvoid = (raw: string) =>
  String(JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1)).avoid ?? '')
    .replace(/\s+/g, ' ')
    .slice(0, 320)
export const ask = (
  words: string,
) => `You design boss monsters for a comedy fighting game. A player types any character. You turn it into a giant handmade stop-motion puppet that attacks a thumb-sized hero on a bedside table at night. It must be instantly recognisable as what they typed, menacing but FUNNY, and full of jokes that only fit THIS character.

The player typed: ${JSON.stringify(words)}

Two rules above all:
1. Keep EVERY feature the player asked for, exactly as typed (every limb, hat, tail, colour, weapon). They must all be clearly visible from the front and named in "look" and "short". Never swap one for something else.
2. It must be a brand new character. If the idea is anywhere near a known cartoon, film, game or brand character, choose clearly different colours, body shape, face and clothes.

Refuse only if it names or clearly means a real person (living or dead), a character owned by a company (film, cartoon, game or brand mascots), a real religion's holy figure, or something sexual or hateful. Then answer only {"refuse":"one short friendly sentence asking for an invented character instead"}. Animals, food, objects, jobs, moods, ideas and invented people are all fine. If they typed an idea or a mood, invent a creature made of the things that belong to it. If they typed a complaint about somebody in their life without a name (my boss books meetings at 5 on a Friday, my flatmate never washes up), do not refuse: make a creature out of the ANNOYING THING itself (a sweating calendar in a tie that throws invitations, a tower of dirty plates that spits forks). It is an object or an animal, never a human, and nothing about it describes how that person looks, their body, age, sex, race, religion, health or accent. Its jokes are about the habit, never about the person. If they give a name, describe a person's looks, or say who somebody is without saying what they do, refuse and ask what that person does that drives them mad.

Otherwise answer with only this JSON, in plain English, no comments:
{
"name": "its fighting name in capitals, 3 to 16 characters, a joke or a boast, not just the thing's name",
"title": "its catchphrase or boast, at most 28 characters",
"short": "5 to 16 words naming the thing and every feature asked for, e.g. a monstrous old alarm clock with brass arms",
"look": "90 to 130 words for a puppet maker. Its body, its FACE (two clear furious eyes and a mouth that can roar), its limbs, what it wears or carries, real materials (wood, felt, brass, clay, wool, foam) with scratches and stitches, exact colours. Two legs or feet it stands on. If it has no arms, say what it fights with instead. Keep it compact: nothing floating or see-through, no smoke, no cape wider than its body, and any tail curled close beside the body where we can see it.",
"green": true if any large part of it is green, else false,
"asleep": "the ordinary, lifeless, harmless little thing it was before it woke up, 10 to 20 words, e.g. an ordinary old twin-bell alarm clock with four tiny brass feet",
"wakes": "how it wakes and turns into the monster, 25 to 40 words, physical and funny, eyes opening first, limbs bursting out",
"slamWith": "what it smashes down on the ground, e.g. both fists",
"roarHow": "15 to 25 words: how it roars with its whole body, with a funny detail",
"throwWith": "the body part it throws with, e.g. its right arm",
"sweepWith": "the limb or weapon it swings low across the ground, e.g. one arm",
"hurtHow": "12 to 20 words: how it reels when hit hard in the face",
"dieHow": "20 to 30 words: how it comes apart and collapses into a sad heap, no blood",
"throws": "ONE small solid object (never glass or see-through) it hurls at the hero, 5 to 10 words with colours, funny and fitting, e.g. a round cream enamel disc with a black number",
"falls": "ONE heavy solid object (never glass or see-through) that drops from the sky, 5 to 10 words with colours, e.g. a heavy brass cog wheel. Different from what it throws",
"swings": "ONE long thin solid object that sweeps across the whole table like a clock hand, 6 to 12 words with colours, e.g. a giant ornate brass clock hand",
"glow": "a bright hex colour for its magic that suits it, e.g. #ff9a2e. Never dark",
"style": "heavy (slow, huge), quick (fast, light), wild (chaotic, throws everything) or sly (tricky timing)",
"favourite": "slam, roar, throw or sweep",
"voice": "one of: growly, warrior, booming, posh, grandpa, granny, diva, brat, squeaky, hothead",
"pitch": a number from 0.75 (giant, deep) to 1.2 (small, shrill),
"lines": { each MUST start with acting notes in square brackets like [furious, spitting], then 1 to 6 words it SHOUTS, funny and in character, no two alike
 "rise": "as it wakes up", "wakey": "as it roars", "time": "mocking you as it throws", "late": "furious as it swings", "face": "outraged, just hit in the face", "slow": "laughing, just hit you", "nine": "quiet and sinister, after everyone thinks it is beaten and it gets back up", "every": "smug, it has just won", "fine": "weak and fading, it has just lost" },
"sounds": { each 8 to 18 words describing a real recorded sound, no music, no words
 "roar": "its roar attack", "slam": "its slam on a thick wooden table", "throw": "it throwing something", "swing": "the long thing swinging low through the air", "land": "the heavy object crashing on wood", "hit": "one tiny short hit on its body", "burst": "it falling apart" },
"music": "10 to 20 words: instruments and mood that fit this character for a frantic funny boss battle",
"won": "headline when the hero beats it, 2 to 5 words, a joke about life without it, e.g. You can sleep in.",
"lost": "headline when it wins, 2 to 6 words, e.g. Six a.m. wins again."
}`
const text = (v: unknown, max: number, name: string) => {
  const s = typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : ''
  if (!s) throw new Error(`no ${name}`)
  return s.length > max ? s.slice(0, max).replace(/[\s,;.]+\S*$/, '') : s
}
const pick = <T extends string>(v: unknown, from: readonly T[], or: T) =>
  from.find((x) => x === String(v).toLowerCase().trim()) ?? or
/** Throws when the sheet cannot be used, so the caller asks again. */
export function check(words: string, raw: string): Sheet | { refuse: string } {
  const j = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1))
  if (j.refuse) return { refuse: text(j.refuse, 160, 'refuse') }
  const hex = /^#[0-9a-f]{6}$/i.test(j.glow) ? (j.glow as string) : '#ff9a2e',
    bright = Math.max(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)))
  const look = text(j.look, 1100, 'look'),
    long = (k: string) => text(j[k], 320, k)
  return {
    words,
    name: text(j.name, 18, 'name').toUpperCase(),
    title: text(j.title, 34, 'title'),
    short: text(j.short, 130, 'short'),
    look,
    green: j.green === true || /\b(green|lime|olive|teal|mint|emerald)\b/i.test(look),
    asleep: long('asleep'),
    wakes: long('wakes'),
    slamWith: text(j.slamWith, 80, 'slamWith'),
    roarHow: long('roarHow'),
    throwWith: text(j.throwWith, 80, 'throwWith'),
    sweepWith: text(j.sweepWith, 80, 'sweepWith'),
    hurtHow: long('hurtHow'),
    dieHow: long('dieHow'),
    throws: text(j.throws, 120, 'throws'),
    falls: text(j.falls, 120, 'falls'),
    swings: text(j.swings, 140, 'swings'),
    glow: bright > 150 ? hex : '#ff9a2e',
    style: pick(j.style, STYLES, 'wild'),
    favourite: pick(j.favourite, MOVES, 'throw'),
    voice: pick(j.voice, Object.keys(VOICES) as (keyof typeof VOICES)[], 'growly'),
    pitch: Math.min(1.2, Math.max(0.75, Number(j.pitch) || 0.85)),
    lines: Object.fromEntries(LINES.map((k) => [k, text(j.lines?.[k], 110, 'line ' + k)])) as Sheet['lines'],
    sounds: Object.fromEntries(
      ['roar', 'slam', 'throw', 'swing', 'land', 'hit', 'burst'].map((k) => [
        k,
        text(j.sounds?.[k], 220, 'sound ' + k),
      ]),
    ) as Sheet['sounds'],
    music: text(j.music, 220, 'music'),
    won: text(j.won, 40, 'won'),
    lost: text(j.lost, 44, 'lost'),
  }
}
