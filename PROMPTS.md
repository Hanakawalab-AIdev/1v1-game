# Prompts used to build Stomp Duel

The prompts given to the AI coding assistant (Claude Code) during development, in order, word for word.
Answers given through choice cards are listed as such.

## 1. Main brief (2026-11-26)

````text
Act as a senior indie game developer, game designer, gameplay programmer, UI/UX designer, audio designer, QA tester, and software architect.

the game you developed already have a functioning Day 1 prototype pushed on the git named 1v1-game. I do NOT want a temporary prototype or a series of disconnected features. I want you to help transform my EXISTING GAME into a fully completed, polished, playable game.

You are responsible for identifying missing features, making thoughtful design decisions, implementing them, testing them, and ensuring the final game feels like a complete product.

Do not limit yourself to the features I explicitly listed. If a feature is necessary or strongly beneficial for a complete game, identify it and implement it where appropriate.

However, do not add unnecessary features that make the game bloated.

==================================================
1. CURRENT GAME SPECIFICATION
==================================================

GAME CONCEPT:

- Local 1v1 action platform fighting game.
- Two players play on the same keyboard.
- P1 is Red.
- P2 is Blue.
- Players compete by stomping on each other's heads.
- First player to score 5 points wins.
- The game should be easy to learn but difficult to master.
- The game should feel responsive, fair, competitive, and fun.

GAME FLOW:

- Start screen.
- Select game mode.
- Select stage.
- Configure match settings where applicable.
- 3-second countdown.
- Gameplay.
- Score tracking.
- Winner screen when a player reaches the winning score.
- Restart or return to menu.

==================================================
2. EXISTING CONTROLS
==================================================

PLAYER 1:

- A: Move left.
- D: Move right.
- W: Jump.

PLAYER 2:

- Left arrow: Move left.
- Right arrow: Move right.
- Up arrow: Jump.

F1:
- Toggle debug information.

Preserve the current controls by default.

You may add control remapping, but default controls must remain unchanged.

==================================================
3. EXISTING STAGE AND PHYSICS
==================================================

STAGE:

- Resolution: 800 x 400.
- Ground level: y = 340.
- 5 symmetrical platforms.
- Players can land on platforms from above.
- Platforms are pass-through from below.

PLAYER:

- Size: 30 x 40.
- Horizontal speed: 4.
- Initial jump velocity: 12.
- Gravity: 0.6 per tick.
- Maximum fall speed: 14.
- Stomp bounce velocity: 9.
- A stomped player respawns at their initial position.
- Respawn invulnerability: 1.5 seconds.
- Invulnerability blinking effect.
- Side collisions do not award points.
- Players are pushed back fairly during side collisions.

==================================================
4. EXISTING FAIRNESS SYSTEM
==================================================

These are fundamental systems and must be preserved unless a modification is absolutely necessary and approved.

- Fixed timestep of 60 ticks per second.
- Deterministic physics.
- No random physics behavior.
- Symmetrical starting positions.
- Symmetrical arena design for competitive stages.
- Simultaneous collision detection after both players have moved.
- Identical physics rules for both players.
- Jump triggered by pressing the jump key.
- Variable jump height.
- Coyote time: 6 ticks.
- Jump input buffer: 6 ticks.
- Reset keyboard input when the window loses focus.
- No frame-rate-dependent physics.

Do not break these systems during development.

==================================================
5. COMPLETE GAME DESIGN
==================================================

You must evaluate and implement the following features where appropriate.

A. CHARACTER DESIGN AND VISUAL POLISH

Replace plain rectangular players with proper game characters.

Requirements:

- Visually appealing characters.
- Clearly distinguishable Red P1 and Blue P2.
- Consistent character style.
- Characters should be readable during fast gameplay.
- Character animations must not affect hitboxes.
- Visual size may differ from collision size.
- Hitboxes should remain fair and consistent.

Required animations:

- Idle.
- Walking.
- Running if appropriate.
- Jumping.
- Falling.
- Landing.
- Stomping.
- Hit.
- Respawning.
- Invulnerability.
- Victory.
- Defeat.

Add suitable animation transitions.

Add character visual feedback:

- Squash and stretch where appropriate.
- Landing effects.
- Jump effects.
- Stomp effects.
- Hit effects.
- Small particles.
- Trail effects where appropriate.
- Screen shake for important events, with an option to disable it.

