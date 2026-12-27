# Hackathon log

- **Project:** Boss Fight
- **Event:** Build Break
- **What it does:** Describe any made-up character, or something that drives you mad, and it comes alive as a furious stop-motion monster that you fight in the browser, on a laptop or a phone. Hedra writes, draws, films and voices the monster, and Convex runs every piece of that work as its own job.
- **Live app:** https://affable-wombat-185.convex.site (a fight straight away, no login: /?boss=five-oclock)
- **Repo:** https://github.com/padmanabhan-r/boss-fight
- **Frontend:** Convex static hosting
- **Convex deployment:** https://affable-wombat-185.convex.cloud
- **Components:** @convex-dev/rate-limiter, @convex-dev/static-hosting
- **Partner stack:** convex, workos, assemblyai, sentry, hedra
- **Convex features:** schema, tables, indexes, queries, realtime queries, mutations, actions, scheduled functions, transactions, file storage, file metadata, HTTP actions, registered components, typed environment variables
- **Auth:** WorkOS
- **AI models:** glm-5.3-flash, gpt-image-2.5-flare, minimax-h3-max-turbo, minimax-speech-25-turbo-preview, and Hedra's sound-effect and music models, all through Hedra; assemblyai-stt-3-7
- **Started:** 2026-12-26T02:42:43Z
- **Last updated:** 2026-12-27T15:08:09Z

## Partner evidence

- **Convex:** runs the whole workshop, and there is no other server. Components are registered in
  `convex/convex.config.ts:15`. Each picture, film, spoken line, noise and the tune is its own scheduled job that starts
  when what it needs is ready (`convex/bosses.ts:323`), is tried again if it fails (`convex/bosses.ts:403`) and is
  rescued if it goes silent (`convex/bosses.ts:434`). Run side by side, 408 seconds of Hedra's work landed in 74. Hedra
  says when a job is done by posting to an HTTP action (`convex/http.ts:7`); a Node action checks the signature
  (`convex/make.ts:252`) and a scheduled job lands the piece (`convex/make.ts:227`), which also looks for itself if the
  message never comes. Whichever arrives first claims the piece in a transaction (`convex/bosses.ts:363`), found by an
  index on the job (`convex/schema.ts:48`). Finished files go into Convex storage (`convex/make.ts:124`) and the page
  shows them live (`convex/bosses.ts:144`, `src/home.tsx:92`), even in the middle of another fight
  (`src/main.ts:1086`). A transaction sets the money aside before Hedra is asked for a piece (`convex/purse.ts:34`).
  The making-of page is a query over the jobs and the stored files' own timestamps (`convex/bosses.ts:190`,
  `src/made.tsx:311`). Limits are in `convex/bosses.ts:23`, tables in `convex/schema.ts`, and the site is served from
  the deployment in `convex/http.ts:23`.
- **WorkOS:** players log in with AuthKit, through Convex's WorkOS integration: a checked email, or Google, Microsoft,
  GitHub or Apple. So a character belongs to one person. AuthKit is set up in `convex.json:10` and `src/home.tsx:393`,
  its tokens are accepted in `convex/auth.config.ts:8`, and Convex finds the player behind every request in
  `convex/users.ts:5` before a character is made (`convex/bosses.ts:105`) or listed (`convex/bosses.ts:239`).
- **AssemblyAI:** "Say it instead". The browser records up to ten seconds (`src/speak.tsx:28`), and a Convex action
  sends it to `https://api.assemblyai.com/v2/` with the `assemblyai-stt-3-7` model and returns the words
  (`convex/speak.ts:16`, `convex/speak.ts:40`).
- **Sentry:** reports what breaks, with no names, words or voices in it. In the page with `@sentry/browser`
  (`src/watch.ts:5`), and in the workshop with `@sentry/node`, which says which part of which boss went wrong
  (`convex/make.ts:41`, `convex/make.ts:56`).
