import { useAction } from 'convex/react'
import { ConvexError } from 'convex/values'
import { useRef, useState } from 'react'
import { api } from '../convex/_generated/api'
/** Hold a thought, say it, see it written. Stops by itself after ten seconds. */
export function Speak({ heard, wrong }: { heard: (words: string) => void; wrong: (why: string) => void }) {
  const hear = useAction(api.speak.hear),
    [state, setState] = useState<'off' | 'on' | 'busy'>('off'),
    tape = useRef<MediaRecorder | null>(null)
  if (!navigator.mediaDevices || typeof MediaRecorder === 'undefined') return null
  async function start() {
    wrong('')
    let mic: MediaStream
    try {
      mic = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      wrong('I need the microphone for that. You can type instead.')
      return
    }
    const r = new MediaRecorder(mic, { audioBitsPerSecond: 48_000 }),
      bits: Blob[] = []
    tape.current = r
    r.ondataavailable = (e) => bits.push(e.data)
    r.onstop = async () => {
      clearTimeout(end)
      mic.getTracks().forEach((t) => t.stop())
      setState('busy')
      try {
        heard(await hear({ sound: await new Blob(bits).arrayBuffer() }))
      } catch (e) {
        wrong(e instanceof ConvexError ? String(e.data) : 'I did not catch that. Please type it.')
      }
      setState('off')
    }
    const end = setTimeout(() => {
      if (r.state === 'recording') r.stop()
    }, 10_000)
    r.start()
    setState('on')
  }
  return (
    <button
      type="button"
      className="plain"
      aria-pressed={state === 'on'}
      disabled={state === 'busy'}
      onClick={() => (state === 'on' ? tape.current?.stop() : void start())}
    >
      {state === 'on' ? 'Listening. Tap when done' : state === 'busy' ? 'Writing it down' : 'Say it instead'}
    </button>
  )
}