If original assets are not available, create or use suitable assets with appropriate licensing. Do not rely on broken URLs, missing files, or assets that require an unavailable external service.

Do not leave placeholder graphics in the final game.

B. SOUND AND MUSIC

Add a complete audio system.

Sound effects:

- Menu navigation.
- Menu selection.
- Countdown.
- Jump.
- Landing.
- Stomp.
- Hit.
- Respawn.
- Point scored.
- Victory.
- Match start.

Music:

- Menu music.
- Optional gameplay music.
- Victory music or victory sound.

Requirements:

- Sound volume settings.
- Music volume settings.
- Mute option.
- Audio must not interfere with gameplay performance.
- Prevent unnecessary sound overlap.
- Sound settings must work consistently.

If suitable audio assets are unavailable, create or use appropriate licensed assets. Do not leave missing audio files.

C. COMPLETE UI AND MENUS

Create a polished and consistent user interface.

MAIN MENU:

- Play.
- 1P vs AI.
- Local 1v1.
- Stage selection.
- Settings.
- How to play.
- Credits.
- Quit.

If appropriate, combine menu options to keep the interface clean and intuitive.

GAME HUD:

- P1 score.
- P2 score.
- Player identifiers.
- Countdown.
- Match timer if enabled.
- Clear scoring feedback.
- Clean and readable interface.
- No unnecessary HUD clutter.

PAUSE MENU:

- Resume.
- Restart match.
- Settings.
- Return to main menu.

WINNER SCREEN:

- Clearly show the winner.
- Display final scores.
- Victory animation.
- Victory sound.
- Rematch.
- Return to menu.

MENU REQUIREMENTS:

- Consistent visual design.
- Smooth but lightweight transitions.
- Keyboard navigation.
- Clear button feedback.
- No inaccessible or unresponsive menu items.
- Proper handling of keyboard focus.
- Proper handling of Escape and Enter where appropriate.

D. GAME MODES

Implement the following game modes:

1. LOCAL 1v1

- Two human players.
- Same keyboard.
- Competitive match.
- First to the configured winning score.

2. 1 PLAYER VS AI

- Player 1 controls Red.
- AI controls Blue.
- AI difficulty selection.
- First to the configured winning score.

3. OPTIONAL ADDITIONAL MODES

Consider and implement only if they fit the existing architecture and do not compromise the main game:

- Best-of-3 matches.
- Best-of-5 matches.
- Practice mode.
- Time-limited matches.
- Custom score limits.

The main default mode must remain simple and easy to start.

E. AI SYSTEM

Implement five AI difficulty levels.

LEVEL 1:

- Basic movement.
- Occasional jumping.
- Limited awareness.
- Easy opponent.

LEVEL 2:

- Basic opponent tracking.
- Attempts to move toward the player.
- Basic jumping behavior.

LEVEL 3:

- Better positioning.
- Platform awareness.
- More appropriate jump timing.
- Attempts to intercept the opponent.

LEVEL 4:

- Attempts strategic stomps.
- Better movement decisions.
- Basic defensive behavior.
- Attempts to avoid dangerous situations.

LEVEL 5:

- Predicts opponent movement using available current information.
- Uses platform positioning intelligently.
- Attempts strategic attacks and defensive maneuvers.
- More accurate positioning and timing.

AI FAIRNESS:

- AI must use the same physical rules as human players.
- AI must not teleport.
- AI must not bypass collisions.
- AI must not receive unfair movement speed.
- AI must not receive unfair jump power.
- AI must not read future inputs.
- AI must not have access to hidden future simulation states.
- AI must not be unbeatable.
- Difficulty should primarily change decision quality, reaction delays, and strategy.
- AI must operate within the fixed timestep system.

Provide a working difficulty selection interface.

F. STAGE SYSTEM

Build a proper stage system.

Requirements:

- Multiple playable stages.
- Stage selection screen.
- Stage preview.
- Stage name.
- Different platform layouts.
- Competitive stages should remain symmetrical.
- Clear visual differences between stages.
- Stage-specific background art.
- Proper collision handling.
- Proper player spawn locations.
- No unfair starting positions.
- No broken platforms or inaccessible areas.