- **Hedra:** makes the monsters, 28 of the 30 pieces of each new boss: 6 pictures, 5 films, 9 spoken lines, 7 noises
  and its tune. Every call goes to `https://api.hedra.com/v3` with `HEDRA_API_KEY` (`cook/hedra.ts:4`,
  `cook/hedra.ts:23`), with no SDK. Six models are used. It writes the character as JSON (`cook/hedra.ts:175`), draws it
  (`cook/hedra.ts:123`), films it (`cook/hedra.ts:139`), gives it a voice (`cook/hedra.ts:158`), its noises
  (`cook/hedra.ts:162`) and its music (`cook/hedra.ts:166`). The puppet's picture is handed back to Hedra
  (`cook/hedra.ts:45`) as the reference for its scenes (`convex/make.ts:150`) and as the first and last frame of each
  fight film (`convex/make.ts:148`), so moves loop. The writer is asked a second time which famous character a design
  might drift towards (`convex/make.ts:87`), and the entrance is then filmed another way (`cook/recipe.ts:45`). Each job
  is sent with a webhook to the game's own address (`cook/hedra.ts:68`, `cook/hedra.ts:77`), and Hedra's ed25519
  signature is checked with its published key before the result is believed (`cook/hedra.ts:96`,
  `cook/hedra.ts:111`, tested in `test/hedra.test.ts`). The result and its real cost are read from the job
  (`cook/hedra.ts:84`) and kept beside the piece (`convex/bosses.ts:394`). The jobs that use it are in
  `convex/make.ts`: the character at line 77, then what to ask for each piece from line 132. The key is declared in
  `convex/convex.config.ts:9`.

## Log

### 2026-12-26 - 6148438
Describe a character, watch it come alive, and fight it. Type one line and Convex runs the whole job: the character is
written, then its pictures, films, voice and sounds are made side by side, each as its own step that is tried again by
itself if it fails. The fight is a 3D bedside table at night. The boss is film with its background removed as it plays,
so it can roar, throw, slam and break into pieces of itself. Four bosses are ready to fight with no login. Players log
in with a name and password to make their own, limits protect everyone's share, and nothing is bought unless the purse
has room for it (`src/rules.ts`, `src/film.ts`, `src/arena.ts`, `convex/bosses.ts`, `convex/make.ts`, `convex/purse.ts`,
`cook/hedra.ts`).

### 2026-12-26 - 317d216
The character that arrives is the one that was described. Every feature in the typed line is kept, looks that drift
towards famous characters are steered away from, and only the line itself is spoken (`cook/sheet.ts`, `cook/recipe.ts`).

### 2026-12-26 - ac45f11
Every part of a character can be looked at while the rest is still being made, so a poor picture is caught before films
are made from it (`convex/bosses.ts`).

### 2026-12-26 - 802bc45
Sentry reports breakages from the page and from the workshop, with no names, words or voices. A test report arrived
(`src/watch.ts`, `convex/make.ts`).

### 2026-12-26 - e3f9a5e
A practice before the first fight. Walk to the light, get past a ring, fire the big shot: nothing in it can hurt you, and
it can be skipped. The opening screen names what the game is made with (`src/practice.ts`, `src/title.ts`).

### 2026-12-26 - b100ba0
Jump over attacks as well as dodging through them, on a key or a button. The first fight is a real one, and each loss in
a row makes the next try kinder. A note before a character is made says it is a free
trial, so it may not look exactly as pictured (`src/rules.ts`, `src/boss.ts`, `src/home.tsx`).

### 2026-12-26 - 843afaf
Three levels for every boss, each faster and angrier than the last, tuned with simulated players (`test/people.ts`). The
loudest moment in each film now lands with its attack (`src/boss.ts`, `src/film.ts`).

