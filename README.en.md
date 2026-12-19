<h1 align="center">Kitty Rumble · 猫咪大作战</h1>
<p align="center"><a href="README.md">中文</a> · <strong>English</strong></p>
<p align="center">A third-person 3D brawler that lets you study every step, from a cat’s walk to a rooftop reversal.</p>
<p align="center">
  <a href="https://play.taptap.com/p/xzq4v2-mao-mi-da-zuo-zhan"><strong>Play on TapTap</strong></a> ·
  <a href="docs/GAIT.en.md"><strong>Gait study</strong></a> ·
  <a href="https://github.com/Cuimao777/kitty-rumble/releases/download/v1.0.0/kitty-rumble-gait.html">Interactive Gait Lab</a> ·
  <a href="https://github.com/Cuimao777/kitty-rumble/releases/download/v1.0.0/kitty-rumble-en.html">Download in English</a> ·
  <a href="https://github.com/Cuimao777/kitty-rumble/releases/download/v1.0.0/kitty-rumble-30s.mp4">30-second gameplay clip</a> ·
  <a href="docs/ENGINEERING.en.md">Engineering notes</a>
</p>

[![The game’s walking cycle with a marker on each paw and four synchronized height curves](docs/images/stride-en.webp)](docs/GAIT.en.md)

## Which paw lands next?

Follow the mint dot on the left hind paw. As it settles, the orange left forepaw is still reaching forward. **Left hind → left front → right hind → right front** is the sequence we checked in a recorded walk. In play, a 24-bone rig carries that rhythm from a step on level ground to a climb and a swipe.

| Observe a real walk | Drive the game rig | Check the result |
| --- | --- | --- |
| Estimate the delay between the hind and front toes on each side using one overground recording with 28 markers at 120 Hz | Advance phase with horizontal speed. Articulate the wrist, hind leg and spine so diagonal paws come down closer together as the cat speeds up. | Sample 72 paw-height curves to check order, loop closure and low-phase timing |

