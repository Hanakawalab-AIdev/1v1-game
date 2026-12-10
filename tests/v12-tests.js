// v1.2 tests: dodge-dash, pickups, stage events, Chaos rules, recap highlights, unlocks, tutorial,
// side swap, settings migration and online dodge presses.
'use strict';
module.exports = function (SG, { test, assert, eq, near, I }) {
  const C = SG.C;
  const R = SG.R;
  const DODGE = () => I({ dodgePressed: true });
  const play = (w) => { while (w.phase === 'countdown') SG.stepWorld(w, null); return w; };
  const std = (o) => play(SG.createWorld(Object.assign({ rules: 'standard', winScore: 99 }, o)));
  const step = (w, a, b, n) => { for (let k = 0; k < (n || 1); k++) SG.stepWorld(w, [a || I(), b || I()]); return w; };
  function collect(w, a, b, n, type) {
    const out = [];
    for (let k = 0; k < n; k++) {
      SG.stepWorld(w, [typeof a === 'function' ? a(k) : a, typeof b === 'function' ? b(k) : b]);
      for (const e of w.events) if (!type || e.type === type) out.push(Object.assign({ at: w.tick }, e));
    }
    return out;
  }
  // Test scaffolding: put `ti` just above the other fighter's head, falling, so the next tick is a stomp.
  function setupStomp(w, ti) {
    const top = w.players[ti];
    const bot = w.players[1 - ti];
    bot.invuln = 0; bot.dash = 0; bot.x = 385; bot.y = w.stage.groundY - bot.h; bot.vy = 0; bot.onGround = true; bot.riding = -1;
    top.x = 385; top.y = bot.y - top.h - 2; top.vy = 3; top.onGround = false; top.riding = -1; top.dash = 0; top.stun = 0;
  }
  function forceStomp(w, ti) {
    setupStomp(w, ti);
    SG.stepWorld(w, [I(), I()]);
    return w.events;
  }
  const mirrorIn = (inp) => Object.assign({}, inp, { left: inp.right, right: inp.left });

  // ------------------------------------------------------------ rules
  test('v1.2 classic rules: no dodge, no pickups, no stage events (the Day 1 game)', () => {
    const w = play(SG.createWorld({ stageId: 'storm', winScore: 99 }));
    eq(w.opts.rules, 'classic', 'the simulation defaults to classic');
    const evs = collect(w, DODGE(), DODGE(), 3000);
    assert(!evs.some((e) => ['dash', 'itemSpawn', 'eventWarn', 'eventStart', 'zap'].includes(e.type)), 'no extras');
    eq(w.item, null);
    eq(w.stage.gravity, C.GRAVITY);
    eq(w.stage.speed, C.MOVE_SPEED);
  });

  test('v1.2 dodge-dash: 75 px burst, 1.25 s cooldown, one air dash per jump', () => {
    const w = std({ stageId: 'meadow' });
    const p = w.players[0];
    const x0 = p.x;
    step(w, DODGE(), I());
    step(w, I(), I(), R.DASH_TICKS - 1);
    near(p.x - x0, R.DASH_SPEED * R.DASH_TICKS, 1e-9, 'dash distance');
    eq(p.dash, 0, 'dash over');
    // holding the button down every tick: dashes come exactly one cooldown apart
    const w2 = std({ stageId: 'meadow' });
    const dashes = collect(w2, DODGE(), I(), 200, 'dash').map((e) => e.at);
    eq(dashes.length, 3);
    eq(dashes[1] - dashes[0], R.DASH_COOLDOWN);
    // air dash pauses gravity; a second air dash needs a landing first
    const w3 = std({ stageId: 'meadow' });
    w3.stage.gravity = 0.01; // test scaffolding: a very long jump
    const q = w3.players[0];
    step(w3, I({ jumpPressed: true, jumpHeld: true }), I());
    step(w3, I({ jumpHeld: true }), I(), 5);
    step(w3, I({ jumpHeld: true, dodgePressed: true }), I());
    eq(q.vy, 0, 'air dash glides');
    step(w3, I({ jumpHeld: true }), I(), R.DASH_COOLDOWN + 5);
    assert(!q.onGround, 'still airborne');
    const again = collect(w3, I({ jumpHeld: true, dodgePressed: true }), I(), 3, 'dash');
    eq(again.length, 0, 'no second air dash before landing');
  });

  test('v1.2 dodge-dash slips past a stomp; without it the stomp scores', () => {
    const w = std({ stageId: 'meadow' });
    const [a, b] = w.players;
    setupStomp(w, 0);
    b.dash = 8; b.dashDir = 1; b.dashCd = 60;
    a.x = b.x + R.DASH_SPEED; // stays above b while b dashes this tick
    step(w);
    assert(w.events.some((e) => e.type === 'evade' && e.who === 1), 'evade reported');
    eq(a.score, 0, 'no point while dashing');
    eq(w.stats.dodges[1], 1);
    const evs = forceStomp(w, 0);
    assert(evs.some((e) => e.type === 'stomp'), 'normal stomp');
    eq(a.score, 1);
  });

  // ------------------------------------------------------------ pickups
  test('v1.2 pickups: centre line only, 8 s in, 1.5 s sparkle before they can be taken', () => {
    for (const def of SG.STAGES) {
      const w = std({ stageId: def.id });
      while (!w.item && w.tick < 2000) step(w);
      eq(w.tick, R.ITEM_FIRST, def.id + ' first item time');
      near(w.item.x + w.item.w / 2, w.stage.width / 2, 1e-9, def.id + ' centred (equal distance from both spawns)');
      eq(w.item.state, 'warn');
      step(w, I(), I(), R.ITEM_WARN - 5);
      eq(w.item.state, 'warn', 'still sparkling');
      step(w, I(), I(), 5);
      eq(w.item.state, 'live');
      for (const s of SG.itemSpots(w.stage)) near(s.x + R.ITEM_SIZE / 2, w.stage.width / 2, 1e-9, 'spot centred');
    }
  });

  test('v1.2 pickups: touch to grab; a same-tick tie destroys it; blinking fighters cannot grab', () => {
    const w = std({ stageId: 'meadow' });
    const [a, b] = w.players;
    const spot = SG.itemSpots(w.stage)[0];
    SG.spawnItem(w, 'speed', spot.x, spot.y, true);
    a.x = spot.x - 4;
    step(w);
    eq(a.effect, 'speed');
    eq(w.item, null);
    eq(w.stats.pickups[0], 1);
    // tie
    a.effect = ''; a.effectT = 0;
    SG.spawnItem(w, 'jump', spot.x, spot.y, true);
    a.x = spot.x - 17; b.x = spot.x + 9;
    const evs = collect(w, I(), I(), 1);
    assert(evs.some((e) => e.type === 'itemContested'), 'contested');
    eq(a.effect + b.effect, '', 'nobody gets it');
    // blinking
    SG.spawnItem(w, 'shield', spot.x, spot.y, true);
    b.x = 600;
    a.x = spot.x - 4; a.invuln = 30;
    step(w);
    eq(a.effect, '', 'blinking player cannot grab');
    assert(w.item, 'item still there');
  });

  test('v1.2 power-ups: speed 5 px/tick, higher jump, timed; being stomped loses it', () => {
    const w = std({ stageId: 'meadow' });
    const [a, b] = w.players;
    a.effect = 'speed'; a.effectT = R.EFFECT_TICKS;
    const x0 = a.x;
    step(w, I({ right: true }), I());
    near(a.x - x0, C.MOVE_SPEED * R.SPEED_MULT, 1e-9, 'speed boost');
    // high jump apex
    const apex = (effect) => {
      const v = std({ stageId: 'meadow' });
      const p = v.players[0];
      p.effect = effect; p.effectT = 999;
      const y0 = p.y;
      let top = y0;
      step(v, I({ jumpPressed: true, jumpHeld: true }), I());
      for (let k = 0; k < 60; k++) { step(v, I({ jumpHeld: true }), I()); top = Math.min(top, p.y); }
      return y0 - top;
    };
    const normal = apex('');
    const high = apex('jump');
    assert(normal > 100 && normal < 120, 'normal jump ' + normal);
    assert(high > normal * 1.2 && high < normal * 1.35, 'boosted jump ' + high);
    // timing
    a.effectT = 2;
    const end = collect(w, I(), I(), 2, 'effectEnd');
    eq(end.length, 1);
    eq(a.effect, '');
    // stomped → power-up lost
    b.effect = 'jump'; b.effectT = 300;
    forceStomp(w, 0);
    eq(b.effect, '', 'lost on respawn');
  });

  test('v1.2 shield blocks exactly one stomp (no point, no respawn), then breaks', () => {
    const w = std({ stageId: 'meadow' });
    const [a, b] = w.players;
    b.effect = 'shield'; b.effectT = R.SHIELD_TICKS;
    const evs = forceStomp(w, 0);
    assert(evs.some((e) => e.type === 'shieldBreak'), 'blocked');
    eq(a.score, 0, 'no point');
    eq(b.effect, '');
    eq(b.invuln, R.SHIELD_INVULN);
    near(b.x, 385, 1e-9, 'not sent back to spawn');
    eq(w.stats.blocked[1], 1);
    forceStomp(w, 0);
    eq(a.score, 1, 'the next stomp counts');
  });

  // ------------------------------------------------------------ stage events
  test('v1.2 stage events: every stage announces its event 2 s early, then it hits both sides alike', () => {
    for (const def of SG.STAGES) {
      const w = std({ stageId: def.id });
      const evs = collect(w, I(), I(), R.EVENT_FIRST + 5).filter((e) => e.type === 'eventWarn' || e.type === 'eventStart');
      eq(evs.length, 2, def.id + ' warn + start');
      eq(evs[1].at - evs[0].at, R.EVENT_WARN, def.id + ' warning time');
      eq(evs[1].at, R.EVENT_FIRST);
      // targets are a mirrored pair or a centred platform
      const pls = w.stage.platforms;
      for (const i of evs[1].platforms) {
        const pl = pls[i];
        const cx = pl.baseX + pl.baseW / 2;
        const twin = pls.some((o) => Math.abs(o.baseX + o.baseW / 2 - (w.stage.width - cx)) < 1e-9 && evs[1].platforms.includes(pls.indexOf(o)));
        assert(twin, def.id + ' target ' + i + ' has a mirrored twin (or is centred)');
      }
    }
  });

  test('v1.2 gusts push both fighters equally and alternate direction', () => {
    const w = std({ stageId: 'meadow' });
    collect(w, I(), I(), R.EVENT_FIRST);
    const x0 = w.players.map((p) => p.x);
    step(w, I(), I(), 60);
    const d = w.players.map((p, i) => p.x - x0[i]);
    near(d[0], d[1], 1e-9, 'same push');
    assert(Math.abs(d[0]) > 50, 'gust moved them');
    const starts = collect(w, I(), I(), R.EVENT_GAP + 200, 'eventStart');
    assert(starts.length >= 1, 'second gust');
    eq(starts[0].dir, -Math.sign(d[0]), 'second gust blows the other way');
  });

  test('v1.2 high tide / cave-in remove platforms (riders fall) and bring them back', () => {
    const w = std({ stageId: 'docks' });
    collect(w, I(), I(), R.EVENT_FIRST - 20);
    const p = w.players[0];
    const pl = w.stage.platforms[0];
    p.x = pl.x + 20; p.y = pl.y - p.h; p.vy = 0; p.onGround = true; p.riding = 0;
    step(w, I(), I(), 25);
    assert(pl.off && w.stage.platforms[1].off, 'both low docks flooded');
    assert(p.y > pl.y - p.h + 10 && p.riding !== 0, 'rider fell');
    step(w, I(), I(), w.stage.def.event.dur);
    assert(!pl.off && !w.stage.platforms[1].off, 'docks are back');
    const cav = std({ stageId: 'cavern' });
    collect(cav, I(), I(), R.EVENT_FIRST + 1);
    assert(cav.stage.platforms[2].off, 'cave-in drops the middle ledge');
  });

  test('v1.2 lightning stuns fighters on BOTH rod platforms on the same tick; bass drop launches both', () => {
    const w = std({ stageId: 'storm' });
    collect(w, I(), I(), R.EVENT_FIRST - 30);
    const [a, b] = w.players;
    const [pa, pb] = [w.stage.platforms[2], w.stage.platforms[3]];
    a.x = pa.x + 35; a.y = pa.y - a.h; a.vy = 0; a.onGround = true; a.riding = 2;
    b.x = w.stage.width - a.x - b.w; b.y = pb.y - b.h; b.vy = 0; b.onGround = true; b.riding = 3;
    const zaps = collect(w, I(), I(), 40, 'zap');
    eq(zaps.length, 2, 'both zapped');
    eq(zaps[0].at, zaps[1].at, 'same tick');
    assert(a.stun > 0 && b.stun > 0, 'stunned');
    near(a.y, b.y, 1e-9, 'same bounce');
    const n = std({ stageId: 'neon' });
    const launched = collect(n, I(), I(), R.EVENT_FIRST + 1, 'launched');
    eq(launched.length, 2, 'both grounded fighters launched');
    eq(launched[0].at, launched[1].at);
  });

  test('v1.2 fairness: mirrored inputs give mirrored results with Standard rules (items, dodge, events)', () => {
    for (const id of ['docks', 'cavern', 'neon', 'storm']) {
      const w1 = std({ stageId: id });
      const w2 = std({ stageId: id });
      const W = w1.stage.width;
      const inp = (k, s) => {
        const h = (n) => SG.hash01(k * 31 + s * 7919 + n);
        return I({ left: h(1) < 0.35, right: h(2) > 0.6, jumpHeld: h(3) < 0.5, jumpPressed: h(4) < 0.06, dodgePressed: h(5) < 0.01 });
      };
      for (let k = 0; k < 2600; k++) {
        const a = inp(Math.floor(k / 9), 1);
        const b = inp(Math.floor(k / 11), 2);
        SG.stepWorld(w1, [a, b]);
        SG.stepWorld(w2, [mirrorIn(b), mirrorIn(a)]);
        for (let i = 0; i < 2; i++) {
          const p = w1.players[i];
          const q = w2.players[1 - i];
          if (Math.abs(p.x - (W - q.x - q.w)) > 1e-6 || Math.abs(p.y - q.y) > 1e-6 || p.score !== q.score || p.effect !== q.effect) {
            throw new Error(`${id}: mirror broke at tick ${k} for P${i + 1}`);
          }
        }
      }
      assert(w1.stats.pickups[0] + w1.stats.pickups[1] + w1.stats.stomps[0] + w1.stats.stomps[1] > 0, id + ' something happened');
    }
  });

  // ------------------------------------------------------------ chaos
  test('v1.2 chaos: low gravity jumps higher, turbo runs at 6, shrink narrows platforms symmetrically', () => {
    const apex = (o) => {
      const w = std(Object.assign({ stageId: 'meadow' }, o));
      const p = w.players[0];
      const y0 = p.y;
      let top = y0;
      step(w, I({ jumpPressed: true, jumpHeld: true }), I());
      for (let k = 0; k < 90; k++) { step(w, I({ jumpHeld: true }), I()); top = Math.min(top, p.y); }
      return y0 - top;
    };
    assert(apex({ rules: 'chaos', chaos: 'lowgrav' }) > apex({ rules: 'standard' }) * 1.4, 'low gravity');
    const t = std({ stageId: 'meadow', rules: 'chaos', chaos: 'turbo' });
    const x0 = t.players[0].x;
    step(t, I({ right: true }), I());
    near(t.players[0].x - x0, R.TURBO_SPEED, 1e-9, 'turbo speed');
    const s = std({ stageId: 'meadow', rules: 'chaos', chaos: 'shrink' });
    step(s, I(), I(), R.SHRINK_TICKS + 5);
    const W = s.stage.width;
    for (const pl of s.stage.platforms) {
      near(pl.w, pl.baseW * R.SHRINK_MIN, 1e-9, 'minimum width');
      const cx = pl.x + pl.w / 2;
      assert(s.stage.platforms.some((o) => Math.abs(o.x + o.w / 2 - (W - cx)) < 1e-9), 'still mirrored');
    }
  });

  test('v1.2 determinism: Standard and Chaos matches replay identically on every stage', () => {
    for (const def of SG.STAGES) {
      for (const rules of [{ rules: 'standard' }, { rules: 'chaos', chaos: SG.CHAOS[def.id.length % 3] }]) {
        const runOnce = () => {
          const w = SG.createWorld(Object.assign({ stageId: def.id, winScore: 99 }, rules));
          const A = SG.createAI(4, 3);
          const B = SG.createAI(5, 4);
          for (let k = 0; k < 2400; k++) SG.stepWorld(w, [A.think(w, 0), B.think(w, 1)]);
          return SG.hashWorld(w);
        };
        eq(runOnce(), runOnce(), def.id + ' ' + rules.rules);
      }
    }
  });

  test('v1.2 AI with Standard rules: dashes, grabs power-ups, and stronger levels still win', () => {
    let lo = 0;
    let hi = 0;
    let dashes = 0;
    let grabs = 0;
    for (const def of SG.STAGES) {
      const w = SG.createWorld({ stageId: def.id, winScore: 99, rules: 'standard' });
      const A = SG.createAI(1, 2);
      const B = SG.createAI(5, 3);
      for (let k = 0; k < 60 * 60; k++) {
        SG.stepWorld(w, [A.think(w, 0), B.think(w, 1)]);
        for (const e of w.events) {
          if (e.type === 'dash' && e.who === 1) dashes++;
          if (e.type === 'pickup' && e.who === 1) grabs++;
        }
      }
      lo += w.players[0].score;
      hi += w.players[1].score;
    }
    assert(hi > lo, `L5 (${hi}) beats L1 (${lo})`);
    assert(dashes > 0, 'AI uses the dodge-dash');
    assert(grabs > 0, 'AI goes for power-ups');
  });

  // ------------------------------------------------------------ recap + call-outs
  test('v1.2 call-outs and recap highlights come from real match data', () => {
    const w = play(SG.createWorld({ stageId: 'meadow', winScore: 3 }));
    const calls = [];
    const grab = (evs) => evs.filter((e) => e.type === 'callout').forEach((e) => calls.push(e.who + ':' + e.key));
    grab(forceStomp(w, 1));
    grab(forceStomp(w, 1)); // 0-2
    grab(forceStomp(w, 0));
    grab(forceStomp(w, 0)); // 2-2
    grab(forceStomp(w, 0)); // 3-2
    assert(calls.includes('1:double'), 'double: ' + calls);
    assert(calls.includes('0:comeback'), 'comeback call-out: ' + calls);
    assert(calls.includes('0:rampage'), 'three in a row: ' + calls);
    assert(calls.includes('1:revenge') === false, 'no revenge without being stomped first');
    while (w.phase !== 'matchEnd') step(w);
    const hl = SG.matchHighlights(w);
    const keys = hl.map((h) => h.key);
    const cb = hl.find((h) => h.key === 'hlComeback');
    assert(cb && cb.who === 0 && cb.n === 2, 'comeback from 2 down');
    assert(!keys.includes('hlClosest'), 'no "closest round" in a single-round match');
    assert(!keys.includes('hlSurvival'), 'no survival highlight for a 1-second match');
    assert(!keys.includes('hlLead'), 'lead changed only once');
    // best of 3 → closest round
    const s = play(SG.createWorld({ stageId: 'meadow', winScore: 2, bestOf: 3 }));
    const toPlaying = () => { while (s.phase !== 'playing' && s.phase !== 'matchEnd') step(s); };
    forceStomp(s, 0); forceStomp(s, 0); toPlaying(); // round 1: 2-0
    forceStomp(s, 0); forceStomp(s, 1); forceStomp(s, 1); toPlaying(); // round 2: 1-2
    forceStomp(s, 1); forceStomp(s, 0); forceStomp(s, 0); // round 3: 2-1
    while (s.phase !== 'matchEnd') step(s);
    const cl = SG.matchHighlights(s).find((h) => h.key === 'hlClosest');
    assert(cl && Math.abs(cl.a - cl.b) === 1, 'closest round has a 1-point margin');
    eq(s.stats.rounds.length, 3);
  });

  // ------------------------------------------------------------ game controller
  function make(opts) {
    const o = opts || {};
    let profile = o.profile || null;
    const log = [];
    const g = new SG.Game({
      load: () => o.settings || null,
      save: () => {},
      loadProfile: () => profile,
      saveProfile: (p) => { profile = p; },
      sfx: (n) => log.push(n),
      seed: () => 42,
    });
    return { g, log, profile: () => profile };
  }
  const press = (g, code) => { g.keyDown(code, false); g.keyUp(code); };
  const ticks = (g, n) => { for (let i = 0; i < n; i++) g.tick(); };
  const idx = (g, id) => g.menuItems().findIndex((it) => it.id === id);
  function finishMatch(g, winner) {
    ticks(g, C.COUNTDOWN_TICKS + 1);
    for (let k = 0; k < g.session.world.opts.winScore; k++) {
      setupStomp(g.session.world, winner);
      g.tick();
    }
    for (let k = 0; k < 400 && g.top() !== 'results'; k++) g.tick();
    eq(g.top(), 'results');
  }

  test('v1.2 unlocks: finished matches unlock cosmetics; locked ones cannot be picked; practice never counts', () => {
    const { g, profile } = make();
    g.settings.setup.winScore = 1;
    g.settings.setup.rules = 'classic';
    g.cycleCosmetic(0, 'skin', 1);
    eq(g.profile.sel[0].skin, 'ember', 'only the default is unlocked');
    for (let m = 0; m < 3; m++) {
      g.startMatch();
      finishMatch(g, m % 2);
    }
    eq(profile().matches, 3);
    eq(profile().stomps, 3);
    assert(g.toast && /Magma/.test(g.toast.text), 'unlock announced: ' + (g.toast && g.toast.text));
    g.cycleCosmetic(0, 'skin', 1);
    eq(g.profile.sel[0].skin, 'magma');
    eq(SG.palFor(0).body, SG.SKINS[0][1].pal.body, 'renderer uses the selection');
    // practice / tutorial are not recorded
    const before = JSON.stringify(g.profile);
    eq(SG.recordMatch(g.profile, { mode: 'practice', slots: [0], stats: { stomps: [5, 0], dodges: [0, 0], pickups: [0, 0] } }).length, 0);
    eq(JSON.stringify(g.profile), before, 'practice changes nothing');
    // a hand-edited save cannot select a locked item
    const p2 = SG.sanitizeProfile({ matches: 0, sel: [{ skin: 'rose', fx: 'hearts', pose: 'flex' }] });
    eq(JSON.stringify(p2.sel[0]), JSON.stringify({ skin: 'ember', fx: 'stars', pose: 'cheer' }));
    // vs CPU win on level 3 unlocks Confetti
    const c = make().g;
    c.settings.setup = Object.assign(c.settings.setup, { mode: 'cpu', cpuLevel: 3, winScore: 1, rules: 'classic' });
    c.startMatch(1);
    finishMatch(c, 0);
    assert(SG.isUnlocked(c.profile, 'beatCpu3'), 'confetti unlocked');
  });

  test('v1.2 cosmetics never change the simulation', () => {
    const runOnce = () => {
      const w = SG.createWorld({ stageId: 'storm', rules: 'standard', winScore: 99 });
      const A = SG.createAI(3, 9);
      const B = SG.createAI(4, 10);
      for (let k = 0; k < 1500; k++) SG.stepWorld(w, [A.think(w, 0), B.think(w, 1)]);
      return SG.hashWorld(w);
    };
    const saved = SG.profile;
    SG.profile = SG.defaultProfile();
    const h1 = runOnce();
    SG.profile = Object.assign(SG.defaultProfile(), { sel: [{ skin: 'rose', fx: 'bolts', pose: 'flex' }, { skin: 'night', fx: 'hearts', pose: 'spin' }] });
    const h2 = runOnce();
    SG.profile = saved;
    eq(h1, h2);
  });

  test('v1.2 tutorial: every step is completed by really doing it, then it unlocks Hearts', () => {
    const { g, profile } = make();
    press(g, 'Enter');
    g.cursor.main = idx(g, 'tutorial');
    press(g, 'Enter');
    eq(g.top(), 'play');
    const s = g.session;
    const w = s.world;
    eq(s.opts.mode, 'tutorial');
    ticks(g, C.COUNTDOWN_TICKS + 1);
    eq(SG.TUTORIAL[s.tut.step], 'move');
    g.keyDown('KeyD', false); ticks(g, 30); g.keyUp('KeyD');
    eq(s.tut.step, 0, 'not enough walking yet');
    g.keyDown('KeyD', false); ticks(g, 20); g.keyUp('KeyD');
    eq(SG.TUTORIAL[s.tut.step], 'jump');
    press(g, 'KeyW'); ticks(g, 40);
    press(g, 'KeyW'); ticks(g, 40);
    eq(SG.TUTORIAL[s.tut.step], 'platform');
    g.keyDown('KeyA', false); ticks(g, 40); g.keyUp('KeyA'); // under the left platform
    g.keyDown('KeyW', false); ticks(g, 50); g.keyUp('KeyW');
    eq(SG.TUTORIAL[s.tut.step], 'dodge', 'landed on a platform');
    press(g, 'KeyS'); ticks(g, 80);
    press(g, 'KeyS'); ticks(g, 80);
    eq(SG.TUTORIAL[s.tut.step], 'stomp');
    setupStomp(w, 0); ticks(g, 2);
    eq(SG.TUTORIAL[s.tut.step], 'item');
    ticks(g, 2);
    assert(w.item && w.item.state === 'live', 'tutorial puts a power-up out');
    const me = w.players[0];
    me.invuln = 0; me.x = w.item.x - 4; me.y = w.stage.groundY - me.h; me.vy = 0; me.onGround = true; me.riding = -1;
    ticks(g, 2);
    assert(s.tut.done, 'tutorial complete');
    assert(profile().tutorial, 'recorded');
    assert(SG.isUnlocked(g.profile, 'tutorial') && /Hearts/.test(g.toast.text), 'Hearts unlocked');
    eq(g.profile.matches, 0, 'the tutorial is not a match record');
    press(g, 'Enter');
    eq(g.top(), 'main');
  });

  test('v1.2 rematch · swap sides puts P1 on the right; plain rematch keeps the sides', () => {
    const { g } = make();
    g.settings.setup.winScore = 1;
    g.settings.setup.rules = 'classic';
    g.startMatch();
    eq(g.session.world.players[0].x, 150);
    finishMatch(g, 0);
    ticks(g, 31);
    g.cursor.results = idx(g, 'swap');
    press(g, 'Enter');
    eq(g.top(), 'play');
    const w = g.session.world;
    eq(w.players[0].x, w.stage.width - 150 - C.PLAYER_W, 'P1 starts on the right');
    eq(w.players[0].facing, -1, 'and faces the middle');
    eq(w.players[1].x, 150);
    finishMatch(g, 1);
    ticks(g, 31);
    g.cursor.results = idx(g, 'rematch');
    press(g, 'Enter');
    eq(g.session.world.players[0].x, w.stage.width - 150 - C.PLAYER_W, 'rematch keeps the swap');
  });

  test('v1.2 settings: old saves get free dodge keys; new options are validated; rules in setup', () => {
    const { g } = make({ settings: { keys: { p1: { left: 'KeyA', right: 'KeyD', jump: 'KeyS' }, p2: { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp' } }, fx: 'weird', outlines: 'yes', setup: { rules: 'chaos', chaos: 'bad' } } });
    const k = g.settings.keys;
    eq(k.p1.jump, 'KeyS', 'saved keys kept');
    const all = ['p1', 'p2'].flatMap((pl) => SG.ACTIONS.map((a) => k[pl][a]));
    eq(new Set(all).size, 8, 'no duplicates: ' + all);
    eq(g.settings.fx, 'full');
    eq(g.settings.outlines, false);
    eq(g.settings.setup.rules, 'chaos');
    eq(g.settings.setup.chaos, 'lowgrav');
    eq(make().g.settings.setup.rules, 'standard', 'Standard is the default');
    // the setup screen offers Rules (+ Chaos Rule only with Chaos)
    const h = make().g;
    h.openSetup('versus');
    assert(idx(h, 'rules') >= 0 && idx(h, 'chaos') < 0, 'rules row');
    h.settings.setup.rules = 'chaos';
    assert(idx(h, 'chaos') >= 0, 'chaos row');
    // the controls screen rebinds dodge too
    h.stack = ['main', 'controls'];
    assert(idx(h, 'p1dodge') >= 0 && idx(h, 'p2dodge') >= 0, 'dodge rebindable');
  });

  test('v1.2 dodge input: keyboard S / ↓, controller X, touch button (only when the rules have dodge)', () => {
    const { g } = make();
    g.settings.setup.mode = 'cpu';
    g.startMatch(1);
    ticks(g, C.COUNTDOWN_TICKS + 1);
    const dashes = [];
    const orig = g.hooks.onWorldEvents;
    g.hooks.onWorldEvents = (evs) => { for (const e of evs) if (e.type === 'dash' && e.who === 0) dashes.push(e); };
    press(g, 'KeyS'); ticks(g, 80);
    press(g, 'ArrowDown'); ticks(g, 80); // 1P modes: either key set
    press(g, 'Pad0X'); ticks(g, 80);
    assert(g.touchButtons().some((b) => b.code === 'Touch0Dodge'), 'touch dodge button');
    g.keyDown('Touch0Dodge', false); ticks(g, 1); g.keyUp('Touch0Dodge'); ticks(g, 80);
    eq(dashes.length, 4);
    g.hooks.onWorldEvents = orig;
    const c = make().g;
    c.settings.setup.rules = 'classic';
    c.startMatch(1);
    assert(!c.touchButtons().some((b) => /Dodge/.test(b.code)), 'no dodge button with Classic rules');
  });
};
