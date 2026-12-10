// Regression tests for bugs found in the QA pass of 2026-12-11 (see DEVELOPMENT.md, "Bug log").
'use strict';
module.exports = function (SG, { test, assert, eq, I }) {
  const R = SG.R;

  // BUG-1: on Crystal Cavern a power-up could spawn on the centre ledge and was left hanging in
  // mid-air while the cave-in removed that ledge (tick 900 of every Standard match).
  test('bugfix: pickups never sit on a platform that a stage event removes', () => {
    for (const def of SG.STAGES) {
      const w = SG.createWorld({ stageId: def.id, rules: 'standard', winScore: 99 });
      const removed = def.event && def.event.kind === 'drop' ? def.event.platforms : [];
      for (const s of SG.itemSpots(w.stage)) {
        for (const i of removed) {
          const pl = w.stage.platforms[i];
          const onIt = Math.abs(s.y + R.ITEM_SIZE + 14 - pl.baseY) < 1e-9 && s.x >= pl.baseX && s.x + R.ITEM_SIZE <= pl.baseX + pl.baseW;
          assert(!onIt, def.id + ': spot on removable platform ' + i);
        }
      }
      // play 2 minutes: whenever a platform is removed, no pickup rests on it
      for (let k = 0; k < 180 + 7200; k++) {
        SG.stepWorld(w, null);
        if (!w.item) continue;
        for (const i of removed) {
          const pl = w.stage.platforms[i];
          if (!pl.off) continue;
          const over = w.item.x + w.item.w > pl.x && w.item.x < pl.x + pl.w && Math.abs(w.item.y + w.item.h + 14 - pl.y) < 1e-9;
          assert(!over, `${def.id}: pickup hanging over removed platform ${i} at tick ${w.tick}`);
        }
      }
    }
    eq(SG.itemSpots(SG.createWorld({ stageId: 'cavern', rules: 'standard' }).stage).length, 2, 'cavern: ground + top platform');
  });

  // BUG-4 (documentation): the docs said the dash is evasive "after its first 2 ticks"; the rule is
  // ticks 1–7 of the 10-tick dash. Pin the real window so docs and code cannot drift apart again.
  test('bugfix: dodge-dash evasion window is ticks 1-7 of 10', () => {
    const w = SG.createWorld({ rules: 'standard', winScore: 99 });
    while (w.phase === 'countdown') SG.stepWorld(w, null);
    const seq = [];
    SG.stepWorld(w, [I({ dodgePressed: true }), I()]);
    for (let k = 0; k < R.DASH_TICKS; k++) {
      seq.push(SG.evasive(w.players[0]) ? 1 : 0);
      SG.stepWorld(w, [I(), I()]);
    }
    eq(seq.join(''), '1111111000');
  });

  // BUG-5: after finishing the tutorial, controller A (= jump) or a jump key rebound to Space quit to
  // the menu, because those are also "ok" in menus. Only a key that is not a game control leaves.
  test('bugfix: finished tutorial is left with Enter, not with a jump button', () => {
    const done = (setup) => {
      const g = new SG.Game({ load: () => null });
      if (setup) setup(g);
      g.startTutorial();
      for (let i = 0; i < 200; i++) g.tick();
      g.session.tut.done = true;
      g.session.tut.step = SG.TUTORIAL.length;
      return g;
    };
    let g = done();
    g.keyDown('Pad0A', false);
    eq(g.top(), 'play', 'controller A jumps');
    g.tick();
    assert(g.session.world.players[0].vy < 0, 'and the jump happened');
    g = done((x) => { x.settings.keys.p1.jump = 'Space'; });
    g.keyDown('Space', false);
    eq(g.top(), 'play', 'Space bound to jump');
    g = done();
    g.keyDown('Enter', false);
    eq(g.top(), 'main', 'Enter finishes');
  });

  // BUG-2: the How to Play screen is left with "ok" on its last page (touch screens send "ok" for a tap).
  test('bugfix: "ok" on the last How to Play page returns to the menu', () => {
    const g = new SG.Game({ load: () => null });
    g.stack = ['main', 'howto'];
    g.howPage = 0;
    g.enterScreen();
    const pages = SG.t('howPages').length;
    for (let k = 0; k < pages - 1; k++) g.menuKey('Enter', false);
    eq(g.howPage, pages - 1);
    eq(g.top(), 'howto');
    g.menuKey('Enter', false);
    eq(g.top(), 'main');
  });
};
