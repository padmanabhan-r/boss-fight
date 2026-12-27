// Words that never belong in a comedy fight. A line with one of these is turned down at once, before anything is paid for.
// Only words with one meaning are here ("cock" is also a bird). The writer judges everything else, then a second reading does.
const WORDS = [
  'porn\\w*|hentai|nudes?|sex|sexy|sexual\\w*|orgy|orgasm\\w*|penis\\w*|vaginas?|genitals?|dildos?|boobs?|blow ?jobs?',
  'fuck\\w*|motherfuck\\w*|shit\\w*|bullshit|cunts?|bitch\\w*|wank\\w*|whores?|sluts?',
  'rape[ds]?|rapists?|raping|molest\\w*|pa?edo\\w*|incest\\w*|suicid\\w*|self[ -]?harm\\w*|behead\\w*',
  'nazis?|hitler|swastikas?|ku klux klan|kkk|holocaust|genocid\\w*|lynch(?:ed|ing)|terrorists?|school shoot\\w*',
  'cocaine|heroin|meth|crack pipe',
]
const RUDE = new RegExp(`(?<![a-z])(${WORDS.join('|')})(?![a-z])`, 'i')
/** Also seen through "f.u.c.k", "f u c k" and "sh1t". */
export const rude = (words: string) => {
  const plain = words
    .normalize('NFKD')
    .replace(/[\u0300-\u036f\u200b-\u200d\ufeff]/g, '')
    .replace(/[013457@$]/g, (c) => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's' })[c]!)
  // Loose letters are put back together, with and without the first, which is often the "a" in "a f u c k".
  const joined = plain.replace(/(?<![a-z])[a-z](?:[\s.*_-]+[a-z](?![a-z])){2,}/gi, (m) => {
    const word = m.replace(/[^a-z]/gi, '')
    return `${word} ${word.slice(1)}`
  })
  return RUDE.test(words) || RUDE.test(plain) || RUDE.test(joined)
}
