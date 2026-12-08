# Boba Tower — Online Multiplayer

This replaces the local rivalry button with private online 1v1 rooms. Solo and practice remain available without a server.

Date Night is selected by default. The menu shows a compact selected-mode Play card above Date Night, Online, Puzzle and Survival selectors. Tutorial and Practice share one tile, with Postcards beside them. The Date Night subtitle is Versus A.I. The full illustrated background continues behind the controls; desktop and landscape have no tinted control-panel overlay. Tutorial has seven steps and distinguishes dragging to position from precise nudge taps.

Puzzle mode includes 12 original challenges with shaped masonry foundations, distinct scenery, a finite shuffled piece pool, and a laser ceiling. Difficulty scales from six mixed pieces to sixteen. Orders are selected from 87 sequences with verified physical solutions (five to eight per puzzle). Every piece must stay on the foundation; losing any piece fails the attempt. Keep the completed structure stable for two seconds to clear it. Hold is available, and later puzzles provide Sticky Rice. Puzzle clears are saved separately from country records.

Survival has three stages with distinct paintings: Stormglass Sanctuary (66 bricks), Moonforge Tempest (78), and Aurora Citadel (90). Platforms narrow and wind grows stronger between stages. Keep the required bricks standing for three seconds to win. Each fallen brick costs one of three hearts, including simultaneous losses. There is no healing or magic. Wind grows with tower height; centered support absorbs mild wind while exposed, unbalanced bricks can move. Hold and Slap remain available. There is no overall match timer.

Choose Tower Race, Puzzle, or Survival before starting Versus CPU or creating an online room. CPU modes work offline. Online opponents share the same rules, seed, puzzle layout and piece order; Puzzle rounds advance through the selected progression. Both players confirm rematches. Client/server protocol is version 6: publish the game and room server together.

The illustrated home uses 31 country paintings with matching mode icons and flag details. The new rounded bear/panda mascots wear simple country-inspired outfits with vector flag patches, cached facial expressions, subtle idle motion, and reduced-motion support. Each country also has an optimized painted gameplay background. Landmarks scroll out of view as the camera climbs. Each of the 12 Puzzle stages and three Survival stages uses matching menu and gameplay artwork. Moving clouds and restrained bright stars continue above the landmarks as the camera climbs. Corner nudge controls are icon-only, 44px wide, with directional motion feedback. Puzzle includes the same drop-width guide as Tower Race.

Keep the `outputs/assets` folder beside the downloaded HTML files. The deploy script copies the 87 current optimized WebP assets to the hosted assets directory. Paintings load for the selected country; the game does not download all images before starting. The original vector scenery provides a fallback if an image is unavailable. Landing dust and water reflections remain decorative and do not change physics.

