# How a cat takes a step

[Project overview](../README.en.md) · [中文](GAIT.zh-CN.md) · [Interactive Gait Lab](https://github.com/Cuimao777/kitty-rumble/releases/download/v1.0.0/kitty-rumble-gait.html) · [Blender and FBX pack](https://github.com/Cuimao777/kitty-rumble/releases/download/v1.0.0/kitty-rumble-gaits.zip)

[![A walking ginger cat with four color-coded paw markers and synchronized height curves](images/stride-en.webp)](https://github.com/Cuimao777/kitty-rumble/releases/download/v1.0.0/kitty-rumble-gait.html)

Follow the mint dot on the **left hind paw**. As it settles, the orange front paw on the same side is still reaching forward. The blue right hind paw comes down next, then the pink right front paw. In one stride each paw rises and returns once. Watch the gaps between them to see a cautious approach turn into a trot.

This study separates two questions. When does a real cat's toe slow down? When does the game ask a paw to settle? We used a recorded walk as a reference and a check. The browser, animation plates and editable clips use the game's own procedural skeleton. No research marker tracks were retargeted onto the game model.

## Inspect one stride

[![Gait Lab displays live 3D movement, four height curves and three selectable cycles](images/gait-en.jpg)](https://github.com/Cuimao777/kitty-rumble/releases/download/v1.0.0/kitty-rumble-gait.html)

Download [`kitty-rumble-gait.html`](https://github.com/Cuimao777/kitty-rumble/releases/download/v1.0.0/kitty-rumble-gait.html) and open it in Chrome or Edge. Alternatively, run `npm start` in the repository and open [the local viewer](http://127.0.0.1:8794/gait/?lang=en).

1. Choose **Walk** at 0.25× and select **L hind** to pause at the start of the cycle. Filled markers indicate the low target phase. Hollow markers indicate lift. Markers remain visible on the far side of the cat.
2. Drag the plot. Each curve follows one pad's height as computed by the rig. The bars show the low targets and the white line marks the current time. Step with the arrow keys, toggle playback with Space or drag the cat to orbit.
3. Select **L front**, then switch to **Trot**. The time gap on the same side grows. The left forepaw now lands closer in time to the right hind paw. Playback speed changes how long the cycle takes to watch. The normalized timing stays the same.

## Reading the real walk

[Frigon and colleagues](https://doi.org/10.1152/jn.00524.2013) describe the lateral sequence in walking cats, where a hind paw lands before the forepaw on the same side. Their study also considers how speed affects coordination. We looked for that sequence in a separate, individual overground walk.

The recording comes from the [paper and supporting information by Rahmati and colleagues](https://pmc.ncbi.nlm.nih.gov/articles/PMC11737544/), also available from [the publisher](https://doi.org/10.1113/JP287448). The `Markers3D_CL12` sheet covers one cat on one pass, with 28 three-dimensional markers at 120 Hz over 240 samples, about two seconds. It offers no separate tail track, aerial attacks or paired wrestling data.

| Question | Estimate from the example | Game decision |
| --- | --- | --- |
| In what order do the toes slow down? | Left hind → left front → right hind → right front, repeating | Give all four legs a shared cycle with a hind-first order on each side |
| How far apart are the hind paws in time? | Median of 50.60% of a cycle | Keep left and right exactly half a cycle apart |
| How much later does the same-side forepaw settle? | Median of 150 ms, or 21.69% after normalizing each interval | Vary the phase offset with the motion parameter, as detailed below |
| How long is one cycle? | Median of about 0.692 s between consecutive low-speed events of the same hind toe | Advance phase with horizontal speed in play. Use fixed-length loops for inspection. |

**Measurement.** The [analysis script](../gait/analyze.py) uses the forward X coordinate of the four toe markers `LFT`, `RFT`, `LHT` and `RHT`. For each sample it fits a line over that point and four neighbours on either side. The slope estimates forward velocity. When its absolute value stays below 0.10 m/s for ten consecutive samples, the first of those samples is the event. A low-speed interval already in progress at the start is excluded.

For each pair of successive events for one hind paw, call the interval `T` and the delay to the intervening forepaw event on that side `Δt`. Compute `Δt / T` separately for each interval and take the median. Both sides combined yield just three overlapping complete intervals. Thresholds of 0.06, 0.10, 0.15, 0.20 and 0.25 m/s preserve the event order. The median normalized delay ranges from 21.69% to 21.95%.

This is a proxy for when a toe stops travelling forward. It does not determine loading from force plates. The example is too small to generalize across cats. Median times and median ratios are computed separately.

**Reproduce the estimate.** Obtain the [original workbook](https://pmc-oa-opendata.s3.amazonaws.com/PMC11737544.1/TJP-603-447-s001.xlsx) from the research archive subject to its terms. Run the following command with Python 3.10 or newer. The script uses only the standard library and reads a local file. It also accepts a CSV export of that sheet with the original headers.

```sh
python gait/analyze.py /path/to/TJP-603-447-s001.xlsx
```

Research by S. M. Rahmati and colleagues, © 2024 The Authors. The article carries a [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) notice. The event detector, thresholds and summary above are our analysis. The workbook, marker tables and marker-based study scene are excluded from distribution. Confirm permission separately for any commercial reuse of those data or adaptations.

## Driving the game rig

**Travel advances the cycle.** [`fight.js`](../catcity-3d/fight.js) estimates travel from horizontal velocity each simulation step. `walk` advances by 10.64 units per metre. [`cats.js`](../catcity-3d/cats.js) multiplies this by 0.59 for the leg phase. Together they give 6.2776 radians per metre, roughly one stride per metre in steady, unobstructed motion. The estimate precedes collision correction, so a paw can still slide against a wall.

**One phase per paw.** Let `p = cat.move` be the smoothed movement intensity. The sides differ by π radians. Each hind leg leads its same-side front leg by `π × (0.506 + 0.36p)`, a fraction `0.253 + 0.18p` of the cycle. The wrist folds during forelimb lift. The hind leg has its own knee and hock rotation. The spine rises twice and sways once per stride. The `plant` function corrects pad height before the pose is tilted to match the slope.

| Clip | Intensity p | Intervals at 60 Hz | Period | Hind to same-side front | Front to opposite hind |
| --- | ---: | ---: | ---: | ---: | ---: |
| Stalk | 0.48 | 96 | 1.60 s | 33.94% | 16.06% |
| Walk | 0.66 | 48 | 0.80 s | 37.18% | 12.82% |
| Trot | 1.00 | 27 | 0.45 s | 43.30% | 6.70% |

For Walk, the low target begins at 0%, 37.18%, 50% and 87.18% for left hind, left front, right hind and right front. In Trot, the front-to-opposite-hind gap narrows to 6.70%, making the diagonal pairing visible from the chase camera. These are authored in-place cycles from the game's animation library. **37.18% is a game target. The 21.69% estimate describes low-speed events in a particular walk.** Their event definitions and speed conditions differ.

**From walking to wrestling.** In locomotion the gait phase drives the legs. At close range both cats switch to the [clinch clock](../catcity-3d/wrestle.js). The front paws reach for the other cat's shoulders and chest while the hind paws kick in short bursts. Separate movement resumes on release. The [engineering notes](ENGINEERING.en.md) cover contact checks and multiplayer timing.

## Editable clips and tests

[Download the Blender and FBX pack](https://github.com/Cuimao777/kitty-rumble/releases/download/v1.0.0/kitty-rumble-gaits.zip). `KittyRumble-Gaits.blend` opens on Walk. Select `Felis` and choose Idle, Stalk, Walk or Trot in the Action Editor. Each clip has one extra closing key that repeats the starting pose. For example, Walk has keys 1–49 and loops over 1–48. Supply translation from your controller for the in-place FBX. The base mesh is [Grab3D's CC0 tabby](https://grab3d.com/models/animals/cat/).

The [viewer](../gait/stride.js) and [motion plate renderer](../tools/film-gait.cjs) call the game's `Paw.rig`. For seamless display, the secondary clock for breathing, ear and tail motion eases forward and back. The plot samples 240 intervals per cycle. A separate test uses 480 intervals. Neither check requires the research workbook.

```sh
npm run build
node tools/verify-gait.cjs
```

The [gait test](../tools/verify-gait.cjs) exercises three clips, six coats and four paw pads. Each height curve must enter the lowest 5% of its own range once per cycle. The starting and ending bone matrices must agree. All 72 curves passed in this build. The largest deviation between the sampled low-phase onset and its programmed target was 0.722 percentage points. This tests internal animation consistency.

Set up Chromium and Playwright as described in [the engineering notes](ENGINEERING.en.md). Run `npm run test:gait` to check the offline viewer. With FFmpeg and `libwebp_anim` installed, `npm run media:gait` regenerates the bilingual stills and motion plates.