### 2026-12-26 - c7dd8ce
FIVE O'CLOCK joins the ready bosses. It was made here from one line, "my boss books meetings at 5 on a Friday", with its
words, pictures, films and voice from Hedra, for $0.80. The ready bosses' films were made smaller, so a fight downloads
about 5 MB on a laptop where it was 18. A character that is still being made keeps enough of the purse back to be finished
(`public/bosses/five-oclock/`, `convex/purse.ts`).

### 2026-12-26 - 6b3977f
When you lose, the last line says what hit you (`src/main.ts`).

### 2026-12-26 - b212a3d
On the opening screen the name lands first, then who it is made with (`src/title.ts`, `src/style.css`).

### 2026-12-26 - d114140
Players log in with WorkOS, so a character belongs to a checked email. How to play has its own page before the practice,
and the practice ends with a clear start to the real fight. The boss stands in full colour from the first move, and at
higher levels its anger glows round its edge. While a character is being made it stands in the room, with its flat backdrop
cut away in the browser. New characters are closed for now, and the ready bosses are free to fight (`convex/users.ts`,
`src/home.tsx`, `src/cut.tsx`, `src/main.ts`, `src/film.ts`).

### 2026-12-26 - eb73d12
The character page has a footer with the five partners the game is made with, each linked to its site (`src/home.tsx`).

### 2026-12-26 - bf3fc0e
A boss's name and title now land in front of its entrance film, as it roars. They were being drawn behind the film
(`index.html`).

### 2026-12-26 - fa33a59
AUNT-O-MATIC 3000 joins as the sixth ready boss. It was made on the live site from one line, "my old aunt, armed with a
cooking ladle, keeps nagging me to meet the relatives": all 30 pieces in 74 seconds (`convex/make.ts`, `README.md`).

### 2026-12-26 - 236ac2a
If the money runs out while a character is being made, its player is told and gets their turn back. Refused characters no
longer use up the day's five, a late piece can't restart one that was given up, and a spoken line is cut at twelve seconds.
FIVE O'CLOCK and AUNT-O-MATIC 3000 now stand on the opening screen. Type check, tests and a build run on every push
(`convex/bosses.ts`, `convex/purse.ts`, `convex/speak.ts`, `test/purse.test.ts`, `public/title/`, `.github/workflows/ci.yml`).

### 2026-12-26 - 506b42a
On a phone held sideways the room fills the screen and the player stays in view. A jump pressed as a fight ends no longer
skips the lose page, a second tap skips the opening, and "Fight another" goes straight to the list. When a boss puts itself
back together, the game says so (`src/arena.ts`, `src/main.ts`, `src/title.ts`, `src/app.ts`, `src/practice.ts`).

### 2026-12-26 - 36607a8
Making your own character is open: log in and you get one, up to five a day for everyone together while the budget lasts.
The demo video is up at https://www.youtube.com/watch?v=dZclM74HzVo (`README.md`).

### 2026-12-26 - 6ac6c44
If writing a character goes silent, its player is told after 20 minutes and gets their turn back. The code is laid out for
reading, every database call names its table, and lint and formatting run on every push, with Convex's own rules on the
backend (`convex/bosses.ts`, `test/purse.test.ts`, `oxlint.config.ts`, `.github/workflows/ci.yml`).

### 2026-12-26 - b863681
Tried 24 typed lines on the writing step, with the right answers fixed first: 11 of 12 real people and famous characters
were refused, all 12 invented ones were made, and every feature asked for was kept. Famous names are now turned down
before anything is written or paid for (`cook/famous.ts`, `convex/trial.ts`, `test/lines/results.json`).

### 2026-12-27 - 78c8339
A player whose character fails is now told why, wherever they are in the game, and gets their line back. "Sound off" holds in
the fight, a picture that fails to load gets three tries, the winning time stops at the last blow, and switching tabs no longer
blurs the picture. Two new tests cover the rescue of a silent piece and the limit on spoken lines (`convex/bosses.ts`,
`convex/speak.ts`, `src/main.ts`, `src/home.tsx`, `test/purse.test.ts`).

