import '@fontsource/londrina-solid/400.css'
import '@fontsource/londrina-solid/900.css'
import './style.css'
import './watch'
// A link to a boss opens its fight, and "Fight another" from there goes straight to the list. Everything else opens the front page.
if (new URLSearchParams(location.search).get('boss')) {
  sessionStorage.setItem('opened', '1')
  void import('./main')
} else {
  if (!sessionStorage.getItem('opened'))
    new Image().src = `/title/${innerWidth / innerHeight < 0.75 ? 'tall' : 'wide'}.webp`
  void import('./home')
} // the opening picture starts loading before the page's code does
