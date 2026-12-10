# DEVELOPMENT.md — Stomp Duel

Development checklist and technical notes. Status markers: `[x]` done · `[~]` in progress · `[ ]` remaining.

## 1. Audit of the Day 1 prototype (commit 94febfd)

**Stack:** single `index.html`, vanilla JS + HTML5 Canvas 2D, no dependencies, no build step.
`serve.ps1` = tiny PowerShell static server (served every non-HTML file as `text/plain`).

**Working and preserved:**
- Fixed timestep 60 ticks/s with accumulator (250 ms clamp), render every frame.
- Custom deterministic physics: speed 4, jump 12, gravity 0.6, max fall 14, jump cut ×0.5 on release,
  coyote 6, buffer 6, one-way platforms, ground y=340.
- Simultaneous player-vs-player resolution after both players move; stomp = falling, previous bottom
  ≤ victim top + 4, victim not invulnerable; bounce 9; respawn at spawn + 90 tick invulnerability;
  side contact pushes both by half the overlap.
- Countdown 180 ticks, first to 5, Enter rematch, F1 debug, key reset on blur.

**Broken / weak:**
- `blur` cleared held keys but not the just-pressed buffer.
- Platform landing used "first platform in list", not the top-most crossed one (harmless on the
  original layout, wrong for moving platforms).
- Physics, rendering, input and rules all in one script → nothing testable headlessly.
- `serve.ps1` sent JS/other files as `text/plain`.

**Missing:** menus, modes, AI, stages, moving platforms, camera, audio, character art, effects,
pause, settings/persistence, remapping, i18n (UI was Japanese only), tests, docs.

**Risks:** keeping physics bit-identical while adding moving platforms; input leakage between
menus and play; AI fairness; keeping everything runnable from `file://` (no ES modules).

## 2. Architecture decisions

- Keep vanilla JS + Canvas; no framework, no dependencies, no build. Classic `<script>` files sharing
  one `SG` namespace so `index.html` still opens directly from disk.
- **Simulation (`core.js`, `stages.js`, `sim.js`) is DOM-free** and takes explicit per-player input
  objects. Humans and AI produce the *same* input structure → identical rules by construction.
- `ai.js` only reads the world (opponent state delayed by a reaction buffer) and returns inputs.
- `game.js` is the DOM-free state machine (screens, pause, sessions, input routing) → testable in Node.
- Rendering (`render.js`, `fighter.js`, `ui.js`) and `audio.js` are presentation only; they never write
  to simulation state. Render interpolates between ticks for smoothness.
- All art is drawn procedurally; all audio is synthesized with Web Audio → zero asset files, nothing
  can go missing, no licensing issues.
- Moving platforms: position is a pure function of the round's tick counter (smoothstep ping-pong),
  so it is deterministic. Riders are carried by the platform delta before their own movement.
  Landing uses the platform's top *before* the tick (`prevY`), except for the platform you are riding.
- Stages are authored as one half + `mirror: true`; the builder generates the mirrored half
  (horizontal motion reversed) → symmetric by construction, and a test verifies it every tick.

## 3. Milestones (dependency order)

- [x] M0 Audit, branch `feature/complete-game`, plan.
- [x] M1 Core refactor: constants, sim with explicit inputs, stage builder, moving platforms, rounds,
      timer + sudden death, events for presentation.
- [x] M2 Tests in Node (`node tests/run-tests.js`).
- [x] M3 Game controller: screens, pause, results, settings persistence, remapping, input hygiene.
- [x] M4 Presentation: characters + animations, particles, shake, stage art, camera, HUD, debug.
- [x] M5 Audio: synthesized SFX, menu + battle music, volume/mute.
- [x] M6 AI levels 1–5 + practice dummy.
- [x] M7 Browser QA, polish, docs.
- [x] M8 Multi-device: gamepads, touch controls, online / same-Wi-Fi play via `server.js`.
- [x] M9 Strategic update (v1.2, branch `feature/strategic-update`): rule sets, dodge-dash, power-ups,
      stage events, 5th stage, Chaos rules, call-outs, recap, cosmetic unlocks, tutorial, swap-sides
      rematch, effects/outline accessibility options.

## 4. Feature checklist

