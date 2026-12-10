// core.js — shared namespace, competitive constants and small utilities.
// Loaded first. Works both in the browser (classic <script>) and in Node (tests).
(function (root) {
  'use strict';
  const SG = (root.SG = root.SG || {});

  SG.GAME_TITLE = 'STOMP DUEL';

  // ===== Competitive rules (values identical to the Day 1 prototype) =====
  SG.C = Object.freeze({
    TICK_RATE: 60,               // physics always runs at 60 ticks/s (no monitor advantage)
    TICK_MS: 1000 / 60,
    COUNTDOWN_TICKS: 180,        // 3 s before each round, no control
    RESPAWN_INVULN: 90,          // 1.5 s of invulnerability after respawn
    ROUND_END_TICKS: 120,        // celebration pause after a round/match is decided
    GRAVITY: 0.6,
    MAX_FALL: 14,
    MOVE_SPEED: 4,
    JUMP_POWER: 12,
    JUMP_CUT: 0.5,               // applied every tick while rising with jump released
    STOMP_BOUNCE: 9,
    STOMP_TOLERANCE: 4,
    COYOTE_TICKS: 6,
    JUMP_BUFFER_TICKS: 6,
    PLAYER_W: 30,
    PLAYER_H: 40,
    PLATFORM_H: 12,
    VIEW_W: 800,
    VIEW_H: 400,
  });

  // ===== Standard / Chaos rule values (v1.2). Classic rules never read these. =====
  // All timings are in ticks (60 per second). Everything here applies identically to both players.
  SG.R = Object.freeze({
    DASH_TICKS: 10,           // dodge-dash length
    DASH_SPEED: 7.5,          // px/tick while dashing (air dash also pauses gravity)
    DASH_EVADE: 2,            // a dash cannot be stomped while more than this many dash ticks remain:
                              // ticks 1–7 of the 10-tick dash (the last 3 ticks are vulnerable)
    DASH_COOLDOWN: 75,        // 1.25 s between dashes, plus one air dash per jump
    ITEM_FIRST: 480,          // first pickup appears 8 s into a round…
    ITEM_GAP: 600,            // …and 10 s after the previous one is gone
    ITEM_WARN: 90,            // 1.5 s sparkle before it can be collected
    ITEM_LIFE: 600,           // a pickup disappears after 10 s
    ITEM_SIZE: 22,
    EFFECT_TICKS: 360,        // speed / jump boost: 6 s
    SHIELD_TICKS: 600,        // shield: 10 s or until it blocks one stomp
    SPEED_MULT: 1.25,         // 4 → 5 px/tick
    JUMP_BOOST: 13.5,         // 12 → 13.5 (≈ 27 % higher)
    SHIELD_INVULN: 45,        // after a shield blocks a stomp
    EVENT_FIRST: 900,         // first stage event 15 s into a round…
    EVENT_GAP: 1200,          // …then every 20 s
    EVENT_WARN: 120,          // 2 s warning before every event
    WIND: 1.4,                // px/tick gust push
    ZAP_STUN: 36,
    ZAP_BOUNCE: 9,
    BASS_HOP: 9,
    LAUNCH_TICKS: 14,         // event launches are not cut short by releasing jump
    LOWGRAV: 0.38,            // Chaos
    LOWGRAV_FALL: 10,
    TURBO_SPEED: 6,
    SHRINK_MIN: 0.55,
    SHRINK_TICKS: 3600,       // platforms reach minimum width after 60 s
    COMBO_TICKS: 300,         // two stomps within 5 s without being stomped = DOUBLE
  });

  SG.NO_INPUT = Object.freeze({ left: false, right: false, jumpHeld: false, jumpPressed: false, dodgePressed: false });

  SG.clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  SG.lerp = (a, b, t) => a + (b - a) * t;

  // Seeded PRNG (mulberry32). Used only by AI decisions and cosmetic effects — never by physics.
  SG.makeRng = function (seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  // Deterministic hash → [0,1) for procedural cosmetic details (window lights, flowers...).
  SG.hash01 = function (n) {
    let x = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b);
    x ^= x >>> 13;
    x = Math.imul(x, 0xc2b2ae35);
    x ^= x >>> 16;
    return (x >>> 0) / 4294967296;
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