**Try it yourself.** Open [Gait Lab](https://github.com/Cuimao777/kitty-rumble/releases/download/v1.0.0/kitty-rumble-gait.html). Select **Walk**, click **L hind** and step with the arrow keys. Switch to **Trot** to see the gap between the left front and right hind paws narrow. The animation above and the viewer use the shipped game rig. Research tracks are kept separate.

[Measurements, equations and limits](docs/GAIT.en.md) · [Reproduce the analysis](gait/analyze.py) · [Read the rig](catcity-3d/cats.js) · [Download Blender / FBX clips](https://github.com/Cuimao777/kitty-rumble/releases/download/v1.0.0/kitty-rumble-gaits.zip)

## Five rooftops, six cats

[![A ginger cat and a tuxedo cat meet paw to paw in a close-up from the sparring arena](docs/images/clinch.jpg)](https://play.taptap.com/p/xzq4v2-mao-mi-da-zuo-zhan)

The tuxedo cat in front of you has three fish. Tap to pounce, then keep swiping to wrestle them away. Or sprint past your rival, take the wooden ramp and grab the crowned fish by the water tanks. If anyone follows, bounce a ball of yarn off the wall.

**Kitty Rumble** is a third-person 3D brawler for the browser. Start with five computer-controlled rivals. Another player can take over one of them while you play. You can orbit and zoom the camera with a mouse or touchscreen.

## Play a round

<table>
<tr>
<td width="144" align="center"><a href="https://play.taptap.com/p/xzq4v2-mao-mi-da-zuo-zhan"><img width="123" src="docs/images/taptap.png" alt="Scan to open Kitty Rumble on TapTap Play"></a><br><a href="docs/images/taptap.svg">Enlarge QR</a></td>
<td>
<strong>Phone or desktop</strong>　<a href="https://play.taptap.com/p/xzq4v2-mao-mi-da-zuo-zhan">Open the game</a> and tap a rival or press <kbd>J</kbd>. Your first interaction enables sound.<br><br>
<strong>Rumble</strong>　On TapTap Play hosts with online matchmaking, play immediately. The blue dot marks another player. When they leave, a bot keeps the same position, fish and item. The clock keeps running. No new players join in the last 15 seconds.<br><br>
<strong>Play a friend</strong>　Both players open the TapTap version and select <strong>Friend rooms</strong> from the pause menu. One creates a room and the other enters the full code. Each cat starts with three fish. You have 60 seconds.<br><br>
<strong>Play offline</strong>　Download the <a href="https://github.com/Cuimao777/kitty-rumble/releases/download/v1.0.0/kitty-rumble-en.html">standalone HTML</a> and open it in a recent Chrome or Edge. Solo matches, customization, sparring and replay work offline.
</td>
</tr>
</table>

**Play solo.** Use the host’s **Leave** button or choose **Go solo and pause** in the game menu. Keep your cat and the current round. Automatic matching stays off until you re-enable **Auto-match next Rumble** in the pause menu. Other modes, offline builds and resumed saves stay local.

Friend rooms require TapTap Play real-time support on your device and in your region. Duels are invite-only and keep running when you open the menu.

**Gyro camera.** In the pause or multiplayer menu, set the speed from 0.2× to 3.0× (default 1.0×), then tap **Gyro camera**. Turn the phone left or right in portrait to pan. Tap the crosshair to recenter. **Axis settings** lets you lock pitch or invert either axis. **Reset** restores the default speed and axes. Settings are saved, and motion stays off until you enable it each session. Dragging always works.

TapTap Play supplies its own motion samples. For the standalone page served by `npm start` or built with `npm run build`, use a touch browser with motion sensors in a secure context (HTTPS or localhost) and allow motion access when prompted.

## Screenshots

| Take the high route | Land a hit |
| :--- | :--- |
| [![Third-person view of the opening plaza, fish trail and minimap](docs/images/rooftop-en.jpg)](docs/images/rooftop-en.jpg) | [![Flash, scattered fish and score feedback at the end of a clinch](docs/images/impact-en.jpg)](docs/images/impact-en.jpg) |
| **Choose a coat** | **Review a reversal frame by frame** |
| [![Six coats and a full-body calico preview in My cat](docs/images/studio-en.jpg)](docs/images/studio-en.jpg) | [![Free-camera review of a rolling clinch at quarter speed](docs/images/replay-en.jpg)](docs/images/replay-en.jpg) |

Open an image for the full resolution. The banner uses a close-up camera in the sparring arena. All four screenshots show the playable interface. The video uses scripted inputs and camera moves in the game engine, set to *Neon Paws*.

## How to win

| Solo mode | Time | A move to try |
| --- | ---: | --- |
| Rumble | 90 s | Pick up fish along your route, then pounce on the leader. |
| Gold rush | 75 s | Crowned fish spawn more often. Plan a circuit on the minimap. |
| Refill | 60 s | Your item refills about three seconds after use. Spend it early. |

You can carry one item. **Yarn** ricochets off walls. **Box** blocks a hit and reflects yarn. **Mint** speeds up running and swiping. **Tuna** releases a shock wave when rivals crowd you. Fill all three charge slots to turn your next swipe into a spin.

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Move and sprint | WASD or arrows, hold Shift | Drag on the left, push all the way to sprint |
| Orbit and zoom | Drag, scroll, R to recenter | Drag on the right, pinch to zoom |
| Pounce and counter | Click a rival or press J, repeat during a clinch | Tap a rival or the paw, then keep tapping |
| Jump and escape | Space, then J in the air to dive | Double-arrow button, then the paw to dive |
| Use item | E | Tap the item |
| Pause and mute | P and M | Top-right controls |

**Practice a reversal.** Press P, open **Sparring**, select **Roll** and tap **Get ready**. Press J four times about 0.2 seconds apart before the green bar runs out. Try Space on the next attempt to escape. Select **Slow replay** at 0.25× and orbit the pair to see the hind kicks and reversal.

**Make the cat yours.** Select the top-left portrait to combine six coats, three builds, three ear shapes, three tails and five eye colors. All 810 combinations share the same combat stats. In the pause menu, **Cat sounds** lets you audition 25 recorded calls. **Sound mix** has independent controls for music, effects, vocalizations and the city.

## Local development

Use Node.js 20 or newer. The local server, offline builder and core tests run without installing npm packages.

```sh
git clone https://github.com/Cuimao777/kitty-rumble.git
cd kitty-rumble
npm start
```

Open [the arena](http://127.0.0.1:8794/?lang=en), [sparring](http://127.0.0.1:8794/?lang=en&practice=1) or [the mixer](http://127.0.0.1:8794/?lang=en&mix=1). The server binds to the loopback interface. Set `PORT` to change the port.

| Command | Result |
| --- | --- |
| `npm run build` | Rebuild the referee, both offline games and `kitty-rumble-gait.html` |
| `npm test` | Check gait timing, combat, room parity, localization and documentation links |
| `npm run test:balance` | Simulate 75 matches across three modes, five strategies and five seeds |
| `python tools/archive.py` | Use Python 3.10+ to rebuild, test and package the game with SHA-256 checksums |

The [complete project ZIP](https://github.com/Cuimao777/kitty-rumble/releases/download/v1.0.0/kitty-rumble-v1.0.0.zip) includes both offline games, Gait Lab, web source, runtime assets, documentation and tests. Extract it and open `kitty-rumble-en.html` to play. Saves belong to the current browser or host. Changing devices or origins may give you a different save.

## Engineering choices

- **Consistent combat timing.** The [simulation](catcity-3d/fight.js) runs in fixed 90 Hz steps. Solo matches, sparring and the room referee share combat rules. Rendering runs at the frame rate the device can sustain.
- **One timeline for two cats.** The [clinch system](catcity-3d/wrestle.js) coordinates shoulder contact, a fall, kicks, a possible reversal and release. The [rig](catcity-3d/cats.js) adjusts paw targets against the other cat's pose. Replay reconstructs the exchange so you can choose another angle.
- **Room authority.** Players send controls and appearance choices. The [referee](catcity-3d/room-core.js) computes movement, hits and scores. The host is configured for 20 Hz updates and the client smooths motion between them.

[Read the engineering notes](docs/ENGINEERING.en.md) · [Browse the runtime](catcity-3d) · [Release files and checksums](https://github.com/Cuimao777/kitty-rumble/releases/tag/v1.0.0)

## Scope and credits

This build covers five connected rooftops, solo matches, drop-in play and private duels. An open city, persistent public spaces, co-op quests and a Steam client are outside this release. A paw may still slide or clip through fur during a tight roll.

[Asset credits](catcity-3d/CREDITS.txt) list the Grab3D mesh, Poly Haven materials, CC0 cat recordings and foley, and edited Suno music and impact sounds. The motion is generated by the skeletal animation system. Research motion data, reference footage, audio masters and platform account bindings are excluded. This repository has no blanket open-source license. Check the terms for each asset and obtain permission for code reuse.
