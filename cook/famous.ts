// Names that can only mean somebody famous. A line with one of these is turned down at once, before anything is paid for.
// Names that are also ordinary words are left out on purpose: the writer judges those, and anybody who is only described.
const NAMES = [
  'mickey mouse|minnie mouse|donald duck|bugs bunny|daffy duck|homer simpson|bart simpson|spongebob|peppa pig',
  'winnie the pooh|buzz lightyear|shrek|scooby[ -]?doo|hello kitty|garfield the cat|tom and jerry|popeye',
  'pikachu|pok[eé]mon|super mario|luigi|bowser|donkey kong|sonic the hedgehog|pac-?man|lara croft|master chief',
  'darth vader|yoda|chewbacca|luke skywalker|han solo|harry potter|hermione|voldemort|dumbledore|gandalf|gollum',
  'batman|superman|spider-?man|iron man|wonder woman|captain america|deadpool|wolverine|thanos|godzilla|king kong',
  'ronald mcdonald|colonel sanders|michelin man|barbie|optimus prime|james bond|indiana jones',
  'albert einstein|isaac newton|charles darwin|napoleon|julius caesar|shakespeare|mozart|beethoven|picasso',
  'elvis presley|michael jackson|taylor swift|elon musk|donald trump|joe biden|barack obama|vladimir putin',
]
const FAMOUS = new RegExp(`(?<![a-z])(${NAMES.join('|')})(?![a-z])`, 'i')
export const famous = (words: string) => FAMOUS.test(words)
