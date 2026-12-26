'use node'
// Try typed lines on the writing step alone: no pictures, no films, nothing saved. Each line is paid for from the purse.
import { v } from 'convex/values'
import { write } from '../cook/hedra.ts'
import { ask, check } from '../cook/sheet.ts'
import { internal } from './_generated/api'
import { internalAction } from './_generated/server'

const AT_ONCE = 6
/** One go for each line. The game itself asks again when an answer cannot be used; this does not. */
export const run = internalAction({
  args: { lines: v.array(v.string()) },
  handler: async (ctx, { lines }) => {
    const answers: { words: string; refused?: string; short?: string; look?: string; broken?: string }[] = []
    const waiting = lines.map((words, i) => ({ words, i }))
    const worker = async () => {
      for (let next = waiting.shift(); next; next = waiting.shift()) {
        const { words, i } = next
        try {
          if (!(await ctx.runMutation(internal.purse.buy, { name: 'sheet' }))) throw new Error('not allowed')
          const s = check(words, await write(ask(words)))
          answers[i] = 'refuse' in s ? { words, refused: s.refuse } : { words, short: s.short, look: s.look }
        } catch (e) {
          answers[i] = { words, broken: String(e instanceof Error ? e.message : e).slice(0, 120) }
        }
      }
    }
    await Promise.all(Array.from({ length: AT_ONCE }, worker))
    return answers
  },
})