See README.md for the player-facing description. Implemented:
- [x] Main menu, mode select, match setup, stage select with live preview, pause, results.
- [x] Local 1v1, 1P vs CPU (5 levels), Practice (dummy / CPU / human, endless).
- [x] Win score 1–10, Best of 1/3/5, timer Off/60/90/120 s with sudden death on tie.
- [x] 4 stages (2 static-camera with movers, 1 static classic, 1 scrolling with zoom camera).
- [x] Settings: music, SFX, mute, battle music, shake, labels, display scale, fullscreen,
      language EN/JA, key remapping, reset; persisted in localStorage.
- [x] Colorblind-safe identifiers: P1 ▲ emblem + flame crest, P2 ● emblem + wave crest.
- [x] Auto-pause on window blur; input cleared on blur and on every screen change.
- [x] Gamepads (Gamepad API → virtual keys `Pad<slot><Button>`), menus + play + pause; not remappable.
- [x] Touch: on-screen buttons in matches (1 or 2 clusters), tap menus, tap ‹ › to change values, join keypad.
- [x] Online rooms (4-digit code / share link `?room=1234`), host rules, pause-for-both, rematch votes,
      disconnect handling, ping display, desync detection + automatic resync.
- [x] Rules: **Standard** (default) = stomps + dodge-dash + power-ups + stage events; **Classic** = exact
      Day 1 rules; **Chaos** = Standard + Low Gravity / Shrinking Platforms / Turbo Speed (never default).
- [x] Dodge-dash (P1 S, P2 ↓, pad X/Y, touch ≫): 10 ticks × 7.5 px, cooldown 75 ticks, one air dash per
      jump, cannot be stomped during ticks 1–7 of the 10-tick dash (the last 3 are vulnerable), HUD cooldown bar.
- [x] Power-ups (Speed ×1.25, Shield blocks one stomp, High Jump) on the centre line only, 1.5 s sparkle
      warning, same-tick tie destroys it, blinking (just respawned/shielded) fighters can't take it.
- [x] Stage events, all announced 2 s early with a banner + sign on the target: Meadow gusts, Docks high
      tide, Cavern cave-in, Neon bass drop, Storm Tower lightning. Each hits mirrored targets.
- [x] New stage Storm Tower (stormy rooftop, symmetric, lightning rods + vertical lifts).
- [x] Call-outs (DOUBLE, RAMPAGE, REVENGE, HIGH DIVE, COMEBACK, DODGED, BLOCKED) — no bonus points.
- [x] Post-match recap from recorded stats only (comeback, closest round, longest survival, streak,
      lead changes, dodges, shield blocks, revenge, power-ups); rematch and rematch with swapped sides.
- [x] Customize: 3 colours, 4 stomp effects, 3 victory poses per player, unlocked by play
      (local profile; practice/tutorial never count); cosmetics never touch the simulation (tested).
- [x] 6-step interactive tutorial (each step completes on the real action), first-use hint card.
- [x] Accessibility: Visual Effects Full/Reduced, high-contrast outlines (ring + emblem above the head),
      shake toggle, dodge remappable.

## 4b. Online design (`js/net.js`, `server/`)

- **Model: server-clocked input relay.** Devices send held buttons + a monotonic jump-press counter.
  The server steps its own copy of the simulation at 60 Hz with the latest input of each player and
  broadcasts each tick's two inputs. Devices replay that input stream through the same deterministic
  `stepWorld`, so presentation (effects, sounds) stays local and the server needs no rendering.
- **Why not rollback / peer-to-peer:** no extra dependencies (WebRTC needs signalling + STUN/TURN),
  no prediction artefacts, and both players get the *same* input path → no host advantage. Cost: your own
  input is shown after one round trip + a 2-frame jitter buffer (≈35–60 ms on Wi-Fi; more over the internet).
- Press counter instead of a "pressed" flag: a short tap between two server ticks is never lost and never
  applied twice (tested with 50 ms latency).
- Determinism across devices relies on IEEE-754 `+ - * /` only in the simulation (no `Math.sin` etc.).
  Hash check every 60 ticks; on mismatch the device requests the state and replays its newer frames.
- Jitter buffer: start after 2 frames; play 2 per tick above 6 queued; jump to the newest above 20.
- Security: only `index.html` and `js/*.js` are served; WebSocket frames capped at 16 KB; clients must mask;
  message rate limit (240/s); max 500 rooms / 1000 connections; all input validated.

## 4c. Strategic update design (v1.2)

