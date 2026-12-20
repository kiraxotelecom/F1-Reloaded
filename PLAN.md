# F1 Reloaded – Build Plan

## Context
F1 Reloaded is a private browser game (three.js 0.160, no build step) for two F1 fans to play on their phones. Today it is one 294-line `index.html`: a made-up spline track, 1 player and 1 AI, the RB22 glb (3.6 MB, ~77k tris), tilt steering, BRK/GAS buttons, a canvas HUD and Settings › About. It is served over LAN HTTPS by `serve.py` (port 8443). The target look and features are Monoposto (menus, quali timing tower, cockpit HUD, setup and tyre screen) and the official F1 game (chase cam, sector box, ERS/gear/speed panel). Each phase below ends in something playable on a phone.

**Fixed for all phases:** plain ES modules plus importmap, no bundler. World units are **metres** (the current code is about 10 units/m). Physics runs at a fixed 120 Hz, rendering at rAF. Saves use versioned localStorage keys (`f1r.cfg`, `f1r.profile`, `f1r.career`). Every asset is credited in About. Raw sources stay in the gitignored `assets/src/` and get deleted after export (disk is 93% full).

---

## Phase 0: Module split (no new features)
Move the current game out of `index.html` into modules under `src/`, keeping today's behaviour:
```
index.html          shell: canvas, UI root, importmap
src/main.js         boot, loop (fixed-step accumulator), screen router
src/state.js        game/session state machine, save/load (localStorage)
src/input.js        tilt (devicemotion code + calibration), buttons, keyboard
src/physics.js      car model (from stepCar), collisions
src/ai.js           AI driver (from aiControl)
src/track/track.js  centreline → sampled pts/curvature/normals, mesh builder (from ribbon())
src/track/data/     one JSON per circuit
src/cars.js         GLTF loading, livery tinting, LOD, wheel/wing nodes
src/render.js       renderer, scene, lights, cameras
src/hud.js          HUD (canvas 2D now, DOM later where cheaper)
src/ui/             menus (DOM + CSS), settings, about
src/data/           teams.js, drivers.js, tracks.js, tyres.js
```
**Milestone:** the game plays exactly as now, in metres, at a fixed timestep. An FPS/draw-call/tri overlay (`?debug`) is added and used to check the budget in every later phase.

