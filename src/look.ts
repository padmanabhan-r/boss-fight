// The finishing touches on the room. Each one has its own switch: `?look=-grade,-mirror` turns those two off, to compare.
export const LOOK = {
  /** Fallen things settle on the table and fade, instead of shrinking away. */
  settle: true,
  /** One colour grade and a soft vignette over the whole picture. */
  grade: true,
  /** Sparks from fire cool as they fly, white-yellow to deep red. */
  heat: true,
  /** The boss's faint reflection in the polished table. */
  mirror: true,
}
const off = new Set(
  (new URLSearchParams(location.search).get('look') ?? '').split(',').map((s) => s.replace('-', '')),
)
for (const k of Object.keys(LOOK) as (keyof typeof LOOK)[]) if (off.has(k)) LOOK[k] = false