- **Classic stays bit-identical.** `createWorld` defaults to `rules:'classic'`, and every old simulation test
  still runs against it. New mechanics are switched on by the rule set; the game's setup default is Standard.
- **Fairness first.** Items appear only on the stage's centre line (same distance from both spawns), never
  directly at a spawn, with a visible 1.5 s warning. Events target mirrored platform pairs or the centre, or
  affect both players equally (wind, bass); respawning (blinking) players are immune to zaps and cannot take items.
  A mirror test plays random mirrored inputs for 2600 ticks on four stages with items/dodge/events and checks
  every tick that the two worlds stay mirror images.
- **Bonuses:** none. Call-outs are presentation only; only stomps score.
- **Online:** protocol 2 adds a dodge press counter (same exactly-once scheme as jumps). Rules + chaos are host
  settings sent to the guest. Cosmetics are local only (each device shows its own choices).
- **Constants** live in `SG.R` (`core.js`) so balance numbers are in one place.

## 5. Deliberately not implemented

- **Quit button:** a browser page cannot close its own tab; closing the tab/window is the quit.
- **Running animation:** there is one movement speed, so a separate run state would be misleading.
- **Damaging hazards / rotating platforms:** stage events are telegraphed, symmetric and never score or
  kill; anything that can take a point without a stomp would change the game's identity.
- **Announcer voice lines:** would need recorded audio assets; call-outs are text + synthesized jingles.
- **Score bonuses for combos:** the brief allows modest ones; we chose none so stomps remain the only score.
- **Hit-stop (freeze frames):** would change match timing and input-buffer behaviour; feedback is
  provided with particles, flash and shake instead.

## 6. Known limitations

- Exact push tie-break: when both players' centres are exactly equal, P1 is pushed left (inherited
  from Day 1; needs pixel-exact overlap, practically never happens).
- Fullscreen must be toggled from a key press (browser rule); it is not restored on next launch.
- Floating-point mirror symmetry is verified to 1e-6, not bit-exact, on moving platforms.
- Online: no reconnect after a dropped connection (the match ends for both; create a new room).
  Rules/stage can't be changed inside a room (leave and create a new one). No spectators.
- Online latency: your own movement appears after a round trip to the server; fine on the same Wi-Fi,
  noticeable above ~100 ms ping. Both players always share the same delay path.
- Phones: a backgrounded browser tab usually drops the connection; that ends the online match.
- Gamepad buttons are fixed (keyboard remains remappable).
- Cosmetics and unlock progress are stored per browser (localStorage); online they are shown only locally.
- Swap sides is offline only (online, the host is always P1).
- The tutorial uses keyboard key names in its text; controller/touch players see the keyboard names.
- Crystal Cavern: a power-up on the top platform is partly behind the (translucent) score panel; it stays
  visible and reachable. A fighter standing up there was already partly behind the panel before v1.2.
- Ctrl and Alt cannot be bound as game keys: key presses with Ctrl/Alt held are left to the browser so its
  shortcuts keep working (also why they are never captured on the Controls screen).

## 7. Tests

**QA bug-fix pass (2026-12-11): `node tests/run-tests.js` → 98 passed, 0 failed** (4 new in `tests/bugfix-tests.js`,
see section 9). The pickup and tutorial regression tests were confirmed to fail with their fixes removed.
Second check (same day): all 5 stages run at 60 ticks/s in real time in the browser with no console errors; title →
Local 1v1 → stage → match → pause driven by real key presses; match end → results → Rematch · Swap Sides.
**v1.2 (2026-12-11): `node tests/run-tests.js` → 94 passed, 0 failed.** New in `tests/v12-tests.js` (+1 in
net-tests): Classic has no extras; dash distance/cooldown/air limit; dash evades a stomp; item timing and centre
spots on all stages; grab / tie / blinking can't grab; speed, high-jump, expiry, lost on stomp; shield blocks one
stomp without a point; every stage's event warns 120 ticks early and targets mirrored platforms; gusts equal and
alternating; tide/cave-in drop riders and restore; lightning hits both rods on one tick; bass launches both;
mirrored-input fairness with all mechanics on 4 stages; Chaos values + shrink stays mirrored; determinism of
Standard/Chaos with AI on all 5 stages; AI dashes and takes items, L5 > L1; call-outs and recap highlights
(comeback, closest round, absent when unsupported); unlocks, locked items not selectable, practice not
recorded; cosmetics don't change the world hash; full tutorial driven by keys; swap-sides rematch; old saves
get free dodge keys; dodge from keyboard/pad/touch, no touch dodge in Classic; online dodge exactly once each,
lockstep with the server.