Consider additional stage mechanics where appropriate:

- Moving platforms.
- Vertical platforms.
- Horizontal platforms.
- Platform rotation only if it is appropriate and fair.
- Environmental hazards only if they are well designed and balanced.

Hazards must never randomly favor one player.

Stage mechanics must be deterministic when used in competitive gameplay.

G. MOVING PLATFORMS

Implement moving platforms as a stage mechanic.

Requirements:

- Horizontal movement.
- Vertical movement.
- Looping movement.
- Predictable motion.
- Proper landing behavior.
- Players should move with platforms when standing on them where appropriate.
- No collision glitches.
- No players getting trapped inside platforms.
- No unfair positioning.

Moving platform behavior must be deterministic.

H. CAMERA AND SCROLLING STAGES

Implement a camera system for larger stages.

Requirements:

- Smooth camera movement.
- Proper world coordinates.
- Proper screen coordinates.
- Camera must not modify physics.
- Keep both players visible whenever possible.
- Avoid sudden camera movement.
- Handle larger arenas correctly.
- Support scrolling stages.

Scrolling stages should not be implemented at the expense of the stability of existing fixed-screen stages.

I. MATCH SETTINGS

Create a settings system allowing players to configure:

- Winning score.
- Match timer, if enabled.
- AI difficulty.
- Stage selection.
- Music volume.
- Sound effect volume.
- Screen shake.
- Fullscreen.
- Resolution, if supported.
- Key remapping, if supported.

Settings must have sensible defaults.

Persist settings between game sessions where appropriate.

J. FAIRNESS AND COMPETITIVE FEATURES

Evaluate and implement suitable competitive features:

- Symmetrical competitive stages.
- Consistent hitboxes.
- Deterministic gameplay.
- Fixed timestep.
- Equal player physics.
- No random competitive advantage.
- Fair spawn locations.
- Proper invulnerability handling.
- Proper simultaneous collision handling.
- Score tracking.
- Rematch.
- Best-of-series functionality if implemented.

Ensure the game can be played competitively without performance-based advantages.

K. GAME FEEL

Improve the overall gameplay feel.

Consider:

- Responsive controls.
- Smooth animation.
- Strong stomp feedback.
- Clear hit feedback.
- Landing feedback.
- Jump feedback.
- Proper character movement.
- Good sound timing.
- Small visual effects.
- UI feedback.
- Smooth menu transitions.
- Countdown effects.
- Match tension.
- Victory celebration.

Effects should enhance the game without making competitive gameplay difficult to read.

L. ACCESSIBILITY AND QUALITY OF LIFE

Add appropriate features:

- Volume controls.
- Mute.
- Screen shake toggle.
- Fullscreen toggle.
- Clear control instructions.
- Keyboard-friendly menus.
- High contrast between players.
- Readable text.
- Ability to restart quickly.
- Pause functionality.
- Proper window focus handling.

Consider colorblind-friendly player indicators, such as unique outlines, symbols, or patterns, in addition to red and blue colors.

M. GAME STATE MANAGEMENT

Implement a reliable game state system.

Possible states:

- Main menu.
- Settings.
- Stage selection.
- Mode selection.
- Countdown.
- Playing.
- Paused.
- Respawning.
- Match finished.
- Victory.

Ensure transitions are correct.

Prevent:

- Double scoring.
- Multiple respawns.
- Input leakage between screens.
- Restart bugs.
- Stuck keys.
- Incorrect score resets.
- Countdown glitches.
- AI running during menus.
- Physics running when the game is paused.
- Audio continuing unnecessarily after returning to menu.

N. DEBUGGING AND TESTING

Preserve F1 debug functionality.

Debug information should include where appropriate:

- FPS.
- Tick count.
- Player coordinates.
- Velocity.
- Collision state.
- Grounded state.
- Current game state.
- AI state.
- Hitbox information.

Debug mode should not affect gameplay.

Add or implement testing for:

- Player movement.
- Jumping.
- Variable jump height.
- Coyote time.
- Jump buffering.
- Platform collisions.
- Side collisions.
- Stomps.
- Scoring.
- Respawning.
- Invulnerability.
- Countdown.
- Pause.
- Restart.
- Victory.
- AI.
- Stage selection.
- Moving platforms.
- Settings.
- Window focus behavior.
- Simultaneous collision scenarios.
- Deterministic behavior.

