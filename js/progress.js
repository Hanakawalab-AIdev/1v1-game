// progress.js — the local player profile: lifetime records, cosmetic unlocks and the tutorial script.
// Cosmetics never touch the simulation: they only change how fighters and effects are drawn.
// Practice and the tutorial never count toward records.
(function (root) {
  'use strict';
  const SG = root.SG;

  // Colour sets. Every P1 option stays in the red family and every P2 option in the blue family, and the
  // ▲ / ● emblems never change, so the two fighters stay easy to tell apart.
  SG.SKINS = [
    [
      { id: 'ember', name: { en: 'Ember', ja: 'エンバー' }, unlock: null,
        pal: { body: '#ea3f3a', shade: '#b4232a', light: '#ff9a87', ink: '#3a0b10', crest: '#ffb43c', crestTip: '#fff1a8', belly: '#ffd2c6' } },
      { id: 'magma', name: { en: 'Magma', ja: 'マグマ' }, unlock: 'matches3',
        pal: { body: '#c8321e', shade: '#7c1a10', light: '#ff8a52', ink: '#2a0705', crest: '#ff6a1a', crestTip: '#ffe14a', belly: '#ffb48a' } },
      { id: 'rose', name: { en: 'Rose', ja: 'ローズ' }, unlock: 'stomps40',
        pal: { body: '#ee4f78', shade: '#b02a52', light: '#ffb0c6', ink: '#3d0b1c', crest: '#ffd0e0', crestTip: '#ffffff', belly: '#ffe0ea' } },
    ],
    [
      { id: 'tide', name: { en: 'Tide', ja: 'タイド' }, unlock: null,
        pal: { body: '#2f86ea', shade: '#1b56b0', light: '#9fd0ff', ink: '#0a1d3d', crest: '#7fe7ff', crestTip: '#e8fdff', belly: '#cfe7ff' } },
      { id: 'glacier', name: { en: 'Glacier', ja: 'グレイシャー' }, unlock: 'matches3',
        pal: { body: '#46aee6', shade: '#2477b0', light: '#d0f2ff', ink: '#0a2a40', crest: '#ffffff', crestTip: '#bdf3ff', belly: '#e6f8ff' } },
      { id: 'night', name: { en: 'Night', ja: 'ナイト' }, unlock: 'stomps40',
        pal: { body: '#3a4fd0', shade: '#22308f', light: '#9aa8ff', ink: '#0a0f33', crest: '#ffd84a', crestTip: '#fff6c0', belly: '#c9d0ff' } },
    ],
  ];
  SG.STOMP_FX = [
    { id: 'stars', name: { en: 'Stars', ja: 'スター' }, unlock: null },
    { id: 'confetti', name: { en: 'Confetti', ja: '紙吹雪' }, unlock: 'beatCpu3' },
    { id: 'bolts', name: { en: 'Bolts', ja: 'イナズマ' }, unlock: 'dodges15' },
    { id: 'hearts', name: { en: 'Hearts', ja: 'ハート' }, unlock: 'tutorial' },
  ];
  SG.POSES = [
    { id: 'cheer', name: { en: 'Cheer', ja: 'バンザイ' }, unlock: null },
    { id: 'spin', name: { en: 'Spin', ja: 'スピン' }, unlock: 'matches10' },
    { id: 'flex', name: { en: 'Flex', ja: 'ムキムキ' }, unlock: 'beatCpu5' },
  ];

  // Unlock conditions, all measured from finished (non-practice) matches on this device.
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  SG.UNLOCK_RULES = {
    matches3: { need: 3, have: (pr) => pr.matches },
    matches10: { need: 10, have: (pr) => pr.matches },
    stomps40: { need: 40, have: (pr) => pr.stomps },
    dodges15: { need: 15, have: (pr) => pr.dodges },
    beatCpu3: { need: 1, have: (pr) => sum(pr.cpuWins.slice(3)) },
    beatCpu5: { need: 1, have: (pr) => pr.cpuWins[5] },
    tutorial: { need: 1, have: (pr) => (pr.tutorial ? 1 : 0) },
  };

  SG.isUnlocked = function (pr, key) {
    if (!key) return true;
    const r = SG.UNLOCK_RULES[key];
    return !!r && r.have(pr) >= r.need;
  };
  SG.unlockProgress = function (pr, key) {
    const r = SG.UNLOCK_RULES[key];
    return { have: Math.min(r.have(pr), r.need), need: r.need };
  };

  // category → option list for player slot i
  SG.cosmeticList = function (cat, i) {
    if (cat === 'skin') return SG.SKINS[i];
    if (cat === 'fx') return SG.STOMP_FX;
    return SG.POSES;
  };

  SG.defaultProfile = function () {
    return {
      v: 1, matches: 0, stomps: 0, dodges: 0, items: 0, cpuWins: [0, 0, 0, 0, 0, 0], tutorial: false, seenHint: false,
      sel: [{ skin: 'ember', fx: 'stars', pose: 'cheer' }, { skin: 'tide', fx: 'stars', pose: 'cheer' }],
    };
  };

  SG.sanitizeProfile = function (raw) {
    const d = SG.defaultProfile();
    if (!raw || typeof raw !== 'object') return d;
    const n = (v) => (Number.isInteger(v) && v >= 0 && v < 1e9 ? v : 0);
    d.matches = n(raw.matches);
    d.stomps = n(raw.stomps);
    d.dodges = n(raw.dodges);
    d.items = n(raw.items);
    if (Array.isArray(raw.cpuWins)) for (let i = 0; i < 6; i++) d.cpuWins[i] = n(raw.cpuWins[i]);
    d.tutorial = raw.tutorial === true;
    d.seenHint = raw.seenHint === true;
    if (Array.isArray(raw.sel)) {
      for (let i = 0; i < 2; i++) {
        const s = raw.sel[i] || {};
        for (const cat of ['skin', 'fx', 'pose']) {
          const opt = SG.cosmeticList(cat, i).find((o) => o.id === s[cat]);
          if (opt && SG.isUnlocked(d, opt.unlock)) d.sel[i][cat] = opt.id; // never select something still locked
        }
      }
    }
    return d;
  };

  // Palette used to draw fighter i (cosmetic only).
  SG.palFor = function (i) {
    const pr = SG.profile;
    const id = pr && pr.sel[i] ? pr.sel[i].skin : null;
    const skin = SG.SKINS[i].find((s) => s.id === id) || SG.SKINS[i][0];
    return skin.pal;
  };
  SG.selFor = function (i, cat) {
    const pr = SG.profile;
    return pr && pr.sel[i] ? pr.sel[i][cat] : SG.cosmeticList(cat, i)[0].id;
  };

  function unlockedSet(pr) {
    const out = new Set();
    for (const key in SG.UNLOCK_RULES) if (SG.isUnlocked(pr, key)) out.add(key);
    return out;
  }

  // Everything a given unlock key grants (for "Unlocked: …" messages).
  SG.unlockRewards = function (key) {
    const out = [];
    SG.SKINS.forEach((list) => list.forEach((o) => { if (o.unlock === key) out.push(o); }));
    for (const o of SG.STOMP_FX.concat(SG.POSES)) if (o.unlock === key) out.push(o);
    return out;
  };

  // Record a finished match. info: { mode, cpuLevel, winner, slots: local player slots, stats }
  // Returns the unlock keys that became true.
  SG.recordMatch = function (pr, info) {
    if (!['versus', 'cpu', 'online'].includes(info.mode)) return [];
    const before = unlockedSet(pr);
    const st = info.stats;
    pr.matches++;
    for (const i of info.slots) {
      pr.stomps += st.stomps[i];
      pr.dodges += st.dodges[i];
      pr.items += st.pickups[i];
    }
    if (info.mode === 'cpu' && info.winner === 0 && info.cpuLevel >= 1 && info.cpuLevel <= 5) pr.cpuWins[info.cpuLevel]++;
    const after = unlockedSet(pr);
    return [...after].filter((k) => !before.has(k));
  };

  SG.completeTutorial = function (pr) {
    if (pr.tutorial) return [];
    pr.tutorial = true;
    return ['tutorial'];
  };

  // Interactive tutorial: one short task per step (checked by game.js from real match state).
  SG.TUTORIAL = ['move', 'jump', 'platform', 'dodge', 'stomp', 'item'];
})(typeof globalThis !== 'undefined' ? globalThis : window);