**v1.2 browser QA (2026-12-11, in-app Chromium pane via `node server.js`):** main menu (Tutorial, Customize);
tutorial steps 1–5 with real key events (panel, progress pips, step advance); Meadow Standard match with a
gust (banner + wind streaks + power-up); Storm Tower Chaos/Shrink with lightning (bolts, glowing rods, chaos
tag, narrowed platforms); Cavern with cave-in warning, HUD power-up rings and shield bubble; recap screen
after a CPU 5 match; Customize with locked-item progress; first-use hint card; outline mode on Neon; no console
errors. Fixes from QA: event banner moved to the bottom strip (it covered the top power-up spot), hint card
moved under the score panel and drawn beneath the countdown.
**Not verified in v1.2:** how the new sounds sound by ear; real-time feel of the dodge with a human playing
a full match; the Reduced-effects setting (not checked visually and not covered by a test); gamepad X button
on real hardware; touch dodge button on a real phone; online play with dodge across two physical devices.

**Earlier (v1.1):**
`node tests/run-tests.js` → **69 passed, 0 failed** (2026-11-27). Multi-device tests (`tests/net-tests.js`,
`tests/server-test.js`): WebSocket framing, input packing, two game clients + real room logic over a simulated
network (lockstep with server, exact-once jump presses at 50 ms latency, pause/focus-loss for both, desync repair,
leave/disconnect, rematch votes, bad code / full room / no server / cancel, junk + flood), the real `server.js`
on a free port (static allowlist, ~60 frames/s relay over real WebSockets), gamepad virtual keys, touch layouts.
Earlier areas covered:
movement, jump, variable jump, coyote, buffer, platforms (static + moving, riding, pass-through),
side collision, stomp, scoring, double-score guard, respawn, invulnerability, countdown, timer,
sudden death, series, determinism, mirror symmetry, stage validation, AI (fairness + levels),
controller (pause, restart, input leakage, focus loss, settings, remap, results/rematch).

**Browser QA (2026-11-27, Chromium-based pane, served via serve.ps1):** title → menus → stage select →
match on all 4 stages → pause → best-of-3 → results → rematch/menu; real keyboard events through
`main.js` (movement 4 px/tick, blur auto-pause + key release, Esc resume); mouse menu selection;
settings, controls, how-to, credits, Japanese UI; no console errors; every SFX/music track starts without
errors. Render ≈0.2–0.5 ms/frame, simulation+L5 AI ≈0.04 ms/tick.

**AI ladder** (60 s games, 4 stages × 3 seeds, points for–against):
vs random mover — L1 31–45, L2 53–56, L3 82–60, L4 168–46, L5 189–20;
vs L3 — L1 58–101, L2 82–119, L3 108–106, L4 144–133, L5 217–92.

**Multi-device browser QA (2026-11-27):** two game clients (two iframes, one browser, same server) — room
create, join via `?room=` link, both at the same frame with identical positions and 0 desyncs, pause from P2
pauses both, resume, leave → other returns to Online menu with a message. Lobby, Online and Join screens
checked visually; keypad and touch buttons driven with synthetic touch pointer events.

**Not verified yet (no hardware here):** a real gamepad, a real phone/tablet touch screen, two physical
devices over Wi-Fi (Windows firewall prompt), hosting on an internet provider, real-time feel online.

**Not verified by a human yet:** how the synthesized audio sounds (mix/levels), real-time feel in a visible
window (the QA pane was hidden, so frames were throttled and ticks were driven manually), opening
`index.html` directly from disk (uses only classic scripts, which work on `file://`).

## 8. Session log

- 2026-11-27: Full implementation pass on `feature/complete-game`: modular refactor, stages + moving
  platforms + scrolling camera, rounds/timer/sudden death, AI 1–5 + dummy, menus/settings/remap/i18n,
  character art + effects, synthesized audio, 52 automated tests, browser QA fixes (respawn interpolation,
  stage-select and how-to layout, results screen fighters).
- 2026-11-27: Multi-device pass: `server.js` (no packages) with rooms + server-clocked netcode, online
  menus/lobby/join keypad, gamepads, touch controls, pointer value adjust, 17 new tests (69 total).