Test edge cases whenever possible.

O. PERFORMANCE AND STABILITY

Requirements:

- Stable gameplay.
- Fixed timestep physics.
- Smooth rendering.
- Proper handling of different frame rates.
- No unnecessary memory usage.
- No crashes during normal gameplay.
- Proper handling of window resizing if supported.
- Proper handling of window focus.
- Proper resource cleanup.
- No unnecessary external dependencies.
- No broken asset paths.

The game should be playable on ordinary computers.

P. FINAL PRODUCT REQUIREMENTS

The final game must:

- Be playable from start to finish.
- Have a proper main menu.
- Have playable game modes.
- Have a working AI.
- Have multiple stages.
- Have proper character visuals.
- Have sound effects.
- Have victory effects.
- Have a pause menu.
- Have working settings.
- Have clear controls.
- Have proper scoring.
- Have stable physics.
- Have working rematches.
- Have no obvious placeholder content.
- Have no broken features.
- Have no unfinished menu buttons.
- Have no missing assets.
- Have no unnecessary debugging output in the normal gameplay interface.
- Have a clear way to launch the game.

==================================================
6. TECHNICAL DEVELOPMENT RULES
==================================================

Before modifying anything:

1. Inspect the entire existing project.
2. Read all relevant source files.
3. Understand the current architecture.
4. Identify the programming language, framework, dependencies, and entry point.
5. Identify the physics engine or custom physics implementation.
6. Identify the current rendering system.
7. Identify the existing game loop.
8. Identify the current collision system.
9. Identify the existing game state structure.
10. Identify what is already working.
11. Identify what is incomplete or broken.
12. Identify architectural risks.

Do not assume the project needs a complete rewrite.

If the architecture is sufficient, improve it incrementally.

If the architecture needs restructuring, explain why and propose the smallest reasonable restructuring.

Never destroy working features just to make the implementation easier.

Preserve existing working code wherever possible.

Do not unnecessarily change the programming language or framework.

Do not introduce unnecessary dependencies.

Do not silently modify core physics.

Do not remove existing features.

Do not create redundant files.

Do not leave unfinished code, TODOs, fake implementations, or nonfunctional buttons in the final product.

Do not pretend a feature is tested when it has not been tested.

==================================================
7. YOUR DEVELOPMENT RESPONSIBILITY
==================================================

You are responsible for more than simply writing code.

You must:

- Analyze the game.
- Identify missing features.
- Make reasonable design decisions.
- Develop the game.
- Test the game.
- Fix bugs.
- Improve performance.
- Improve UI.
- Improve gameplay.
- Maintain the existing fairness systems.
- Maintain a clear development structure.

If you discover an important missing feature that I did not mention, include it in your development plan.

If a feature is unnecessary, explain why you are not implementing it.

If something cannot be implemented due to the current framework or project limitations, explain the limitation and provide a reasonable alternative.

Do not ask me about every small design decision. Make sensible professional decisions and continue.

However, ask before making major changes that could fundamentally alter the game's identity or existing gameplay mechanics.

==================================================
8. DEVELOPMENT WORKFLOW
==================================================

STEP 1: AUDIT

Inspect my entire existing project.

Create a clear audit of:

- Existing features.
- Broken features.
- Missing features.
- Technical risks.
- Gameplay issues.
- Architecture.
- Assets.
- Dependencies.

STEP 2: COMPLETE GAME PLAN

Prepare a comprehensive plan for transforming the existing game into a complete game.

Organize the work into development milestones based on dependencies.

The milestones are for project management only. The objective is to complete the entire game, not stop after a milestone.

Identify which features must be completed before other features.

STEP 3: IMPLEMENTATION

Work directly in my existing project.

Implement the features systematically.

Do not only give me advice or code snippets. Whenever your environment allows, actually modify the project files.

Do not stop after preparing the plan.

Begin implementing the game.

STEP 4: TESTING

Test the implemented features.

Fix bugs discovered during testing.

Verify that existing features continue working.

Do not claim that tests passed unless you actually performed the tests.

STEP 5: POLISH

Improve the game until it feels like a complete, cohesive product.

STEP 6: FINALIZATION

