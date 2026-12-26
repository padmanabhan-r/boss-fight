import '@fontsource/londrina-solid/400.css'
import '@fontsource/londrina-solid/900.css'
import './style.css'
import './watch'
// A link to a boss opens its fight. Everything else opens the front page.
if (new URLSearchParams(location.search).get('boss')) void import('./main'); else void import('./home')