- 2026-11-27: Download/launch fixes from user report: index.html opened without its js/ folder (single file
  or inside a ZIP) showed a black box → added generated single-file `StompDuel.html` (tools/build-standalone.js,
  test keeps it in sync) and an explanatory error page. Other devices tried `localhost` → server now prints and
  the Online screen shows the Wi-Fi address (`/info`), skips 169.254.x adapters; README troubleshooting.
  Verified with headless Edge from disk (lone index.html → message; StompDuel.html alone → game) and
  `/info` via the Wi-Fi address on this PC. Not verified: an actual second device on this Wi-Fi.
- 2026-11-27: Online from a double-clicked file was confusing → added `Start Online Server.cmd` /
  `start-online-server.sh` (`node server.js --open` opens the browser; detects a server already running),
  Online screen now gives the exact step and flashes it instead of a toast that covered the menu.
- 2026-11-27: Room screen: "Copy Invite Link" button (first item) copies `http://<wifi-ip>:8123/?room=CODE`;
  confirmation shows on the button. Works on plain-http LAN addresses (execCommand fallback). Verified with a
  real click in the browser: the Windows clipboard held the link. 71 tests.
- 2026-12-11: Strategic update v1.2 on `feature/strategic-update` (see 4c and the M9 checklist). Fixed
  along the way: the AI's internal stage clone missed the new platform fields (AI stopped scoring). 94 tests.
- 2026-12-11: QA bug-fix pass (section 9): 3 bugs + 1 documentation error fixed, 3 regression tests. 97 tests.
- 2026-12-11: Second QA check: deeper fuzz found bug 5 (finished tutorial quit on controller jump). 98 tests.
  Merged `feature/strategic-update` into `main`.

## 9. Bug log

Found in the QA pass of 2026-12-11 (code review of sim/game/main/render, a controller fuzz run of
~1.6 M ticks with random menu choices and play input — no exceptions, invalid screens or duplicate key
bindings — and browser checks).

| # | Bug | Reproduction | Cause | Fix | Verified |
|---|---|---|---|---|---|
| 1 | Power-up left floating in mid-air on Crystal Cavern | Standard rules, Cavern, idle 15 s: at tick 900 the cave-in removes the centre ledge while the live Speed power-up rests on it | `SG.itemSpots` allowed the centre ledge, which the cave-in event removes | Skip platforms targeted by a `drop` event (Cavern now uses the ground and top platform) | `bugfix-tests.js` (fails without the fix); browser screenshot at the cave-in |
| 2 | Touch / mouse users stuck on the last How to Play page | Tap the How to Play screen: pages turn, but on the last page a tap does nothing; there is no on-screen Back and phones have no Esc | `main.js` sent "→" for a tap, which does nothing on the last page | A tap sends "ok" (turns the page; on the last page returns to the menu) | Browser: 5 synthetic touch taps → pages 2–5, then Main menu; controller test for "ok" |
| 3 | "MATCH POINT" text unreadable in best-of matches / Chaos | Best of 3, both at 4 points: the round pips and the Chaos tag are drawn over the two labels | Labels at x = ±62, y = 68 shared space with the pips (y = 64) and the centred rule tag | Labels moved under each player's name (x = ±128) | Browser zoom screenshot before / after |
| 4 | Docs wrong about the dodge's stomp-proof window | Docs: "evasive after its first 2 ticks"; `core.js` comment: "8 ticks" | Actual rule: ticks 1–7 of the 10-tick dash | Docs and comment corrected (no gameplay change) | `bugfix-tests.js` pins the window `1111111000` |
| 5 | Finished tutorial quits when a controller player jumps | Finish the tutorial, press controller A (jump) — or Space if jump is bound to Space — and the game returns to the menu | "Press Enter to finish" accepted every "ok" key, and controller A / a rebound Space are both "ok" and jump | Only an "ok" key that is not a game control (move/jump/dodge, controller, touch) finishes; Enter still does | Found by a second fuzz run (300 sessions, all modes/rules/stages, 274 finished matches); `bugfix-tests.js` (fails without the fix); browser check |

Checked and not changed: Escape/blur pausing and key release, held keys across screen changes, rematch /
swap / change-stage flows, tutorial restart, all sound names exist and play without errors, all translated
strings exist in both languages, settings screen fits, reduced effects suppress flashes, shake setting.
