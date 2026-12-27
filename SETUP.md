# Set up and run Boss Fight

From `git clone` to fighting a furious calendar on your own computer, in about ten minutes. The five bosses that come with the
code need no keys. Making new characters does, and that part costs money, so it comes last and is optional.

## What you need

| Thing | Why | Get it |
|---|---|---|
| Node.js 24, with npm | Runs the game and the Convex tools | https://nodejs.org (check with `node -v`) |
| Git | To clone the repository | https://git-scm.com |
| A recent Chrome, Edge, Safari or Firefox | To play | |
| A Convex account (free) | Runs the backend and sets up logging in | https://dashboard.convex.dev |
| A Hedra account with money in its wallet | Optional: makes new characters, about $1.50 each, sounds included | https://www.hedra.com/develop |
| An AssemblyAI account | Optional: "Say it instead" | https://www.assemblyai.com/dashboard/signup |

## 1. Clone and install

macOS, Linux and Windows (PowerShell):

```bash
git clone https://github.com/padmanabhan-r/boss-fight.git
cd boss-fight
npm install
```

You should see npm finish with `added … packages`. A warning about install scripts is fine.

## 2. Check it works

```bash
npm test
```

You should see `Tests  54 passed (54)`. This needs no accounts.

## 3. Start the backend

```bash
npx convex dev
```

Leave it running. The first time, it asks how you want to run Convex: sign in to your free account. It then:

- makes a private development backend and writes its address to `.env.local`;
- sees the `authKit` section in `convex.json` and sets up WorkOS for logging in, which needs no WorkOS account of your own.
  If it asks to create a WorkOS team, say yes.

You should see `Convex functions ready!`.

## 4. Play

In a second terminal, in the same folder:

```bash
npm run dev
```

Open the address it prints, usually http://localhost:5173. Logging in only works on that one, so if it prints another, close
whatever is using 5173 and start again.

1. Tap to start. The name slams down, then the front page asks "Who do you want to fight?"
2. Scroll to **Ready to fight** and pick **FIVE O'CLOCK**.
3. Press **Fight it**. The first time, **How to play** shows the moves, then a short practice lets you try them.
4. Beat it, and level 2 is waiting.

| | Move | Jump | Dodge | Big shot | Pause | Again |
|---|---|---|---|---|---|---|
| **Laptop** | Arrow keys or WASD | Space | Q or Shift | E, or click | Esc or P | R |
| **Phone** | Drag on the left | Jump | Dodge | Big shot | Top right | Fight again |

## 5. Make your own characters (optional, costs money)

**Add the keys.** In Hedra, open the developer page, create an API key and add money to the wallet. That one key makes
everything: the words, pictures, films, voice, noises and music. Keys live only in your Convex deployment and never reach
the browser.

```bash
npx convex env set HEDRA_API_KEY <your Hedra key>
npx convex env set ASSEMBLYAI_API_KEY <your AssemblyAI key>     # optional, for "Say it instead"
npx convex env set SENTRY_DSN <your Sentry DSN>                 # optional, for error reports
```

**Open the purse.** Nothing is bought until you say how much may be spent, in cents. A new character needs at least 180
free, and costs about 150 on Hedra. This allows two dollars:

```bash
npx convex run purse:allow '{"names":["*"],"cents":200}'
```

**When Hedra says a piece is done.** Each job is sent with your deployment's address, and Hedra posts to `/hedra` when
it finishes. A cloud deployment needs nothing more. A copy running on your own computer can't be reached, so it looks
for finished jobs itself every 15 seconds; that works, a little slower. To try the messages locally, open a tunnel to
port 3211 and name it:

```bash
cloudflared tunnel --url http://127.0.0.1:3211          # prints an https://...trycloudflare.com address
npx convex env set HEDRA_REPLY_TO https://<that address>
```

**Make one.** On the front page, type a character, press **Bring it to life**, log in with your email, and
confirm. A bar fills as the pieces arrive.

**See what it cost, and close the purse again:**

```bash
npx convex run purse:look '{}'
npx convex run bosses:hide '{"slug":"<from its link>","hidden":true}'   # take a boss down
npx convex run purse:allow '{"names":[],"cents":0}'
```

Each player can make one character. Change `EACH` in `convex/bosses.ts` to allow more.

## 6. Put it online (optional)

In `convex.json`, change all three addresses under `prod` to your own site, `https://<your deployment>.convex.site`. Then make a
WorkOS environment for it, and copy the two values it prints into production:

```bash
npx convex integration workos create-project-environment --name boss-fight --prod
npx convex env set --prod WORKOS_CLIENT_ID <the client ID>
npx convex env set --prod WORKOS_API_KEY <the API key>
npx convex deploy
```

Then build the game with your production address and upload it. macOS and Linux:

```bash
VITE_WORKOS_CLIENT_ID=<the client ID> VITE_CONVEX_URL=https://<your deployment>.convex.cloud npm run build
npx @convex-dev/static-hosting deploy --skip-build --skip-convex
```

Windows (PowerShell):

```powershell
$env:VITE_WORKOS_CLIENT_ID="<the client ID>"; $env:VITE_CONVEX_URL="https://<your deployment>.convex.cloud"; npm run build
npx @convex-dev/static-hosting deploy --skip-build --skip-convex
```

The game is then at `https://<your deployment>.convex.site`. Keys and the purse are separate for production: use the
commands from step 5 with `--prod`.

The page's own error reports go to the Sentry DSN in `src/watch.ts`. Put yours there, or empty it to send none.

## README images

The banner is rendered from `assets/src/banner.html` (needs `npm install` for its font). On macOS:

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --hide-scrollbars \
  --force-device-scale-factor=1 --window-size=2000,800 --virtual-time-budget=5000 --allow-file-access-from-files \
  --screenshot="$PWD/banner.png" "file://$PWD/assets/src/banner.html"
sips -s format jpeg -s formatOptions 88 banner.png --out assets/banner.jpg && rm banner.png
```

## Troubleshooting

| What you see | What to do |
|---|---|
| `WORKOS_CLIENT_ID … declared as required` | Run `npx convex dev` again and let it set up WorkOS |
| **Log in** does nothing, or the page is blank | `VITE_WORKOS_CLIENT_ID` is missing from `.env.local`. Stop and start `npx convex dev`, then `npm run dev` |
| The front page says new characters are closed | Step 5: the purse is empty or shut. Open it with `purse:allow` |
| "The workshop has run out of clay for now" | `HEDRA_API_KEY` is missing, or Hedra's wallet is empty |
| "Speaking is not switched on yet" | `ASSEMBLYAI_API_KEY` isn't set. Typing still works |
| The front page never shows your login or your characters | `npx convex dev` isn't running. The ready bosses still work without it |
| A character stops before it is finished | If the page says the clay ran out, the purse or Hedra's wallet is empty. Otherwise look at the terminal running `npx convex dev`. Each piece prints its name and how long it took, or what went wrong |
| No sound | Browsers stay silent until you press something. Tap the page, and check "Sound on" at the top |
| The fight is jerky | Turn on graphics acceleration in the browser's settings, and close other heavy tabs |
