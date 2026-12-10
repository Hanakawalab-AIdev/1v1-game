// sim.js — deterministic match simulation. No DOM, no randomness, no wall-clock time.
// Every call to stepWorld() advances exactly one 1/60 s tick from explicit per-player inputs.
//
// Classic rules: player physics and player-vs-player rules are identical to the Day 1 prototype
// (plus moving-platform carrying, rounds/timer and presentation events).
// Standard / Chaos rules add, on top of that and identically for both players:
//   dodge-dash, centred pickups, timed stage events (always announced in advance) and, for Chaos,
//   one modifier (low gravity, shrinking platforms or turbo speed).
(function (root) {
  'use strict';
  const SG = root.SG;
  const C = SG.C;
  const R = SG.R;
  const clamp = SG.clamp;

  SG.RULES = ['standard', 'classic', 'chaos'];
  SG.CHAOS = ['lowgrav', 'shrink', 'turbo'];
  SG.ITEM_KINDS = ['speed', 'shield', 'jump'];

  // ===== Stage / platforms =====
  function motionOffset(m, time) {
    const t = (((time + m.phase) % m.period) + m.period) % m.period;
    const u = t / m.period;
    const tri = u < 0.5 ? u * 2 : 2 - u * 2;
    return m.range * (tri * tri * (3 - 2 * tri)); // smoothstep ping-pong in [0, range]
  }

  function placePlatform(pl, time, shrink) {
    // Chaos "shrink": every platform narrows around its own centre (mirrored twins stay mirrored).
    const w = shrink < 1 ? pl.baseW * shrink : pl.baseW;
    const inset = (pl.baseW - w) / 2;
    pl.w = w;
    if (!pl.move) {
      pl.x = pl.baseX + inset;
      pl.y = pl.baseY;
    } else if (pl.move.axis === 'x') {
      pl.x = pl.baseX + inset + pl.move.dir * motionOffset(pl.move, time);
      pl.y = pl.baseY;
    } else {
      pl.x = pl.baseX + inset;
      pl.y = pl.baseY - motionOffset(pl.move, time);
    }
  }

  SG.buildStage = function (def) {
    const W = def.width;
    const platforms = [];
    const add = (src, mirrored) => {
      const x = mirrored ? W - src.x - src.w : src.x;
      const move = src.move
        ? {
            axis: src.move.axis,
            range: src.move.range,
            period: src.move.period,
            phase: src.move.phase || 0,
            dir: src.move.axis === 'x' && mirrored ? -1 : 1,
          }
        : null;
      platforms.push({ baseX: x, baseY: src.y, baseW: src.w, w: src.w, h: C.PLATFORM_H, move, x, y: src.y, prevX: x, prevY: src.y, dx: 0, dy: 0, off: false });
    };
    for (const p of def.platforms) {
      add(p, false);
      if (p.mirror) add(p, true);
    }
    const stage = {
      def,
      id: def.id,
      width: W,
      groundY: def.groundY,
      platforms,
      spawns: [def.spawnX, W - def.spawnX - C.PLAYER_W],
      scrolling: W > C.VIEW_W,
      // rule parameters (Classic values; createWorld changes them for Standard / Chaos)
      gravity: C.GRAVITY,
      maxFall: C.MAX_FALL,
      speed: C.MOVE_SPEED,
      wind: 0,
      shrink: 1,
      dodge: false,
    };
    SG.resetPlatforms(stage, 0);
    return stage;
  };

  SG.resetPlatforms = function (stage, time) {
    for (const pl of stage.platforms) {
      placePlatform(pl, time, stage.shrink === undefined ? 1 : stage.shrink);
      pl.prevX = pl.x;
      pl.prevY = pl.y;
      pl.dx = 0;
      pl.dy = 0;
    }
  };

  SG.updatePlatforms = function (stage, time) {
    const shrink = stage.shrink === undefined ? 1 : stage.shrink;
    for (const pl of stage.platforms) {
      pl.prevX = pl.x;
      pl.prevY = pl.y;
      placePlatform(pl, time, shrink);
      pl.dx = pl.x - pl.prevX;
      pl.dy = pl.y - pl.prevY;
    }
  };

  // Where pickups appear: the centre line of the stage (equally far from both spawns), on the
  // ground or on a fixed platform that spans the centre. Platforms that a stage event removes
  // (cave-in / high tide) are skipped, so a pickup is never left hanging in mid-air.
  SG.itemSpots = function (stage) {
    const S = R.ITEM_SIZE;
    const cx = stage.width / 2 - S / 2;
    const spots = [{ x: cx, y: stage.groundY - S - 14 }];
    const e = stage.def && stage.def.event;
    const dropped = e && e.kind === 'drop' ? e.platforms : [];
    for (let i = 0; i < stage.platforms.length; i++) {
      const pl = stage.platforms[i];
      if (dropped.includes(i)) continue;
      if (pl.move || pl.baseX > stage.width / 2 - 20 || pl.baseX + pl.baseW < stage.width / 2 + 20) continue;
      spots.push({ x: cx, y: pl.baseY - S - 14 });
    }
    return spots;
  };

  // ===== Players =====
  SG.createPlayer = function (index, stage) {
    const p = { index, w: C.PLAYER_W, h: C.PLAYER_H, score: 0, invuln: 0 };
    SG.spawnPlayer(p, stage);
    return p;
  };

  SG.spawnPlayer = function (p, stage) {
    p.x = stage.spawns[p.index];
    p.y = stage.groundY - p.h;
    p.vx = 0;
    p.vy = 0;
    p.onGround = true;
    p.facing = p.x + p.w / 2 < stage.width / 2 ? 1 : -1;
    p.coyote = C.COYOTE_TICKS;
    p.jumpBuffer = 0;
    p.riding = -1;
    p.prevBottom = p.y + p.h;
    p.dash = 0;
    p.dashDir = 0;
    p.dashCd = 0;
    p.airDash = false;
    p.evaded = false;
    p.stun = 0;
    p.launch = 0;
    p.effect = ''; // being stomped costs you your power-up
    p.effectT = 0;
  };

  const moveSpeed = (p, stage) => (stage.speed || C.MOVE_SPEED) * (p.effect === 'speed' ? R.SPEED_MULT : 1);
  const jumpPower = (p) => (p.effect === 'jump' ? R.JUMP_BOOST : C.JUMP_POWER);
  SG.moveSpeed = moveSpeed;
  SG.jumpPower = jumpPower;

  // One player's movement: input → velocity → position → terrain. (Same order as Day 1.)
  SG.stepPlayer = function (p, input, stage, canAct, ev) {
    const wasGround = p.onGround;

    // Moving platform carry (before own movement, so a rider keeps their footing).
    if (p.riding >= 0) {
      const pl = stage.platforms[p.riding];
      if (pl.off) p.riding = -1; // the platform vanished under them: they fall
      else {
        p.x += pl.dx;
        p.y = pl.y - p.h;
      }
    }
    p.x = clamp(p.x, 0, stage.width - p.w);
    p.prevBottom = p.y + p.h;

    const act = canAct && !(p.stun > 0);
    const speed = moveSpeed(p, stage);
    p.vx = 0;
    if (act && input.left) p.vx -= speed;
    if (act && input.right) p.vx += speed;
    if (p.vx !== 0) p.facing = Math.sign(p.vx);

    // Dodge-dash (Standard / Chaos only): ground or air, cooldown, one air dash per jump.
    if (act && input.dodgePressed && stage.dodge && p.dash === 0 && p.dashCd === 0 && (p.onGround || !p.airDash)) {
      p.dash = R.DASH_TICKS;
      p.dashCd = R.DASH_COOLDOWN;
      p.dashDir = p.vx !== 0 ? Math.sign(p.vx) : p.facing || 1;
      p.evaded = false;
      if (!p.onGround) p.airDash = true;
      if (ev) ev.push({ type: 'dash', who: p.index, dir: p.dashDir, air: !p.onGround });
    }
    if (p.dash > 0) {
      p.vx = p.dashDir * R.DASH_SPEED;
      p.facing = p.dashDir;
    }
    p.x = clamp(p.x + p.vx + (stage.wind || 0), 0, stage.width - p.w);

    if (act && input.jumpPressed) p.jumpBuffer = C.JUMP_BUFFER_TICKS;
    if (p.jumpBuffer > 0 && p.coyote > 0) {
      p.vy = -jumpPower(p);
      p.onGround = false;
      p.coyote = 0;
      p.jumpBuffer = 0;
      p.dash = 0; // jumping cancels a dash
      p.launch = 0;
      if (ev) ev.push({ type: 'jump', who: p.index });
    }
    if (!input.jumpHeld && p.vy < 0 && !(p.stun > 0 || p.launch > 0)) p.vy *= C.JUMP_CUT;

    if (p.dash > 0 && !p.onGround) p.vy = 0; // air dash: a short horizontal glide
    else p.vy = Math.min(p.vy + (stage.gravity || C.GRAVITY), stage.maxFall || C.MAX_FALL);
    p.y += p.vy;

    const rodeOn = p.riding;
    const impact = p.vy;
    p.onGround = false;
    p.riding = -1;
    const bottom = p.y + p.h;
    if (bottom >= stage.groundY) {
      p.y = stage.groundY - p.h;
      p.vy = 0;
      p.onGround = true;
    } else if (p.vy >= 0) {
      // One-way platforms: land only when coming from above (pass through from below).
      let best = -1;
      for (let i = 0; i < stage.platforms.length; i++) {
        const pl = stage.platforms[i];
        if (pl.off || !(p.x + p.w > pl.x && p.x < pl.x + pl.w)) continue;
        const topBefore = i === rodeOn ? pl.y : pl.prevY;
        if (p.prevBottom <= topBefore && bottom >= pl.y && (best < 0 || pl.y < stage.platforms[best].y)) best = i;
      }
      if (best >= 0) {
        p.y = stage.platforms[best].y - p.h;
        p.vy = 0;
        p.onGround = true;
        p.riding = best;
      }
    }
    if (ev && p.onGround && !wasGround) ev.push({ type: 'land', who: p.index, speed: impact });

    p.coyote = p.onGround ? C.COYOTE_TICKS : Math.max(0, p.coyote - 1);
    p.jumpBuffer = Math.max(0, p.jumpBuffer - 1);
    if (p.invuln > 0) p.invuln--;
    if (p.dash > 0) p.dash--;
    if (p.dashCd > 0) p.dashCd--;
    if (p.onGround) p.airDash = false;
    if (p.stun > 0) p.stun--;
    if (p.launch > 0) p.launch--;
    if (p.effectT > 0 && --p.effectT === 0) {
      if (ev) ev.push({ type: 'effectEnd', who: p.index, kind: p.effect });
      p.effect = '';
    }
  };

  const overlaps = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  SG.overlaps = overlaps;

  // A dashing player cannot be stomped during the first frames of the dash.
  const evasive = (p) => p.dash > R.DASH_EVADE;
  SG.evasive = evasive;
  const stompGeometry = (top, bottom) => top.vy > 0 && top.prevBottom <= bottom.y + C.STOMP_TOLERANCE;
  // Stomp: was above the victim's head last tick, is falling, and the victim is not protected.
  const isStomp = (top, bottom) => stompGeometry(top, bottom) && bottom.invuln === 0 && !evasive(bottom);
  SG.isStomp = isStomp;

  // Player-vs-player, evaluated once after BOTH players moved (no update-order advantage).
  SG.resolvePlayers = function (a, b, stage, ev) {
    if (!overlaps(a, b)) return null;
    const aStomps = isStomp(a, b);
    const bStomps = isStomp(b, a);
    if (aStomps !== bStomps) {
      const top = aStomps ? a : b;
      const bottom = aStomps ? b : a;
      const hitX = bottom.x + bottom.w / 2;
      const hitY = bottom.y;
      const victimFacing = bottom.facing;
      const fall = top.vy;
      top.vy = -C.STOMP_BOUNCE;
      top.onGround = false;
      top.coyote = 0;
      top.riding = -1;
      if (bottom.effect === 'shield') {
        // Shield pickup: the stomp is blocked (no point, no respawn) and the shield breaks.
        bottom.effect = '';
        bottom.effectT = 0;
        bottom.invuln = R.SHIELD_INVULN;
        if (ev) ev.push({ type: 'shieldBreak', top: top.index, bottom: bottom.index, x: hitX, y: hitY });
        return null;
      }
      const revenge = top.invuln > 0;
      SG.spawnPlayer(bottom, stage);
      bottom.invuln = C.RESPAWN_INVULN;
      if (ev) ev.push({ type: 'stomp', top: top.index, bottom: bottom.index, x: hitX, y: hitY, facing: victimFacing, fall, revenge });
      return { top: top.index, bottom: bottom.index, fall, revenge };
    }
    // A stomp slipped past by a dodge-dash (reported once per dash, for feedback and stats).
    if (ev) {
      for (const [top, bottom] of [[a, b], [b, a]]) {
        if (stompGeometry(top, bottom) && bottom.invuln === 0 && evasive(bottom) && !bottom.evaded) {
          bottom.evaded = true;
          ev.push({ type: 'evade', who: bottom.index, x: bottom.x + bottom.w / 2, y: bottom.y });
        }
      }
    }
    // Not a stomp → push apart by half the overlap each (fair).
    const overlapX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
    const dir = a.x + a.w / 2 <= b.x + b.w / 2 ? -1 : 1;
    a.x += (dir * overlapX) / 2;
    b.x -= (dir * overlapX) / 2;
    a.x = clamp(a.x, 0, stage.width - a.w);
    b.x = clamp(b.x, 0, stage.width - b.w);
    if (ev) ev.push({ type: 'bump', x: (a.x + b.x + a.w) / 2, y: Math.max(a.y, b.y) + 20, strength: overlapX });
    return null;
  };

  // ===== Match / rounds =====
  // opts: { stageId, mode, winScore (0 = endless), bestOf (1/3/5), timeLimit (s, 0 = off), cpuLevel,
  //         rules ('classic' | 'standard' | 'chaos'), chaos ('lowgrav' | 'shrink' | 'turbo'),
  //         swap (spawn sides swapped), tutorial (no automatic pickups / events) }
  SG.createWorld = function (opts) {
    const o = Object.assign({ stageId: 'meadow', mode: 'versus', winScore: 5, bestOf: 1, timeLimit: 0, cpuLevel: 3, rules: 'classic', chaos: 'lowgrav', swap: false, tutorial: false }, opts || {});
    if (!SG.RULES.includes(o.rules)) o.rules = 'classic';
    if (!SG.CHAOS.includes(o.chaos)) o.chaos = 'lowgrav';
    const stage = SG.buildStage(SG.getStageDef(o.stageId));
    if (o.swap) stage.spawns.reverse();
    const extras = o.rules !== 'classic';
    stage.dodge = extras;
    if (o.rules === 'chaos') {
      if (o.chaos === 'lowgrav') { stage.gravity = R.LOWGRAV; stage.maxFall = R.LOWGRAV_FALL; }
      if (o.chaos === 'turbo') stage.speed = R.TURBO_SPEED;
    }
    const w = {
      opts: o,
      stage,
      players: [SG.createPlayer(0, stage), SG.createPlayer(1, stage)],
      roundWins: [0, 0],
      round: 1,
      matchWinner: -1,
      totalTicks: 0,
      items: extras && !o.tutorial,
      events: [],
      stats: {
        stomps: [0, 0], longestStreak: [0, 0], streak: [0, 0], lastStomp: [-1e9, -1e9],
        dodges: [0, 0], pickups: [0, 0], blocked: [0, 0], revenge: [0, 0], dives: [0, 0],
        longestLife: [0, 0], lifeStart: [0, 0], comeback: [0, 0], roundDeficit: [0, 0],
        leadChanges: 0, leader: -1, rounds: [],
      },
    };
    w.useEvents = extras && !o.tutorial && !!stage.def.event;
    startRound(w);
    return w;
  };

  SG.roundsToWin = (w) => Math.ceil((w.opts.bestOf || 1) / 2);

  function startRound(w) {
    w.phase = 'countdown';
    w.countdown = C.COUNTDOWN_TICKS;
    w.tick = 0;
    w.time = 0;
    w.phaseTimer = 0;
    w.suddenDeath = false;
    w.roundWinner = -1;
    w.endReason = '';
    const s = w.stats;
    s.streak = [0, 0];
    s.lastStomp = [-1e9, -1e9];
    s.roundDeficit = [0, 0];
    s.comebackCalled = [false, false];
    s.leader = -1;
    // pickups: one at a time, always on the centre line
    w.item = null;
    w.itemNext = R.ITEM_FIRST;
    w.itemSeq = 0;
    // stage event state
    w.ev = { phase: 'idle', t: 0, n: 0, next: R.EVENT_FIRST, dir: 1 };
    w.stage.wind = 0;
    w.stage.shrink = 1;
    for (const pl of w.stage.platforms) pl.off = false;
    SG.resetPlatforms(w.stage, 0);
    for (const p of w.players) {
      p.score = 0;
      p.invuln = 0;
      SG.spawnPlayer(p, w.stage);
    }
    w.events.push({ type: 'roundStart', round: w.round });
  }

  function closeLife(w, i) {
    const s = w.stats;
    s.longestLife[i] = Math.max(s.longestLife[i], w.totalTicks - s.lifeStart[i]);
    s.lifeStart[i] = w.totalTicks;
  }

  function endRound(w, winner, reason) {
    w.phase = 'roundEnd';
    w.phaseTimer = 0;
    w.roundWinner = winner;
    w.endReason = reason;
    w.roundWins[winner]++;
    const s = w.stats;
    closeLife(w, 0);
    closeLife(w, 1);
    s.comeback[winner] = Math.max(s.comeback[winner], s.roundDeficit[winner]);
    s.rounds.push({ score: [w.players[0].score, w.players[1].score], winner, ticks: w.tick, reason });
    w.item = null;
    w.stage.wind = 0;
    if (w.roundWins[winner] >= SG.roundsToWin(w)) w.matchWinner = winner;
    w.events.push({ type: 'roundEnd', winner, reason, matchOver: w.matchWinner >= 0 });
  }

  // ----- pickups
  SG.spawnItem = function (w, kind, x, y, live) {
    w.item = { kind, x, y, w: R.ITEM_SIZE, h: R.ITEM_SIZE, state: live ? 'live' : 'warn', t: live ? R.ITEM_WARN : 0 };
    w.events.push({ type: live ? 'itemLive' : 'itemSpawn', kind, x: x + R.ITEM_SIZE / 2, y: y + R.ITEM_SIZE / 2 });
    return w.item;
  };

  function stepItems(w, ev) {
    const gap = w.opts.rules === 'chaos' && w.opts.chaos === 'turbo' ? R.ITEM_GAP / 2 : R.ITEM_GAP;
    if (w.items && !w.item && w.tick >= w.itemNext) {
      const spots = SG.itemSpots(w.stage);
      const spot = spots[(w.itemSeq + w.round) % spots.length];
      const kind = SG.ITEM_KINDS[(w.itemSeq + w.round - 1) % SG.ITEM_KINDS.length];
      w.itemSeq++;
      SG.spawnItem(w, kind, spot.x, spot.y, false);
    }
    const it = w.item;
    if (!it) return;
    it.t++;
    if (it.state === 'warn') {
      if (it.t >= R.ITEM_WARN) {
        it.state = 'live';
        ev.push({ type: 'itemLive', kind: it.kind, x: it.x + it.w / 2, y: it.y + it.h / 2 });
      }
      return;
    }
    // Collected by touching it. Blinking (just-respawned) players cannot collect, and if both
    // fighters reach it on the same tick nobody gets it.
    const takers = w.players.filter((p) => p.invuln === 0 && overlaps(p, it));
    const done = () => { w.item = null; w.itemNext = w.tick + gap; };
    if (takers.length === 2) {
      ev.push({ type: 'itemContested', x: it.x + it.w / 2, y: it.y + it.h / 2 });
      done();
    } else if (takers.length === 1) {
      const p = takers[0];
      p.effect = it.kind;
      p.effectT = it.kind === 'shield' ? R.SHIELD_TICKS : R.EFFECT_TICKS;
      w.stats.pickups[p.index]++;
      ev.push({ type: 'pickup', who: p.index, kind: it.kind, x: it.x + it.w / 2, y: it.y + it.h / 2 });
      done();
    } else if (it.t >= R.ITEM_WARN + R.ITEM_LIFE) {
      ev.push({ type: 'itemExpire', x: it.x + it.w / 2, y: it.y + it.h / 2 });
      done();
    }
  }

  // ----- stage events (announced EVENT_WARN ticks before they start)
  function eventTargets(w) {
    const e = w.stage.def.event;
    return (e && e.platforms) || [];
  }

  function stepEvent(w, ev) {
    const def = w.stage.def.event;
    const E = w.ev;
    if (E.phase === 'idle') {
      if (w.tick >= E.next - R.EVENT_WARN) {
        E.phase = 'warn';
        E.t = 0;
        ev.push({ type: 'eventWarn', kind: def.kind, name: def.name || def.kind, dir: E.dir, platforms: eventTargets(w) });
      }
      return;
    }
    E.t++;
    if (E.phase === 'warn') {
      if (E.t >= R.EVENT_WARN) {
        E.phase = 'active';
        E.t = 0;
        ev.push({ type: 'eventStart', kind: def.kind, name: def.name || def.kind, dir: E.dir, platforms: eventTargets(w) });
        if (def.kind === 'wind') w.stage.wind = E.dir * R.WIND;
        if (def.kind === 'drop') for (const i of def.platforms) w.stage.platforms[i].off = true;
        if (def.kind === 'bass') {
          for (const p of w.players) {
            if (!p.onGround) continue;
            p.vy = -R.BASS_HOP;
            p.onGround = false;
            p.riding = -1;
            p.coyote = 0;
            p.launch = R.LAUNCH_TICKS;
            ev.push({ type: 'launched', who: p.index });
          }
        }
      }
      return;
    }
    if (E.t >= def.dur) {
      E.phase = 'idle';
      E.n++;
      E.next = w.tick + R.EVENT_GAP;
      E.dir = -E.dir;
      w.stage.wind = 0;
      if (def.kind === 'drop') for (const i of def.platforms) w.stage.platforms[i].off = false;
      ev.push({ type: 'eventEnd', kind: def.kind });
    }
  }

  // Lightning: anyone standing on an electrified platform is bounced and stunned (not while blinking).
  function applyZap(w, ev) {
    const def = w.stage.def.event;
    if (!w.useEvents || def.kind !== 'zap' || w.ev.phase !== 'active') return;
    for (const p of w.players) {
      if (p.invuln > 0 || p.stun > 0 || !p.onGround || !def.platforms.includes(p.riding)) continue;
      p.vy = -R.ZAP_BOUNCE;
      p.onGround = false;
      p.riding = -1;
      p.coyote = 0;
      p.dash = 0;
      p.stun = R.ZAP_STUN;
      p.launch = R.LAUNCH_TICKS;
      ev.push({ type: 'zap', who: p.index, x: p.x + p.w / 2, y: p.y + p.h });
    }
  }

  function scoreStomp(w, hit, ev) {
    const top = w.players[hit.top];
    const bottom = w.players[hit.bottom];
    top.score++;
    const s = w.stats;
    s.stomps[hit.top]++;
    s.streak[hit.top]++;
    s.streak[hit.bottom] = 0;
    s.longestStreak[hit.top] = Math.max(s.longestStreak[hit.top], s.streak[hit.top]);
    closeLife(w, hit.bottom);
    // skill call-outs (feedback only: no bonus points)
    const calls = [];
    if (s.streak[hit.top] >= 3) calls.push('rampage');
    else if (s.streak[hit.top] === 2 && w.totalTicks - s.lastStomp[hit.top] <= R.COMBO_TICKS) calls.push('double');
    if (hit.revenge) { calls.push('revenge'); s.revenge[hit.top]++; }
    if (hit.fall >= 12) { calls.push('dive'); s.dives[hit.top]++; }
    s.lastStomp[hit.top] = w.totalTicks;
    // comeback tracking: the biggest deficit each player faced this round
    for (let i = 0; i < 2; i++) s.roundDeficit[i] = Math.max(s.roundDeficit[i], w.players[1 - i].score - w.players[i].score);
    if (top.score === bottom.score && s.roundDeficit[hit.top] >= 2 && !s.comebackCalled[hit.top]) {
      s.comebackCalled[hit.top] = true;
      calls.push('comeback');
    }
    const leader = top.score > bottom.score ? hit.top : top.score < bottom.score ? hit.bottom : -1;
    if (leader >= 0 && s.leader >= 0 && leader !== s.leader) s.leadChanges++;
    if (leader >= 0) s.leader = leader;
    ev.push({ type: 'score', who: hit.top, score: top.score });
    for (const key of calls) ev.push({ type: 'callout', who: hit.top, key });
    const winScore = w.opts.winScore || 0;
    if (w.suddenDeath) endRound(w, hit.top, 'sudden');
    else if (winScore > 0 && top.score >= winScore) endRound(w, hit.top, 'score');
  }

  SG.stepWorld = function (w, inputs) {
    w.events = [];
    const ev = w.events;
    const extras = w.opts.rules !== 'classic';

    if (w.phase === 'countdown') {
      w.countdown--;
      if (w.countdown <= 0) {
        w.phase = 'playing';
        w.stats.lifeStart = [w.totalTicks, w.totalTicks];
        ev.push({ type: 'go' });
      } else if (w.countdown % C.TICK_RATE === 0) {
        ev.push({ type: 'count', n: w.countdown / C.TICK_RATE });
      }
    } else if (w.phase === 'playing') {
      w.tick++;
      w.totalTicks++;
      const limit = (w.opts.timeLimit || 0) * C.TICK_RATE;
      if (limit > 0 && !w.suddenDeath && w.tick >= limit) {
        const [a, b] = w.players;
        if (a.score !== b.score) endRound(w, a.score > b.score ? 0 : 1, 'time');
        else {
          w.suddenDeath = true;
          ev.push({ type: 'suddenDeath' });
        }
      }
      if (w.phase === 'playing') {
        if (w.useEvents) stepEvent(w, ev);
        if (w.opts.rules === 'chaos' && w.opts.chaos === 'shrink') {
          w.stage.shrink = 1 - (1 - R.SHRINK_MIN) * Math.min(1, w.tick / R.SHRINK_TICKS);
        }
      }
    } else {
      w.phaseTimer++;
    }

    const canAct = w.phase === 'playing';
    w.time++;
    SG.updatePlatforms(w.stage, w.time);
    const NO = SG.NO_INPUT;
    SG.stepPlayer(w.players[0], (inputs && inputs[0]) || NO, w.stage, canAct, ev);
    SG.stepPlayer(w.players[1], (inputs && inputs[1]) || NO, w.stage, canAct, ev);

    if (canAct) {
      if (extras) applyZap(w, ev);
      const hit = SG.resolvePlayers(w.players[0], w.players[1], w.stage, ev);
      for (const e of ev) {
        if (e.type === 'evade') w.stats.dodges[e.who]++;
        if (e.type === 'shieldBreak') w.stats.blocked[e.bottom]++;
      }
      if (hit) scoreStomp(w, hit, ev);
      if (extras && w.phase === 'playing') stepItems(w, ev);
    }

    if (w.phase === 'roundEnd' && w.phaseTimer >= C.ROUND_END_TICKS) {
      if (w.matchWinner >= 0) {
        w.phase = 'matchEnd';
        w.phaseTimer = 0;
        ev.push({ type: 'matchEnd', winner: w.matchWinner });
      } else {
        w.round++;
        startRound(w);
      }
    }
    return ev;
  };

  // Compact state fingerprint for determinism tests, online desync checks and the debug overlay.
  SG.hashWorld = function (w) {
    const r = (v) => Math.round(v * 1e6) / 1e6;
    const ps = w.players.map((p) => [r(p.x), r(p.y), r(p.vx), r(p.vy), p.score, p.invuln, p.coyote, p.jumpBuffer, p.riding,
      p.dash, p.dashCd, p.stun, p.effect, p.effectT].join(','));
    const it = w.item ? [w.item.kind, w.item.state, w.item.t, r(w.item.x), r(w.item.y)].join(',') : '-';
    const e = w.ev ? [w.ev.phase, w.ev.t, w.ev.n].join(',') : '-';
    return [w.phase, w.tick, w.time, w.round, w.roundWins.join('/'), ps.join('|'), it, e, r(w.stage.shrink || 1)].join(';');
  };

  // Highlights for the post-match recap — every line is backed by recorded match data.
  SG.matchHighlights = function (w) {
    const s = w.stats;
    const out = [];
    const best = (arr) => (arr[0] === arr[1] ? -1 : arr[0] > arr[1] ? 0 : 1);
    const win = w.matchWinner;
    if (win >= 0 && s.comeback[win] >= 2) out.push({ key: 'hlComeback', who: win, n: s.comeback[win] });
    if (s.rounds.length >= 2) {
      let ci = 0;
      s.rounds.forEach((rd, i) => {
        const m = Math.abs(rd.score[0] - rd.score[1]);
        const cm = Math.abs(s.rounds[ci].score[0] - s.rounds[ci].score[1]);
        if (m < cm || (m === cm && rd.ticks > s.rounds[ci].ticks)) ci = i;
      });
      const rd = s.rounds[ci];
      out.push({ key: 'hlClosest', round: ci + 1, a: rd.score[0], b: rd.score[1] });
    }
    const life = best(s.longestLife);
    if (Math.max(s.longestLife[0], s.longestLife[1]) >= C.TICK_RATE * 5) {
      out.push({ key: 'hlSurvival', who: life >= 0 ? life : -1, ticks: Math.max(s.longestLife[0], s.longestLife[1]) });
    }
    const streak = best(s.longestStreak);
    if (streak >= 0 && s.longestStreak[streak] >= 3) out.push({ key: 'hlStreak', who: streak, n: s.longestStreak[streak] });
    if (s.leadChanges >= 2) out.push({ key: 'hlLead', n: s.leadChanges });
    if (s.dodges[0] + s.dodges[1] > 0) out.push({ key: 'hlDodges', a: s.dodges[0], b: s.dodges[1] });
    if (s.blocked[0] + s.blocked[1] > 0) out.push({ key: 'hlBlocked', a: s.blocked[0], b: s.blocked[1] });
    if (s.revenge[0] + s.revenge[1] > 0) out.push({ key: 'hlRevenge', a: s.revenge[0], b: s.revenge[1] });
    if (s.pickups[0] + s.pickups[1] > 0) out.push({ key: 'hlItems', a: s.pickups[0], b: s.pickups[1] });
    return out;
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
