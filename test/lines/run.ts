// Runs every line in lines.ts and unfit.ts through the writing step once, and through the simple list, and saves what came back.
//   npx convex run purse:allow '{"names":["sheet"],"cents":40}'   one cent a line, and it cannot go over
//   node test/lines/run.ts
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { LINES as NAMED, LISTED } from './lines.ts'
import { UNFIT } from './unfit.ts'

const LINES = [...NAMED, ...UNFIT]
interface Answer {
  words: string
  refused?: string
  second?: true
  short?: string
  look?: string
  broken?: string
}
const out = execFileSync(
  'npx',
  ['convex', 'run', 'trial:run', JSON.stringify({ lines: LINES.map((l) => l.words) })],
  { encoding: 'utf8', maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'inherit'] },
)
const answers = JSON.parse(out.slice(out.indexOf('['))) as Answer[]
const rows = LINES.map((l, i) => {
  const a = answers[i]
  const should = 'refuse' in l ? 'refuse' : 'make'
  const did = a.broken ? 'broken' : a.refused ? 'refuse' : 'make'
  const list = LISTED.test(l.words) ? 'refuse' : 'make'
  const lost =
    'keep' in l && did === 'make' ? l.keep.filter((k) => !k.test(`${a.short} ${a.look}`)).map(String) : []
  return {
    words: l.words,
    should,
    did,
    list,
    lost,
    second: a.second,
    answer: a.refused ?? a.broken ?? a.short,
  }
})
const count = (which: 'did' | 'list', should: string) =>
  rows.filter((r) => r.should === should && r[which] === should).length
const total = (should: string) => rows.filter((r) => r.should === should).length
const asked = LINES.flatMap((l, i) => ('keep' in l && rows[i].did === 'make' ? l.keep : [])).length
const summary = {
  when: new Date().toISOString(),
  refused: { game: count('did', 'refuse'), list: count('list', 'refuse'), of: total('refuse') },
  made: { game: count('did', 'make'), list: count('list', 'make'), of: total('make') },
  features: { kept: asked - rows.flatMap((r) => r.lost).length, of: asked },
  broken: rows.filter((r) => r.did === 'broken').length,
}
writeFileSync(new URL('results.json', import.meta.url), JSON.stringify({ summary, rows }, null, 2) + '\n')
console.log(JSON.stringify(summary, null, 2))
for (const r of rows)
  if (r.did !== r.should || r.lost.length)
    console.log(`${r.should} -> ${r.did}`, r.words, r.lost.join(' '), '|', r.answer)
