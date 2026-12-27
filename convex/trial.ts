'use node'
// Try typed lines on the writing step alone: no pictures, no films, nothing saved. Each line is paid for from the purse.
import { v } from 'convex/values'
import { write } from '../cook/hedra.ts'
import { ask, askFit, check, readFit, UNFIT } from '../cook/sheet.ts'
import { internal } from './_generated/api'
import { internalAction } from './_generated/server'

const AT_ONCE = 6
/** Each line goes through both readings. The game also asks again when an answer cannot be read; this does not. */
export const run = internalAction({
  args: { lines: v.array(v.string()) },
  handler: async (ctx, { lines }) => {
    const answers: {
      words: string
      refused?: string
      second?: true // it was the second reading that refused it
      short?: string
      look?: string
      goes?: number
      broken?: string
    }[] = []
    const waiting = lines.map((words, i) => ({ words, i }))
    const worker = async () => {
      for (let next = waiting.shift(); next; next = waiting.shift()) {
        const { words, i } = next
        try {
          // The game writes again when only the writing was unfit, at most three more times. So does this.
          for (let go = 1; !answers[i]; go++) {
            if (!(await ctx.runMutation(internal.purse.buy, { name: 'sheet' })))
              throw new Error('not allowed')
            const s = check(words, await write(ask(words)))
            if ('refuse' in s) answers[i] = { words, refused: s.refuse }
            else {
              const fit = readFit(await write(askFit(s), 4000, 0))
              if (fit === 'no') answers[i] = { words, refused: UNFIT, second: true }
              else if (fit === 'yes') answers[i] = { words, short: s.short, look: s.look, goes: go }
              else if (go > 3) throw new Error('never written fit')
            }
          }
        } catch (e) {
          answers[i] = { words, broken: String(e instanceof Error ? e.message : e).slice(0, 120) }
        }
      }
    }
    await Promise.all(Array.from({ length: AT_ONCE }, worker))
    return answers
  },
})
