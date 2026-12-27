import '@fontsource/londrina-solid/400.css'
import '@fontsource/londrina-solid/900.css'
import './style.css'
import './watch'
/** The fight could not open, so say so and leave a way out. */
function sorry(e: unknown) {
  console.error(e)
  const go = document.getElementById('go') as HTMLButtonElement,
    drawn = !/webgl/i.test(String(e))
  document.getElementById('start')!.hidden = false
  document.getElementById('typed')!.textContent = drawn
    ? 'Part of this fight did not load.'
    : 'This browser has 3D graphics switched off, and the fight needs them. Try another browser.'
  document.getElementById('warm')!.hidden = true
  go.textContent = 'Try again'
  go.disabled = false
  go.onclick = () => location.reload()
}
// A link to a boss opens its fight, and "Fight another" from there goes straight to the list. Everything else opens the front page.
const asked = new URLSearchParams(location.search)
if (asked.get('boss')) {
  sessionStorage.setItem('opened', '1')
  import('./main').catch(sorry)
} else if (asked.get('made')) void import('./made')
else {
  if (!sessionStorage.getItem('opened'))
    new Image().src = `/title/${innerWidth / innerHeight < 0.75 ? 'tall' : 'wide'}.webp`
  void import('./home')
} // the opening picture starts loading before the page's code does
