# Kitty Rumble · Engineering notes

[English overview](../README.en.md) · [Gait study and clips](GAIT.en.md) · [中文](ENGINEERING.zh-CN.md) · [Play on TapTap](https://play.taptap.com/p/xzq4v2-mao-mi-da-zuo-zhan)

The design started with one question. When the cats lock paws, what can the player still do? A clinch is a short encounter you can interrupt, reverse and replay. Solo play, sparring and friend rooms share the contact rules. A developer can rehearse a move locally and then test how it reaches each player.

## From input to screen

```mermaid
flowchart TD
    Input["Keyboard, pointer and touch"] --> Client["main.js · Input and modes"]
    Client --> Solo["Solo and sparring"]
    Client --> Room["rooms.js · Multiplayer"]
    Solo --> Rules["world.js · fight.js · wrestle.js<br/>90 Hz fixed step"]
    Rules --> Local["Local state and events"]
    Rules -->|Shared at build time| Ref["room-core.js → dev/referee.mjs"]
    Room -->|Controls and appearance| Ref
    Ref -->|20 Hz views and events| Room
    Local --> View["Presentation"]
    Room --> View
    View --> Skin["cats.js · render.js<br/>Skeletons and WebGL 2"]
    View --> Feedback["effects.js · hud.js · audio.js<br/>Effects, UI and Web Audio"]
```

The [entry page](../catcity-3d/index.html) loads scripts in dependency order. They share a small `Paw` namespace. The [simulation](../catcity-3d/fight.js) relies on inputs, the map, a seed and elapsed time. Keeping DOM and audio calls outside it lets the browser, Node.js tests and the room referee run the same rules.

The [main loop](../catcity-3d/main.js) accumulates elapsed time and advances the simulation in 1/90-second increments. It accepts at most 110 ms per frame and processes up to 12 steps to bound catch-up work after a stall. Display frame rate depends on the device. To get the first playable frame on screen quickly, the renderer starts with `cat-light.bin` and upgrades asynchronously to `cat.bin`. Both meshes use the same skeleton.

## Anatomy of a reversal

| A clinch in a live match | The same rig in the editor |
| --- | --- |
| [![Two cats on their sides with a choice to press or escape](images/tussle-en.jpg)](images/tussle-en.jpg) | [![A calico face with eye color choices](images/portrait-en.jpg)](images/portrait-en.jpg) |

1. **Make contact.** When an ordinary swipe connects, [`link`](../catcity-3d/wrestle.js) checks that both cats are grounded, between 0.39 and 1.237 metres apart, on sufficiently flat terrain and free of incompatible shield or cooldown states. Near an edge or a steep ramp the attack can fall back to a regular hit.
2. **Share a timeline.** Both cats use a common centre, direction, starting distance, roll sign and clock. Each of three rhythms has ten contact beats with deliberate pauses between kicks. A `scrap` event marks each beat. Heavier beats get stronger audiovisual feedback.
3. **Keep the outcome open.** The windows below govern player input. In a duel, the cat with more valid presses wins. The initiator wins a tie. Each seat can buffer one fresh press so a burst of inputs cannot count as several attacks in the same frame.
4. **Separate and score.** A normal clinch ends at roughly 1.825 seconds. The victor lands a heavy hit, takes available fish from the rival and earns a hit bonus. An escape separates the pair early and skips the pin reward.

| Time from contact | Rule |
| --- | --- |
| First 1.170 s | Spend a held box to counter. In a duel this adds four pressure points. |
| First 1.229 s | Swipes add pressure. The minimum interval is 135 ms per seat in a duel and 119 ms in solo play. |
| First 1.290 s | Request an escape. Actual separation can begin after 0.28 s. |

**How do the paws stay in contact?** [`cats.js`](../catcity-3d/cats.js) builds matrices for 24 bones per cat. Spheres approximate the chest and abdomen to limit overlap. A two-link inverse kinematics solve guides each front paw, with an elbow direction to prevent unnatural bending. During a roll, the skinned body and limbs provide the support height. The tail and ears receive special handling so a bent ear cannot lift the entire cat. Appearance changes the pose on screen. The simulation decides hits and scores.

**Why can the camera move during replay?** [`studio.js`](../catcity-3d/studio.js) reconstructs a single exchange from the cats' appearance, motion variant, roll direction, distance, timing of presses and result. You can orbit the pair and step by 1/60 second. Only the latest exchange lives in page memory. Slow motion is muted and the replay omits other cats and their paths across the arena.

## Why build a separate room referee?

[`world.js`](../catcity-3d/world.js) defines five roofs, nine ramps, obstacles and pickup locations. [`mesh.js`](../catcity-3d/mesh.js) uses the same map as the collision, line-of-sight and navigation code.

The [room builder](../tools/build-room.cjs) precomputes a 22 × 19 obstacle grid and a 61 × 52 navigation graph so rooms start quickly and bots follow the same routes. Edit the source modules and run `npm run build` to regenerate the [referee](../catcity-3d/dev/referee.mjs).

The demo runs locally. A `fresh` takeover starts a playable round or restores an existing save locally. Only a new foreground Rumble auto-matches. The default public queue hosts six cats and up to two players. Quick duels use a separate `duel` queue. The opener starts immediately. A newcomer takes a nearby grounded bot out of combat. Inherited fish are excluded from personal records. During a short disconnect a bot plays while the seat stays reserved. Leaving releases the seat. New arrivals stop in the last 15 seconds.

- The [client](../catcity-3d/rooms.js) sends an increasing sequence number, movement, yaw, aim, boost, buttons and appearance. A room code is only needed to join.
- The [referee](../catcity-3d/room-core.js) validates integer ranges, ignores stale sequences and resolves movement, items, clinches and scores at a fixed step. After 378 ms without fresh input it clears movement and the pending button mask.
- The host is configured to send 20 updates per second. Ordinary motion is smoothed between views. During a clinch, the client advances one shared pose clock up to 57 ms beyond the newest state so the paws stay aligned. Serial numbers deduplicate sound and effect events.
- TapTap Play runs the referee for drop-in Rumbles, private rooms and quick matches. Nearby play relays controls and views through the SDK's `nearby` channel with the room creator running the same rules. Local preview also relays frames between windows. For a local quick match the two windows elect one to run the referee. Static and offline builds support solo play.
- The [gyro camera](../catcity-3d/gyro.js) integrates screen-aligned angular rates using the host's sample timestamps. Raw samples stay on the device. Menus, backgrounding and demo handback stop the subscription.

## Making room for a hit in the mix

[`audio.js`](../catcity-3d/audio.js) decodes four banks for music, effects, cat calls and city ambience. Seventeen recordings supply 25 cat clips. A separate set of 77 slices covers actions and foley. Panning follows the camera. Hits, blocks and kicks drive the mix, [visual effects](../catcity-3d/effects.js) and haptic feedback from the same combat events.

*Neon Paws* changes musical phrases as the player stalks, gives chase and enters the final stretch. With about 15 seconds left, the scheduler aligns the finale to a downbeat. Heavy hits briefly duck the score to make the paw strike and cat call audible. The first interaction unlocks browser audio. The host mute setting takes priority.

## Changing the game

| Change | Start here | Regression to check |
| --- | --- | --- |
| Item or attack | [fight.js](../catcity-3d/fight.js), [room-core.js](../catcity-3d/room-core.js) | Exercise both seats. Save, transmit and reconstruct new state fields. |
| Roof or ramp | [world.js](../catcity-3d/world.js), [mesh.js](../catcity-3d/mesh.js) | Check floor height, sight lines, camera obstruction and bot routes. Revisit the referee grid if bounds change. |
| Coat or build | [cats.js](../catcity-3d/cats.js), [studio.js](../catcity-3d/studio.js) | Check appearance encoding, room input limits, old saves and contact during rolls. |
| UI copy | [Chinese](../catcity-3d/locales/zh-CN.json), [English](../catcity-3d/locales/en.json) | Keep keys aligned and match Chinese metadata to [game.json](../catcity-3d/game.json). |

### Core checks

```sh
npm run build
npm test
npm run test:balance
python tools/archive.py
```

- [Game tests](../tools/verify-game.cjs) cover 1,332 paired poses, 36 ramp poses, 810 appearances and restoring a save mid-clinch. The [strategy simulation](../tools/balance.cjs) measures scores and position anomalies across five scripted policies. Human playtesting is still needed for balance.
- [Referee tests](../tools/verify-room.mjs) compare the original rules with the generated bundle frame by frame. They cover pressure from both seats, an escape, a full Rumble, late join, reconnect, replacing the opener and the final cutoff.
- The [offline builder](../tools/pack.cjs) inlines scripts, CSS, meshes, textures, audio and both locale tables. The [viewer builder](../tools/build-gait.cjs) embeds just the assets needed for the rig and scene. The [packager](../tools/archive.py) uses an explicit file list and checks every ZIP member against its input. `dist/SHA256SUMS` covers the project ZIP, three HTML files and any clip or animation pack already in the output folder.
- Saves use the browser or TapTap host, with the existing `city.paws.3` key and version 3 match format. If fields or pickup counts change, add migration and restore coverage for [`Match.resume`](../catcity-3d/fight.js).

### Optional browser and Blender checks

```sh
npm ci
npx playwright-core install chromium
npm run test:browser
npm run screenshots
```

If Chrome or Chromium is already installed, set `XD_QUALITY_BROWSER` to its absolute executable path and skip the browser download. `XD_QUALITY_PLAYWRIGHT` can point to an existing `playwright-core` module directory. The [browser test](../tools/verify-audio.cjs) uses an isolated offline profile to check decoding, mixing, mute, spatial cues and a full 60-second round. The [screenshot tool](../tools/screenshots.cjs) exposes camera and timing controls only in a disposable copy. To reproduce the 30-second clip, install FFmpeg with libx264 and a Chinese font, build the game and run `node tools/mix-reel.cjs`.

```sh
node tools/verify-game.cjs --measure
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/verify-contact.py
```

The [contact test](../tools/verify-contact.py) uses Blender 5.2's BVH to measure front paws against the opposing mesh for the default pair. It samples frames 18 through 96 of each sequence, or 948 frames. A pad is near if its absolute centre distance is under 46 mm or the absolute value of its 15th-percentile signed distance is under 24 mm. At least one pad was near in 948 frames and two in 946. Of 3,792 pad samples, 69 were flagged for possible clipping in `.taptap-dev/contact/summary.json`. Concave surfaces and open edges can affect signed distances. Use the flags to select frames for visual review.

### Release scope

The [TapTap Play creation guide](https://play.taptap.com/create/) covers the official preview. The deployment root is `catcity-3d/`. Its `game.json` declares two-player rooms and demo takeover. The repository and ZIP exclude local publishing bindings, accounts, research material and audio masters. [Asset credits](../catcity-3d/CREDITS.txt) ship with the runtime.

Community snapshot `d37518330c24cffe817a` passed the platform and multiplayer checks. Five viewport sizes were simulated in a browser. Multiplayer coverage includes two local windows and referee parity. A complete cross-network match on two physical phones remains untested.