### 2026-12-27 - 243dc4f
See how AUNT-O-MATIC 3000 was made, at https://affable-wombat-185.convex.site/?made=php8kmfz: the typed line, a timeline of
every piece at the second it landed, and the pictures, films, voice and noises to look at and play. A Convex query works it out
from the jobs and their files (`convex/bosses.ts`, `src/made.tsx`, `test/purse.test.ts`).

### 2026-12-27 - 1d5a2bb, bb6f959
Every boss now stands on the table with a moving shadow, lit by the lamp, and three slams land on the beat. Winning deals a trophy
card. SPUD HOPPER's defeat no longer brings in two extra potatoes (`src/film.ts`, `src/arena.ts`, `src/main.ts`).

### 2026-12-27 - 8580181
A boss is awake on the front page, one press from a fight, with no login. The page no longer jumps as it loads
(`src/home.tsx`, `src/cut.tsx`).

### 2026-12-27 - 47de7d5
A fight can be paused with Esc, P or the button in the corner, and pauses by itself when you leave the tab. The big shot fills in
three parts as you get past attacks (`src/main.ts`, `src/film.ts`, `src/style.css`).

### 2026-12-27 - cc457e3
Once you have made your character, the front page shows it awake and ready, says each player gets one while this is a trial, and
says who to ask for another (`src/home.tsx`, `src/cut.tsx`).

### 2026-12-27 - a67a202
A character has to be fit for a family game. Rude words are turned down for free, the writer refuses cruelty, gore and real
tragedies as well as real people, and a second reading judges the line and the writing before anything is drawn. Tried on 46
typed lines: 26 of 26 bad ones refused, 19 of 20 good ones made (`cook/rude.ts`, `cook/sheet.ts`, `test/lines/results.json`).
Bosses made by players now have their own section on the front page (`src/home.tsx`).

### 2026-12-27 - 9d9f0ea
A beaten boss now gets back up in the dark. The lamp goes out, its wreck glows red, it pulls itself together, and its bar fills
in front of the player. People who ask for less motion get a plain fade (`src/comeback.ts`, `src/arena.ts`, `src/main.ts`).
Opening films and the table picture are lighter to download (`public/bosses/`, `public/floor.webp`).

### 2026-12-27 - 2d6fdbe
Bosses no longer have a bright line around them. Each edge keeps its own cloth, paper or metal, lit by the room
(`src/film.ts`). On the title screen, pressing a key shows a clear ring around "Tap to start" (`src/title.ts`).

### 2026-12-27 - db3ad52
Every sound of a new boss now comes from Hedra too: seven noises written for that character and a one-minute instrumental
tune, each its own job, so one bad noise is made again alone. Hedra now posts to the game when each job is done, and the
signature is checked against Hedra's key before anything is believed; Convex still looks for itself if a message is lost.
Tried on FIVE O'CLOCK: all eight sounds landed by Hedra's message, the slowest in 9 seconds, for $0.69 (`cook/hedra.ts`,
`convex/make.ts`, `convex/http.ts`, `convex/bosses.ts`, `test/hedra.test.ts`).

### 2026-12-27 - 9154c5d
The fight looks finished. Things that fall now land, lie on the table and fade, instead of shrinking away. One colour grade
ties the painted room, the table and the filmed boss together, the boss shows a faint reflection in the polished table, and
fire sparks cool from white-yellow to red as they die. Each touch can be switched off from the address (`?look=-mirror`),
and a phone that falls behind drops them before the picture gets softer; `#fps` shows the speed. Together they cost about
1 ms a frame (`src/look.ts`, `src/main.ts`, `src/film.ts`, `src/bits.ts`, `src/arena.ts`, `src/rules.ts`).

### 2026-12-27 - 9067868
A new demo video shows the fight as it looks now: https://www.youtube.com/watch?v=XTk_yU9hhpg (`README.md`).