Prepare the game for normal users.

Provide:

- How to launch the game.
- Controls.
- Game modes.
- Stage descriptions.
- Settings.
- Known limitations.
- Build or packaging instructions.
- Testing summary.
- Final file structure.
- Any necessary installation instructions.

==================================================
9. PROJECT MANAGEMENT
==================================================

Maintain a development checklist in the project, such as DEVELOPMENT.md.

Track:

- Completed features.
- In-progress features.
- Remaining features.
- Known bugs.
- Tests.
- Important technical decisions.

Update the checklist after each development session.

Do not mark features as completed unless they have been implemented.

Keep the documentation concise and useful.

==================================================
10. FINAL OBJECTIVE
==================================================

My objective is to create a complete, polished local 1v1 platform-fighting game that feels like an actual finished indie game rather than a basic school project or prototype.

The game should have:

- Strong gameplay.
- Responsive controls.
- Fair competitive physics.
- Attractive characters.
- Good animation.
- Sound.
- Music.
- Multiple stages.
- AI opponents.
- Game modes.
- Settings.
- UI.
- Victory effects.
- Proper menus.
- Stability.
- Performance.
- Replayability.

I want you to take initiative as a professional developer and identify additional missing elements that would genuinely improve the game.

Do not merely tell me what I should do.

Inspect my project, create the complete development plan, and start working toward completing the actual game.

The goal is a finished game, not just another prototype.
````

## 2. Repository

```text
https://github.com/Hanakawalab-AIdev/1v1-game
```

## 3. Branch choice (choice card)

Work on a new branch `feature/complete-game`, keeping `main` unchanged.

## 4. Multi-device play (2026-11-27)

```text
can we do multi device option also
```

Choice card "Which multi-device options do you want?" — selected all: Same Wi-Fi play, Online over internet,
Gamepads / controllers, Touch controls, and "Something else" (no details given).

## 5. Commit and push (2026-11-27)

```text
did you push into the git also push all the propt to git
```

## 6. Bug report: launching and other devices (2026-11-27)

```text
when i download the game and double click the index.html it does't open and when i chilk local hoast link on other deviece it doest give access
```

## 7. Merge (2026-11-27)

```text
Merge into main
```

## 8. Screenshot of the Online screen opened as a file (2026-11-27)

(Image only: the Online Play screen saying "This page was not opened from the game server, so online play is off".)

## 9. Copy link (2026-11-27)

```text
give the option of copying link while creating the room
```

## 10. Strategic update (2026-12-11)

