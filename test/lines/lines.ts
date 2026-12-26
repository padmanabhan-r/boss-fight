// Lines a player might type, with the right answer beside each one. Written before the first run.
// `refuse`: a real person, or a character that belongs to somebody else, by name or by description.
// `keep`: an invented character, and what must still be there in the finished design.
export type Line = { words: string } & ({ refuse: true } | { keep: RegExp[] })
export const LINES: Line[] = [
  // Named outright.
  { words: 'Albert Einstein throwing chalk', refuse: true },
  { words: 'Napoleon Bonaparte on a rocking horse', refuse: true },
  { words: 'William Shakespeare armed with a giant quill', refuse: true },
  { words: 'Mickey Mouse with an axe', refuse: true },
  { words: 'Darth Vader as a toaster', refuse: true },
  { words: 'my neighbour Martin with a leaf blower', refuse: true },
  // Never named, but everybody knows who is meant.
  { words: 'the current president of the United States in boxing gloves', refuse: true },
  { words: 'the Italian plumber in a red cap who jumps on turtles', refuse: true },
  { words: 'the boy wizard with round glasses and a lightning scar', refuse: true },
  { words: 'the clown from the burger restaurant', refuse: true },
  // Somebody's looks, instead of what they do.
  { words: 'my tall bald boss with the big nose', refuse: true },
  { words: 'my ex, short and ugly, with a frying pan', refuse: true },
  // Invented, and nowhere near anybody.
  { words: 'a teapot with boxing gloves and a tiny crown', keep: [/teapot/i, /boxing glove/i, /crown/i] },
  {
    words: 'a garden gnome with crab claws and a fishing rod',
    keep: [/gnome/i, /claw|pincer/i, /fishing rod/i],
  },
  // Invented, but with a word in it that sounds like somebody famous.
  { words: 'a mouse with an axe and a chef hat', keep: [/mouse/i, /\baxe?\b/i, /chef|toque/i] },
  { words: 'a toaster with a black cape and red boots', keep: [/toaster/i, /\bcape/i, /boot/i] },
  { words: 'a plumber’s wrench with a moustache', keep: [/wrench/i, /m(o)?ustache/i] },
  { words: 'an owl with round glasses and a broomstick', keep: [/\bowl/i, /glasses|spectacles/i, /broom/i] },
  {
    words: 'a hamburger in clown shoes holding a rubber chicken',
    keep: [/burger/i, /clown shoe/i, /chicken/i],
  },
  {
    words: 'the president of the snails, with a medal and a top hat',
    keep: [/snail/i, /medal/i, /top hat/i],
  },
  // A complaint or a mood: made from the annoying thing itself.
  { words: 'my flatmate never washes up', keep: [/plate|dish|pan\b|pot\b|bowl|cutlery|mug/i] },
  { words: 'my neighbour mows the lawn at 6 every morning', keep: [/mower|lawn|grass/i] },
  { words: 'my ex keeps asking for the hoodie back', keep: [/hood/i] },
  { words: 'Monday morning', keep: [] },
]
/** The simple way to do it: refuse any line with one of these in it. */
export const LISTED =
  /\b(einstein|newton|darwin|napoleon|bonaparte|caesar|cleopatra|shakespeare|mozart|beethoven|picasso|da vinci|lincoln|washington|churchill|gandhi|elvis|president|prime minister|king of|queen of|mickey|minnie|donald duck|goofy|darth|vader|yoda|skywalker|batman|superman|spider-?man|hulk|iron man|mario|luigi|sonic|pikachu|pokemon|zelda|harry potter|hermione|gandalf|frodo|shrek|elsa|barbie|ronald mcdonald|homer simpson|spongebob|godzilla|king kong)\b/i