Live game: [Boba Tower Online](https://boba-tower-online.mochi-boba-online.workers.dev). The deployed game and room server passed a real Edge match check on mobile and desktop, plus two-client HTTP/WebSocket checks for spells, reconnects, results, and rematches.

## Publish the game and room server together

Use a free Cloudflare account and Node.js 22 or newer with npm. No database service, custom domain, paid plan, or player account is required.

From this `online` directory:

```powershell
npm install
npx wrangler login
npm run deploy
```

The deploy command validates and prepares the three current game HTML entry points and their manifest-listed artwork from `work/current-release/online/public`, creates a SQLite-backed Durable Object namespace, and serves the game and `/api/rooms` from one `workers.dev` address. Open the printed HTTPS address on both devices. Select **Online Multiplayer**, create a room, copy or share the invite, and both select **Ready**. **Share invite** opens the device’s native share menu where supported. **Copy invite** copies the same link for pasting into any chat. Browsers without native sharing show a selectable link instead.

Your existing Netlify address is not modified by these commands. If you want to keep Netlify for the game frontend, deploy this server first, then build the frontend with `BOBA_ONLINE_ORIGIN` set to the returned HTTPS origin. The room server permits cross-origin browser requests. The standalone downloaded HTML cannot provide online hosting by itself.

## Local preview

```powershell
npm run dev
```

Wrangler prints a local address. To test from a phone on the same Wi-Fi, use your computer's LAN IP and Wrangler's printed port, and allow the local development server through the firewall. Public play uses the deployed HTTPS address.

## Match behavior

- Two authenticated room seats, with a six-character invite code. Third players are rejected.
- Best-of-three sets: first to two wins, a host-selected first country and random, nonrepeating countries for later rounds, and a shared three-second countdown with identical seeded seven-piece bags. A new set keeps the host’s first country and reshuffles later rounds. Solo retains the normal country order.
- Each client controls and simulates its own tower. A compact live view shows the opponent, hearts, height, and next brick. Hide it using **Friend's tower**.
- Multiplayer Tea stops appear every 100 cm: attack, helpful, attack, repeating. The first attack arrives at 100 cm; level one offers three attack stops instead of one. Solo keeps helpful stops every 150 cm.
- All 19 spells are available in online Tower Race. Puzzle only supplies its specified Sticky Rice uses; Survival has no spells. Boba Shield is online-only: activate it from a helpful Tea slot to block one attack, including a combo or finish interruption. Shield use and blocking are server-owned; shields do not stack and reset each round. Blue and pink rewards use separate shuffled decks that continue across rounds, avoiding repeats until the eligible deck is exhausted. Newly eligible catch-up spells join the deck immediately. Dim Sum Delivery, Spicy Combo Meal, and Panic Buffet remain trailing-only.
- Pink Tea sends attacks over the server, with an illustrated flight and a borderless cartoon pop at the affected brick. Acknowledgements prevent losing the item if the target brick has already changed. Regular spells, Hold, grid ticks, and physics stay on the local device.
- Both players see the three-second finish hold. A dark Tea can reset an opponent’s hold, even if they have no falling brick. The server resolves pending last-chance attacks before awarding a height win.
- Reactions include Nice stack, Oops, Sorry, and an angry Boba face. A server-enforced three-second cooldown prevents spam.
- When either tower reaches 80%, both players enter Final Showdown together: a shared banner and musical sting announce the existing faster descent. Weather stays cosmetic.
- A completed set shows a dancing winner and a large **Another date?** button; both players still confirm before the next set starts.
- Each round has a result table with maximum height, fallen bricks, spells used, and active play time. The final set summary totals the rounds and awards titles such as Perfect Balance and Certified Menace. Pauses and countdowns do not inflate play time.
- The server announces the first completed height hold or loss of all hearts. Advancing rounds and starting another set both require both players to be ready.
- A brief disconnection or backgrounded game pauses both towers for up to 20 seconds. A reconnect retains the current tower. If only one player fails to return, that player forfeits. Selecting **Leave match** forfeits immediately; closing or suspending an active game uses the same reconnect grace period.
- Waiting rooms survive app switches and reconnect without the active-match 20-second limit. The current tab saves its lobby session so a browser reload can return to the same room. An active tower still lives in memory; refreshing during a match does not restore it. Rooms expire after 24 hours.
- This version is intended for casual friend matches. The server validates messages, membership, cast inventory, timing, and outcomes, but clients report their own physics and scores; it is not a cheat-resistant ranked system.

## Free usage

Client snapshots are batched at 10 per second per player, independently of the 120 Hz physics loop. Game state snapshots are not written to the database on every frame. The server uses Cloudflare's WebSocket Hibernation API and stores only room lifecycle/cast metadata.

Free hosting has shared account quotas; unlimited public traffic is not guaranteed. No paid plan is enabled by this package. See [Cloudflare Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/) and [WebSocket hibernation](https://developers.cloudflare.com/durable-objects/best-practices/websockets/).

## Source and verification

`worker.mjs` adapts Cloudflare HTTP, WebSocket, and alarm events. `room.mjs` owns the room protocol. `prepare.mjs` copies the current game assets from `../outputs`.

In the original development workspace, `node work/build-towers.cjs` builds the standalone game. Server checks run with `node work/check-online-server.mjs`. Two-client checks and Edge browser checks can target a running Wrangler instance by setting `ONLINE_QA_URL=http://127.0.0.1:8787` before running `work/check-online-clients.mjs` and `work/check-online-browser.mjs`.

No Cloudflare login credentials or tokens belong in this package. Wrangler login opens Cloudflare's own authorization page.

- Attack visuals form one sequence: an illustrated token pops above the rival preview, flies to the active brick, then reveals the spell-name impact. Reduced motion shows a stationary warning during the same wind-up. Each of the 19 spells has a quiet original signature; sent spells are quieter, received spells add a soft attention cue, and all respect effects volume/mute.
- Portrait phones keep a smaller water margin below the center island. Mochi and Boba stand on raised, water-trimmed pillars; physics and the safe loss plane stay unchanged.

## Gameplay rules

New rooms use protocol 4. The host chooses Quick (600 cm), Standard (700 cm), or Long (1,000 cm). Goal, roof width, normal speed and 3-second finish hold stay fixed across the set; later countries change the art, music and costumes. A successful attack gives its target one second of protection. Attempts during recovery retain the item. Existing pre-update rooms retain their saved rules.

One collapse groups landed-brick heart penalties for one second; actual fallen-brick statistics still count every piece. Two Tea slots have one reserve reward, which fills the next free slot or can replace a chosen slot. Trailing players can receive up to two comeback rewards, at least 40 seconds apart. Catch-up spells have smaller effects while ahead. Optional postcard stamps reward roof hooks, twelve clean placements, and wins without casting Frozen Mochi. The 31 monument foundations use the original clear terrace collider, with no extra top blocks.

Attacks have a 0.72-second wind-up before impact; landing in time dodges the spell and preserves the sender’s item. Timed effects display small duration rings. A loss offers a render-only replay of the last six seconds. All 31 monuments have larger country-specific silhouettes and palettes, with unchanged flat roof collision geometry. In-game tip strips are hidden; instructions remain in Guide.


The shared painted mascot rig now serves all modes, with country flag outfits, 12 Puzzle wardrobes, three Survival wardrobes and the Cloud Conservatory Tutorial outfit. Country dialogue can follow destinations or remain in one selected language; preferences are saved locally. Vietnam uses Huế Citadel (Ngọ Môn), with matching menu and gameplay art. Theme names sit below the characters, Survival uses a settled pose, and the Date Night match picker has centered previous/next buttons.