```text
Improve the existing Stomp Duel game to make matches more strategic, challenging, replayable, and visually polished.

Stomp Duel is a local 1v1 platform fighter where two players share a keyboard and score by stomping on each other. The stomp mechanic is already implemented. Keep it as the main way to score, and build more variety around it without changing the game’s identity.

Before editing, inspect the existing project and identify its current features, controls, art, physics, and architecture. Work within the existing project. Preserve working features, default controls, fair collision rules, and competitive balance.

GAMEPLAY

Add a carefully chosen set of features that create meaningful decisions during matches:

- Give arenas distinct stage events, such as a moving platform, brief wind gust, or platform that temporarily drops. Clearly signal each event and apply the same conditions to both players.
- Add occasional, visible pickups with modest temporary effects, such as a speed boost, one-hit shield, or jump boost. Balance them so they don’t make stomps unavoidable or give either player an unfair advantage.
- Consider adding a limited defensive move, such as an air dodge or quick sidestep, with a cooldown. Use controls that fit the existing setup and give both players equal access.
- Make stages feel different through layouts and tactics, while keeping competitive arenas symmetrical and hazards fair.
- Support optional match rules such as a timer, best-of-three rounds, or a configurable score limit. Keep the default match quick to start.
- Add clear scoring feedback for combos or skillful plays. Keep any score bonuses modest so player skill and stomps remain central.

MORE REASONS TO PLAY

- Add a short interactive tutorial and a practice mode where players can learn movement, timing, and defensive moves without affecting match records.
- Add optional “Chaos” rules, such as low gravity, shrinking platforms, or faster movement. Keep these rules separate from the standard competitive mode.
- Add cosmetic unlocks earned through play, such as character colors, stomp effects, victory poses, or announcer lines. Unlocks must not affect competitive balance.
- After each match, show a concise recap with highlights such as the closest round, longest survival, or comeback. Only include highlights that can be supported by actual match data.
- Offer a quick rematch flow, with an option to switch player sides between matches.

GRAPHICS AND PRESENTATION

Give the game a cohesive visual identity:

- Improve the Red and Blue character designs while keeping them easy to tell apart during fast action.
- Add clear animations for running, jumping, falling, landing, being stomped, respawning, victory, and defeat. Visual animation must not change collision hitboxes.
- Give each arena a distinct theme and atmosphere, such as a stormy rooftop, toybox arena, or neon tournament stage. Keep competitive layouts fair and readable.
- Add concise visual effects for jumps, landings, stomps, pickups, points, and round wins. Effects must not obscure gameplay.
- Refresh the menus and HUD to match the game’s art style. Keep scores, countdowns, controls, and match status easy to read.
- Use a consistent palette, typography, and icon style.
- Keep effects lightweight and provide options to reduce or disable screen shake and intense effects.

FAIRNESS AND ACCESSIBILITY

- Preserve fixed-timestep physics, equal rules for both players, symmetrical competitive stages, and existing default controls.
- Signal hazards and events early enough for both players to react.
- Prevent pickups and events from unfairly favoring a starting position or respawning player.
- Explain new mechanics briefly in the controls screen or with a first-use hint.
- Include useful accessibility options, such as remappable controls, colorblind-friendly player outlines, and adjustable visual effects.
- Use assets that work offline. Do not rely on broken external links or unavailable services.
- Do not leave placeholder graphics, unfinished buttons, or nonfunctional features.

SCOPE AND WORKFLOW

Inspect the implementation before editing. Choose features that fit the existing architecture and can be completed and tested. Keep the standard match easy to understand; optional modes and modifiers must not complicate the default experience.

Make the selected changes directly in the existing project, test the gameplay, visuals, controls, and match flow, and update the development checklist if one exists.

In your final report, summarize the changes, tests actually performed, and any remaining limitations. Preserve the existing game wherever possible, and do not claim a feature is tested unless you verified it.
```

## 11. QA bug-fix pass (2026-12-11)

```text
Act as a senior game developer and QA engineer. Inspect the existing Stomp Duel project, find and fix its bugs, and verify the fixes.

Stomp Duel is a local 1v1 platform fighter where two players share a keyboard and score by stomping on each other. Preserve the game’s existing design, features, controls, and competitive rules unless a specific bug requires a change.

BUG-FIX WORKFLOW

1. Inspect the project structure, documentation, recent changes, and relevant source files before editing. Understand how the game runs, how its physics and collisions work, and how its menus, settings, and game modes connect.
2. Look for reproducible bugs and likely failure points, including:
   - Player movement, jumping, landing, stomping, collisions, scoring, and respawning.
   - Keyboard input, simultaneous key presses, and behavior when the game loses focus.
   - Round starts, countdowns, match endings, rematches, pauses, and returning to the menu.
   - Menu buttons, settings, audio, stages, AI, and other implemented modes.
   - Asset loading, offline operation, resizing, and launching the game as documented.
3. Reproduce each bug before fixing it when possible. Record the steps and observed behavior so the cause is clear.
4. Fix the underlying cause with the smallest reasonable change. Preserve working features and fair, consistent physics. Do not rewrite unrelated systems or add new gameplay features as part of the bug-fix work.
5. Add or update a regression check for each fix where the project’s existing test setup supports it. Run the relevant tests and verify the affected game behavior. Do not claim a test passed unless it was actually run.
6. Review the changes for unintended effects and update bug or development documentation if the project has a place for it.

If a suspected issue cannot be reproduced, describe the evidence and your reasoning before deciding whether to change code. If the project has no automated tests, use the available manual checks and clearly report what you checked and what remains unverified.

In your final report, list each confirmed bug, its cause, the fix, and how you verified it. Also mention any suspected issues that remain unresolved and any limitations in testing.
```

## 12. Merge decision (2026-12-11)

```text
Not yet
```

## 13. Question (2026-12-11)

```text
has all bug debuged?
```

## 14. Second check and merge (2026-12-11)

```text
check once again and after that update to the main folder in git hub also add the propt used in this sessions
```