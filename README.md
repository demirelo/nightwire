# Nightwire

Six choices. One minute. Match a stranger live or leave a tape for a friend. You can play without an account.

[Play Nightwire](https://nightwire-fm.demirelo.chatgpt.site/) · [Try the Still Awake tape](https://nightwire-fm.demirelo.chatgpt.site/#NW-B7J6~Nightwire) · [Make a tape](https://nightwire-fm.demirelo.chatgpt.site/#make)

[![A Nightwire cassette floats above a city at sunset.](public/nightwire.png)](https://nightwire-fm.demirelo.chatgpt.site/)

## Leave a tape

Open [Make a tape](https://nightwire-fm.demirelo.chatgpt.site/#make). Pick a story and make six choices at your own pace. Add a nickname if you like. Share the invite with a friend, or give them the short code. Each link carries the choices and optional nickname. The code carries only the choices and the story. Anyone who receives either can replay the tape.

Your friend starts one 60-second clock. They see each answer as soon as they guess. Four correct guesses unlock a secret mix. They can select a numbered guess, save a card, share the result, or make a reply. Nightwire does not send results automatically.

## Play live

Two players have one minute to find out if they think alike. Both get the same six choices. Each round gives them seven seconds to choose, then three seconds to see each other’s answers. Each pair of answers adds a note to their track. Four matches unlock a second arrangement. Both players must agree to an encore within 20 seconds.

## Start a local game

Use Node.js 22.13 or later. From the project folder, run the following commands. Run each database migration once for a new local database.

```sh
npm run install:ci
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_windy_skullbuster.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_busy_lucky_pierre.sql
npm run dev -- --port 5296
```

Open http://127.0.0.1:5296/ in two separate browser windows. Select **Find someone** in both, or select **Invite a friend** in one and **Enter code** in the other. Keep the waiting page visible. The game starts after a three-second countdown.

## Run the checks

Run `npm test` after installing dependencies. It needs no server and takes about two seconds. Run `npm run lint` and `npm run typecheck` before you commit.

- Run `node check-tapes.cjs` after installing dependencies to test all 320 friend tapes and compatibility with the older codes.
- Run `node check-live.mjs` with the local server on port 5296. It creates temporary local rooms and checks simultaneous joins, hidden choices, timing, rematches and exits. It takes just over one minute. `npm test` runs the same check against an in-memory database and skips the waits.
- `tests/server.test.cjs` checks expired rooms, matching, refused requests and the broadcast board. `tests/in-process.cjs` holds the test database and clock.

## Play without a server

Run `npm run install:ci` and `node offline.cjs` to create `Nightwire.html`. Open it in a browser with JavaScript enabled.

Use **Enter code** to try the friend tape `NW-1QD3` or the recording `FM-58UG`. You can share a short code with anyone who has the portable copy. Invite links open the public game. The portable copy also includes the music relay. Live pairing and the shared broadcast board need a server.

## Where to edit

- `app/friends.tsx` runs friend tapes. `app/friendStories.ts` contains their five stories. Keep each story, question and choice in its current position to preserve old links. `app/friendCode.ts` encodes the answers and checks codes. `app/friendArt.ts` draws the share cards.
- `app/questions.ts` contains the stories. Preserve the order of existing stories and choices so codes keep their meaning.
- `app/encounter.tsx`, `app/useRoom.ts` and `app/api/live/route.ts` run the two-player game.
- `app/game.tsx` runs the music relay. `app/city.ts` draws the skyline. `app/audio.ts` generates the sounds.
- [Framework notes](FRAMEWORK.md) cover the vinext starter and Cloudflare bindings. The local game uses its own D1 database.
