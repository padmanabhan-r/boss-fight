// The first defeat is a trick. The lamp goes out, something glows in the wreck, and the boss gets back up.
const ramp = (from: number, to: number, s: number) => {
  const k = Math.min(1, Math.max(0, (s - from) / (to - from)))
  return k * k * (3 - 2 * k)
}
/**
 * What the room does, `since` seconds after the boss first falls. It rises at 6.
 * `dark` is how far the lamp is out, `heat` how hot the wreck glows, and `near` how close we lean in.
 * The lamp dips twice before it dies. With `calm` it only fades.
 */
export function comeback(since: number, calm = false) {
  const dips = !calm && ((since > 1.9 && since < 2) || (since > 2.25 && since < 2.35))
  return {
    dark: dips ? 0.7 : calm ? ramp(1.9, 3, since) : ramp(2.55, 2.75, since),
    heat: ramp(2.8, 5.8, since) * (calm ? 1 : 0.72 + 0.28 * Math.sin(since * 7)),
    near: ramp(2.7, 5.9, since),
  }
}