## Phase 1: Real track (Suzuka first)
- **Centrelines:** TUMFTM `racetrack-database` (LGPL-3.0, x/y plus left and right width) covers Suzuka, Spa, Silverstone, Monza, Sakhir, Austin, Melbourne, Yas Marina, Zandvoort and Budapest. Marina Bay gets traced from OpenStreetMap raceway ways (ODbL). Converter: `tools/track2json.py` resamples to 5 m steps and adds hand-keyed elevation (Eau Rouge, Suzuka's crossover bridge, COTA T1), plus sector splits, pit lane, grid slots and DRS zones.
- **Mesh:** a chunked ribbon (about 200 m per chunk, frustum-culled) with asphalt, kerbs at corners from curvature, white lines, run-off (gravel or tarmac per JSON flag), and instanced barriers, catch fence, grandstands, gantry and simple trees. The Suzuka bridge needs real height separation, and physics needs a 3D "nearest segment" so the car follows the right layer.
- **Track switching from the start:** `src/data/tracks.js` is the registry of all 11 circuits (id, name, country/flag, length, default laps, calendar order). `loadTrack(id)` and `unloadTrack()` build and dispose the whole track scene (geometry, materials, textures), so Quick Race can load any circuit and Championship/GP weekend load the circuit of the current round. Tracks are fetched only when picked, never all at once.
- Tyler_Dave's track models are visual reference only.

**Milestone:** 1 player plus 1 AI lap Suzuka at realistic speed, with a minimap and S1/S2/S3 timing, and a temporary track picker (`?track=spa`) switches circuits without a page reload.

## Phase 2: Car asset pipeline
- On "check downloads": move each Sketchfab zip from `~/Downloads` into `assets/src/cars/<team>/`, unzip it and check the licence (CC BY) and author for About.
- `tools/blender_split.py` (`/Applications/Blender.app/Contents/MacOS/Blender -b --python`) normalises scale and axes (nose +Z, 5.6 m long) and splits nodes into `body`, `wheel_FL/FR/RL/RR` (with pivots at hub centres), `wing_front` and `wing_rear`, plus livery material names (`paint_primary`/`paint_secondary`). It exports LOD0 (about 40k tris) and LOD1 (about 8k tris, `--simplify-ratio` tuned per car).
- Then `npx @gltf-transform/cli@4 optimize --compress quantize --texture-compress webp --texture-size 1024 --simplify-ratio 0.25` (512 px textures for LOD1). There is one shared **LOD2 impostor car** (about 1.5k tris, tinted per team) for distant AI.
- Teams: Red Bull RB22 (have), Mercedes W17, Ferrari SF-26, McLaren MCL40, Aston AMR26, Williams FW48, Haas VF-26, Audi R26, Cadillac MAC-26, Racing Bulls (ktototam9). Alpine is a repaint of a base car. Wheels spin and steer, and wings detach.

- **As built:** `tools/build_cars.sh` runs `blender_split.py`, then gltf-transform to make `assets/cars/<team>_hi.glb` (your own car, about 3–4 MB). It then runs `blender_lod.py`, which bakes all materials into one 1024 atlas, and gltf-transform to make `assets/cars/<team>.glb` (AI cars, about 0.7 MB, LOD1 of about 14k triangles plus a `lod2` node of about 2k triangles used beyond 55 m). Williams is a blue-tinted W17, McLaren uses the 2025 MCL39, and Alpine uses the 2023 A523. `?grid=N` runs an N-car race.

**Milestone:** all 11 liveries load, LOD switching works, wheels spin and steer.

## Phase 3: Full grid and AI
- `src/data/drivers.js` has 22 AI drivers (exact names, 3-letter codes, team) plus 2 humans: **KIR** and **P2** (name, code, number and colours set in the menu). Race numbers: VER 3, HAD 6, LAW 30, LIN 41, RUS 63, ANT 12, LEC 16, HAM 44, NOR 4, PIA 81, ALO 14, STR 18, GAS 10, COL 43, ALB 23, SAI 55, OCO 31, BEA 87, HUL 27, BOR 5, PER 11, BOT 77. AI stats: `pace` (0.90–1.00), `racecraft`, `aggression`, `consistency`, `wet`. Max and the McLaren pair sit at the top, rookies lower; all ratings are editable in one table.
- AI follows a racing line computed per track (a min-curvature offset on the centreline, cached in the JSON) and a speed profile from curvature and grip. There are lane offsets for overtaking (it picks the inside line before braking zones when within about 0.5 s and has a pace advantage), defending (one move), blue flags, and collision avoidance (looks ahead at cars within ±40 m and brakes or offsets). Mistakes are scaled by consistency, and pace is scaled by pace × tyre × fuel × damage.
- Car-to-car collisions become oriented-box overlap with an impulse (replacing today's circle push), with a spatial grid so 24 cars stay cheap.

- **As built:** cars have team power (`pw`) and downforce (`gr`) in `teams.js`. Drivers have `skill`, `aggr` and `cons` in `drivers.js`, which set their own line, pace variation and late-braking mistakes. Cars use the slipstream, plus overtake mode (+10% power within 1 s). The AI passes on the side with room, preferring the inside of the next corner. It follows at a speed-based gap when blocked, gives a 3 m lane when side by side (the car further back yields at the track edge) and defends once per straight. Collisions use a 5.3 × 1.95 m box. A headless 22-car test at Suzuka gave a realistic finishing order and only light contacts, mostly in slow corners.

**Milestone:** a 24-car standing-start race at Suzuka holds ≥30 fps on the phone, the AI overtakes and the field spreads realistically.

## Phase 4: Menus (Monoposto style)
DOM screens with the Monoposto look: a dark carbon background, red angled title tabs, red CONTINUE button, ‹ › arrows and a back button.
1. **Main menu:** Quick Race · Grand Prix · Championship · Free Practice · Settings · (later) 2-Player.
2. **Driver:** name, helmet colour and suit colour, with a simple 3D helmet and suit preview. Saved per human slot.
3. **Team/car:** a rotating 3D car on a turntable using LOD0 and the team's name tab.
4. **Car setup:** sliders for wings (speed↔grip), brake balance (front↔rear) and aero balance (front↔rear), a track-condition banner, and tyre cards for Soft/Mid/Hard/Inter/Wet with set counts.
5. **Track select:** the 11 circuits with a minimap, length and laps.

**Milestone:** go from the main menu through driver, car, setup and track into a race, and back.

## Phase 4b: Menu design pass (PC first)
Our own design, using the players' reference screens as the quality bar (dark glass panels, red highlight on the selection, big 3D hero).
1. **Garage backdrop:** a 3D pit garage or photo backdrop (Envato) behind the driver, car and podium, plus an HDRI environment for real reflections.
2. **One card system:** shared styles for driver, team, circuit and tyre cards (number, team colour, logo, rating); hover/selected states and smooth transitions between screens.
3. **Main menu hero:** the player's car and helmet-on driver in the garage; a "continue" card for the last car and track.
4. **Driver and team screens:** driver and car together on the turntable (like a livery showroom), rotate and zoom with the mouse, Teams / Drivers tabs.
5. **Circuit and setup screens:** a large lit track map with sectors and corner names, a weather/time panel, setup presets and tyre detail.
6. **Results:** podium camera move, full classification table and race rewards panel.
7. **Polish:** menu sounds and music, keyboard and gamepad navigation, 1080p/1440p layouts.

**Milestone:** every screen reads at a glance on a laptop, and each one has the 3D scene behind it.

## Phase 4c: Driver roster (after the v2 hero driver is approved)
The v2 driver (`assets/drivers/driver_v2.glb` + `helmet_v2.glb`, built by `tools/driver_v2/`) is the template.
1. **Game loader:** load v2 in the menus/podium, attach the helmet to `Socket_HelmetHand` / `Socket_HelmetHead`, recolour suit, gloves, boots and helmet from `assets/drivers/v2_livery/*_mask.png`, swap team name/logo decal textures.
2. **Per-driver faces:** batch the `tools/driver_v2` scripts with per-driver parameters (MPFB phenotype and ethnicity mix, skin, hair style/colour, eye colour, stubble), exporting one head GLB per driver on the shared skeleton and kit.
3. **Portraits:** pre-rendered Blender headshots for the driver cards.
4. **Animation:** victory clips (trophy lift, fist pump, champagne) on the shared skeleton plus the ARKit face morphs; pit-crew and grid engineers reuse the body and rig with a crew uniform.

## Phase 4d: Driver look pass (after the menu screens are redesigned)
Screens and menus come first; then we edit and refine the drivers themselves, using the v2 driver as the base.
1. **Suits:** per-team suit layouts (panels, piping, collar and cuff colours) and sponsor placement on chest, arms, belt and legs, using only the game's own sponsors (Kira Vault, MindStrike, La'Mara) and team names.
2. **Faces:** per-driver head settings (skin tone, hair style and colour, eye colour, brows, stubble, face shape) on the shared skeleton; checked side by side on the driver screen.
3. **Helmets:** per-driver helmet designs (base colour, stripes, number, visor tint) instead of one colour.
4. **Card portraits:** rendered headshots of each finished driver for the driver cards and the player badge.

**Milestone:** each driver on the grid is recognisable from the driver selection screen without reading the name.

## Phase 4e: Track realism pass (one circuit at a time, PC budget)
The circuits were simplified for phones; the target is now the car's quality on a modest PC (5th-gen i5, integrated GPU, 4 GB RAM).
Done one circuit per pass, Suzuka first, each one finished and checked before the next:
1. **Surfaces:** PBR asphalt (with racing-line rubber and patching), painted kerbs, grass, gravel and run-off with real texture detail; tiled textures, not one baked atlas.
2. **Trackside:** grandstands, pit building, barriers, catch fencing, marshal posts, trees and hills shaped from the elevation data; repeated objects instanced.
3. **Lighting:** HDRI sky per circuit and time of day, baked ambient occlusion, soft shadows near the car.
4. **Budget:** LODs and per-circuit texture limits checked on the target PC (frame time, memory), not the old phone limits.
5. **Circuit card:** re-render that circuit's aerial backdrop for the circuit screen (`tools/render_circuit_card.py`) once the pass is done.
6. **Missing models:** Albert Park, Hungaroring, Zandvoort and Yas Marina get 3D models in their own pass.

**Milestone:** each upgraded circuit looks as real as the car in a screenshot, and runs smoothly on the target PC.

## Phase 5: Modes and sessions
- **Free Practice:** timed session, garage start, unlimited laps, live sector times.
- **Qualifying:** a session clock and timing tower (position, code, flag, gap or OUT LAP/P), S1/S2/S3 with purple, green and yellow colouring, current/best/fastest/delta, garage start and pit return, and a skip-time button that sims the AI laps. The grid comes from the result.
- **Quick Race:** choose track, laps, grid position and AI level.
- **Grand Prix weekend:** FP → Q → Race on one track.
- **Championship:** 11-round calendar, F1 points (25-18-15-12-10-8-6-4-2-1), driver and constructor standings, results history, all in `f1r.career`. Resume after closing the browser.

**Milestone:** a full GP weekend, with points recorded and standings shown after a reload.

## Phase 5b: Controls remapping
- **Rebind keys and buttons** in Settings → Controls: pick an action (throttle, brake, steer left/right, camera, pause, restart), press the new key or pad button; conflicts are swapped, not duplicated. Saved in `f1r.cfg`, with Reset to default.
- Per-player bindings (P1 / P2) so split screen can give each player their own layout.
- Pad tuning: steering dead zone and sensitivity sliders, trigger vs button throttle.

## Phase 6: HUD
Matches the references and stays readable on a 6" landscape screen:
- Timing tower (left), minimap (top), sector/time panel (top right), and a speed/gear/RPM-LED/ERS/tyre-wear/fuel panel (bottom right, F1-game style).
- Controls: **BRK left, GAS right**; tilt by default, ◀ ▶ buttons as an option. There are also DRS, ERS-mode and pit-limiter buttons and a camera button. All touch targets are ≥ 72 px and respect safe areas.
- Static elements are drawn to DOM and only updated values change; the canvas is kept only for the minimap.

**Milestone:** the HUD matches the screenshots at 60 fps on desktop with no layout thrash.

## Phase 7: Physics depth and fun
- **Tyres:** each compound has peak grip, wear rate and temperature window. Wear lowers grip and is shown per corner. Inters and wets suit a wet track and overheat on a dry one.
- **Fuel:** mass falls over the race, giving lap-time gain.
- **Overtake mode (2026 rules):** a button (keyboard / pad, remappable) that spends extra battery for a short boost when within 1 s of the car ahead; HUD pill shows Available / Active. Replaces the current automatic overtake boost.
- **Boost:** a hold-to-boost button (ERS deploy on demand, anywhere on the lap) that drains the battery fast; recharges under braking. HUD pill + battery bar.
- **ERS:** battery store, harvest on braking, deploy modes; ERS bar in the speed cluster. **Tyre wear:** per corner, shown on the cluster's mini car (currently 100%). **DRS:** zones from the track JSON, enabled when within 1 s at the detection point, from lap 3.
- **Setup effects:** wings trade top speed for corner grip, brake balance changes lock-up and rotation, and aero balance moves under- and oversteer.
- **Pit stops:** pit lane with speed limiter, box at the team garage, and AI strategies (1–2 stops). **A pit stop fixes everything:** new tyres, both wings and all damage repaired, and fuel and battery topped up. **Restarting a race always gives every car a fresh, fully repaired car.**
- **Weather:** dry, cloudy, light or heavy rain, changing within a session. Track and air temperature affect tyre warm-up and grip. The realism asphalt already has a wetness / drying-line hook (`setWetness` in `src/track/realism.js`) for rain to drive. Rain uses particles, wet asphalt (roughness or reflections), a drying racing line, spray sprites behind cars and a grip multiplier.
- **Safety Car / VSC:** a heavy crash or a stopped car deploys a VSC (delta speed) or the Safety Car (Mercedes SLS model). The field queues behind it without overtaking, AI cars pit under it, and there's a restart. It shows on the timing tower and minimap.
- **Damage:** contact speed above a threshold detaches the front or rear wing node (it becomes a short-lived physics debris object). Downforce loss and steering pull follow, and the wing can be fixed in the pits.
- **Car movement from the split parts** (cars are already split into wheels, wings and body by `tools/blender_split.py`, Phase 2): suspension travel per wheel, body pitch under braking and acceleration and roll in corners, visible front-wheel steering lock, tyre flex hint, wheel spin matched to speed, a slightly sprung driver head in the cockpit; a smoother fixed-step physics with interpolated rendering so it feels fluid at any frame rate.
- **Surface feel:** grass/gravel get camera and body shake (stronger on gravel), small steering wobble, dust/grass spray behind the rear wheels, kerb rumble, and phone vibration on Android (iOS Safari has none). Grass/gravel tyre sounds come with audio.
- **Cameras:** chase, far chase, T-cam, cockpit (with halo and a simple wheel/dash), plus a TV replay cam later if time allows.

**Milestone:** a 10-lap race with a mid-race rain shower where tyre choice and a pit stop decide the result.

## Audio (alongside Phases 4–7)
- **Source: Envato** (music and sound effects), downloaded by the user into `~/Downloads`. On "check downloads", files go to `assets/src/audio/` (gitignored). Register each item to this project in Envato.
- Convert to AAC `.m4a` (plays in iOS Safari and Android Chrome) with macOS `afconvert`: 96 kbps for music, 64 kbps mono for sound effects. Output goes to `assets/audio/`.
- Web Audio API (`src/audio.js`): engine loops crossfaded and pitched by RPM (player plus nearby AI, 3D-panned), gear shifts, tyre squeal from slip, kerb rumble, collisions, rain, pit limiter, UI clicks, and menu and podium music. Separate volume sliders for music and effects, saved in `f1r.cfg`. Audio starts on the first tap, as phones require.

## Phase 8: Performance pass (budget enforced from Phase 0)
| | Mid-range phone | MacBook (Radeon Pro 555X) |
|---|---|---|
| Target fps | 30 (60 if headroom) | 60 |
| Draw calls | ≤ 150 | ≤ 300 |
| Visible tris | ≤ 350k | ≤ 1M |
| Texture memory | ≤ 120 MB | ≤ 300 MB |
| Pixel ratio cap | 1.25 (Low 1.0) | 1.5 (High 2) |
| Shadows | blob decals | player car shadow map 1024 |

- Quality setting Low/Med/High (pixel ratio, shadows, scenery density, LOD distances, rain particles, antialiasing). It is auto-picked from a 3-second benchmark on first run and can be overridden in Settings.
- LODs: LOD0 for the player and the nearest 2 cars, LOD1 under about 150 m, LOD2 beyond.
- Instancing and merged geometry for scenery, shared materials, and texture disposal on track change.

- **Progress:** Quality setting Auto/Low/Medium/High (pixel ratio cap 0.85/1.15/1.5, distance at which AI cars switch to their simple model). The Suzuka model is simplified with locked borders (about 198k triangles), AI drivers have a helmet only, and the fallback ground uses a 20 m grid. Medium measured 131 draw calls, 324k triangles and 60 fps on the Mac with 12 cars. Next: test on a real phone; tile the model if needed.

**Milestone:** the `?debug` overlay shows every figure within budget for a 24-car race at Suzuka, Spa and Marina Bay.

## Phase 9: Hosting
- Firebase Hosting free tier (`firebase.json`, `.firebaserc`), with long cache headers on `assets/` and `lib/`. Deploy with `firebase deploy`. The URL is unlisted, and access can be restricted by an optional simple passphrase screen.
- A manifest and service worker make it an installable fullscreen PWA with assets cached offline.

**Milestone:** both phones play from the Firebase URL with tilt working.

## Phase 10: Two-player
**Split screen first (one PC, PC-first):** two players on one machine, screen split top/bottom (or side by side on wide screens), each with their own camera, HUD and timing. Player 1 on keyboard or pad 1, Player 2 on pad 2 (or the other half of the keyboard). Both pick driver, team and tyres in the menus (a second cursor / "P2 press A to join"). Budget: two scene renders per frame, so split screen drops shadows/reflections and uses the lower LODs on the target PC.

**Online after that:**
- **PeerJS (WebRTC data channel)**: the host creates a 4-letter room code and the guest joins. Firebase Realtime Database is the fallback relay if P2P fails on mobile networks.
- The host is authoritative: it runs physics for all AI plus itself and sends 20 Hz snapshots (positions, headings, speeds, flags). The guest sends inputs and simulates its own car locally with reconciliation. Remote cars are interpolated with a 100 ms buffer.
- A lobby: pick track, mode, laps and AI count. Both humans appear in the timing tower and the championship (a shared save on the host).

**Milestone:** KIR vs P2 plus 20 AI at Suzuka on two phones over Wi-Fi and over 4G.

---

## Phase M: Monza benchmark (release 1.0: Quick race at Monza, game-ready)
Decided 2026-12-19. Only Quick race at Monza is playable. Other circuits and modes are locked ("Coming soon") and arrive later as updates, each built to this benchmark. Realism comes first: the i5 is no longer a limit, and any Quality preset may use heavy effects as long as Low and Medium still work. The circuit model may be edited in Blender. CC0 and other free assets may be downloaded (credited in About).
References: the user's images (F1 25 at Monza and the F1 2026 cockpit; Monoposto in the sun and at night) and videos (front-wheel onboard at a sunny circuit; a night street GP with damage; a Monza start with the light gantry and a grid fly-over; an F1 game time trial; LibreCorner; a night race in a desert setting).
Traits to take from them:
1. **Lock and target:** circuit screen shows Monza only, the others "Coming soon"; modes other than Quick race show "Soon". New **Ultra** preset (full resolution, large sharp shadows over the visible track, high-res textures).
2. **Lighting (biggest gap):** clear sunny afternoon like F1 25 at Monza and Monoposto: high bright sun, crisp dark car shadows on light grey asphalt, blue sky with a few clouds, warm saturated colours, light distance haze. Shadows from barriers, stands, gantries and trees along the track, ambient occlusion, subtle bloom, exposure and colour grade. **Time of day** setting per circuit: Afternoon (default), Evening (golden low sun) and Night (floodlights; for night circuits later).
3. **Asphalt v2:** high-res race asphalt with visible grain, braking-zone rubber and skid marks, dust near the edges, repair seams; lighter grey in the sun as in the references.
4. **Kerbs v2:** real raised 3D kerbs rebuilt in Blender (Monza red/white, sausage kerbs at the chicanes), green/white run-off paint where Monza has it.
5. **Racing line v2:** F1 25 style: flat segmented bars on the asphalt, green on the straights, yellow then red into braking (Monoposto-style chevrons as an option); fades where you're on the line; setting Off / Corners only / Full.
6. **Trackside life:** 3D start-light gantry over the grid, grid boxes and a grid fly-over intro, crowd with waving flags, Italian-flag barrier colours at Monza, marshal posts.
7. **Effects:** tyre smoke under hard braking and lock-ups, dust and gravel spray off track, sparks from the plank on the straights, heat haze, speed camera shake; damage (lost front wing) later.
8. **AI cars:** every team gets the same quality model as the player's car with correct liveries, and lower detail only far away.
9. **Cockpit realism:** properly shaped gloves and hands (not boxes); helmet lowered to sit right in the seat under the halo; driver position checked against onboard footage. Every team's steering-wheel display must work: some cars show nothing or have no screen yet.
10. **Cameras:** add a front-wheel (T-wing / wheel) onboard camera like the video.
11. **Circuit card** re-rendered from the game when the visuals are final.
12. **Then sound** (engine per gear, tyres, kerbs, crowd, radio) as its own phase.
**Milestone:** a Monza race that looks spectacular in a screenshot next to the F1 25 reference, with no visual weak spot from menu to podium.
**Status (2026-12-20):** stages 1 and 3–11 done (circuit card re-shot on the start grid). Left: stage 2's Time of day setting (Evening / Night), stage 12 sound (synth engine is a stand-in until the ElevenLabs loops; start-light sounds and voices done), then a full release check.

## Race control and timing tower (done 2026-12-20, from the Monoposto recordings)
- **Sector yellow flags (done):** a spun, stopped or off car shows "YELLOW FLAG · SECTOR n" in the tower and flashes that sector on the minimap; "TRACK CLEARED" (green) after. No overtaking in a yellow sector (AI and stewards). VSC / SC only for real blockages.
- **Red flag (done):** three or more cars stopped in one place: RED FLAG for 8 s, then the field goes back on the grid in race order on the same lap and restarts from a standing start. Rare.
- **Tower (done):** RET for retired cars, PIT in the lane. OUT LAP belongs to practice / qualifying (Phase 5), not races.
- **Chequered flag (done):** F1 TV-style panel with a waving flag, position, driver, time, gap and best lap.

## Order of work
**Now: Phase M (Monza benchmark), stages 1 → 12 in order.** Agreed 2026-12-20: finish **sound first** (engine, music, crashes and all other sound effects), then the Time of day setting and the Monza release check; **drivers and helmets (Phases 4c / 4d) come after that**. The rest of this section is the original order.
0 → 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10. Track before cars, cars before grid, grid before modes. Hosting (Phase 9) can happen any time after Phase 0 if the user wants to test on the girlfriend's phone early. After Phase 3, more circuits are added one per session (Spa, Silverstone and Monza next).

## Verification (every phase)
- Run `python3 serve.py`, open on the phone and the Mac, and check the `?debug` overlay against the budget.
- In the desktop preview, browser console has no errors. Screenshot each new screen next to its reference in `reference/`.
- Save/load: reload mid-championship and check that the standings persist.
- Commit at every milestone.
