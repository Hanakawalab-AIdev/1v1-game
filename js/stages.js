// stages.js — stage definitions. Each stage lists its LEFT half (plus centred pieces);
// entries with `mirror: true` get an automatically mirrored twin, so every stage is
// left/right symmetric by construction (horizontal motion is mirrored too).
//
// move: { axis: 'x' | 'y', range: px, period: ticks, phase: ticks }
//   axis x: platform travels `range` px away from its authored x (mirrored twin travels the other way)
//   axis y: platform rises `range` px above its authored y and comes back
//   Motion is a smoothstep ping-pong of the round tick counter → fully deterministic.
//
// event (Standard / Chaos rules only): a timed stage event, announced SG.R.EVENT_WARN ticks early.
//   wind: a gust pushes everyone the same way (direction alternates every gust)
//   drop: the listed platforms (built indices) vanish for `dur` ticks
//   zap:  the listed platforms are electrified; anyone standing on them is bounced and stunned
//   bass: a shockwave launches every grounded fighter upward
// Targets are always mirrored pairs or centred platforms, so no side is favoured.
(function (root) {
  'use strict';
  const SG = root.SG;

  SG.STAGES = [
    {
      id: 'meadow',
      theme: 'meadow',
      name: { en: 'Green Meadow', ja: 'みどりの草原' },
      desc: {
        en: 'The original arena. Five fixed platforms; gusts of wind sweep across it.',
        ja: 'おなじみのステージ。動かない足場が5つ。ときどき突風が吹く。',
      },
      tags: ['classic', 'ev_wind'],
      width: 800,
      groundY: 340,
      spawnX: 150,
      platforms: [
        { x: 80, y: 260, w: 160, mirror: true },
        { x: 320, y: 190, w: 160 },
        { x: 120, y: 120, w: 120, mirror: true },
      ],
      event: { kind: 'wind', dur: 180 },
    },
    {
      id: 'docks',
      theme: 'docks',
      name: { en: 'Sunset Docks', ja: '夕焼けの桟橋' },
      desc: {
        en: 'Rafts drift in and out. At high tide the low docks go under.',
        ja: 'イカダが左右に行き来する。満潮になると低い桟橋が沈む。',
      },
      tags: ['moving', 'ev_drop'],
      width: 800,
      groundY: 340,
      spawnX: 150,
      platforms: [
        { x: 40, y: 270, w: 120, mirror: true },
        { x: 170, y: 200, w: 110, mirror: true, move: { axis: 'x', range: 120, period: 300, phase: 0 } },
        { x: 340, y: 120, w: 120 },
        { x: 30, y: 140, w: 90, mirror: true },
      ],
      event: { kind: 'drop', dur: 300, platforms: [0, 1], name: 'tide' },
    },
    {
      id: 'cavern',
      theme: 'cavern',
      name: { en: 'Crystal Cavern', ja: 'クリスタル洞窟' },
      desc: {
        en: 'Twin lifts carry fighters up and down. Cave-ins drop the middle ledge.',
        ja: '上下に動くリフト。落盤が起きると中央の足場が崩れる。',
      },
      tags: ['moving', 'ev_quake'],
      width: 800,
      groundY: 340,
      spawnX: 150,
      platforms: [
        { x: 60, y: 290, w: 100, mirror: true, move: { axis: 'y', range: 150, period: 360, phase: 0 } },
        { x: 330, y: 230, w: 140 },
        { x: 200, y: 145, w: 100, mirror: true },
        { x: 360, y: 80, w: 80 },
      ],
      event: { kind: 'drop', dur: 300, platforms: [2], name: 'quake' },
    },
    {
      id: 'neon',
      theme: 'neon',
      name: { en: 'Neon Rooftops', ja: 'ネオンの屋上' },
      desc: {
        en: 'A wide scrolling skyline. When the bass drops, everyone on the ground gets launched.',
        ja: 'スクロールする広いステージ。ベースドロップで地上の全員が跳ね上がる。',
      },
      tags: ['wide', 'moving', 'ev_bass'],
      width: 1200,
      groundY: 340,
      spawnX: 280,
      platforms: [
        { x: 110, y: 260, w: 150, mirror: true },
        { x: 320, y: 190, w: 110, mirror: true, move: { axis: 'x', range: 90, period: 280, phase: 0 } },
        { x: 540, y: 250, w: 120 },
        { x: 550, y: 150, w: 100, move: { axis: 'y', range: 60, period: 240, phase: 0 } },
        { x: 50, y: 150, w: 110, mirror: true },
      ],
      event: { kind: 'bass', dur: 40 },
    },
    {
      id: 'storm',
      theme: 'storm',
      name: { en: 'Storm Tower', ja: '嵐のタワー' },
      desc: {
        en: 'A rain-soaked rooftop. Lightning strikes the two rod platforms — get off in time!',
        ja: '雨の屋上。雷が2つの避雷針の足場に落ちる。早めに降りよう！',
      },
      tags: ['moving', 'ev_zap'],
      width: 800,
      groundY: 340,
      spawnX: 150,
      platforms: [
        { x: 40, y: 268, w: 130, mirror: true },
        { x: 230, y: 205, w: 100, mirror: true },
        { x: 345, y: 130, w: 110 },
        { x: 70, y: 160, w: 90, mirror: true, move: { axis: 'y', range: 50, period: 300, phase: 0 } },
      ],
      event: { kind: 'zap', dur: 50, platforms: [2, 3] },
    },
  ];

  SG.getStageDef = (id) => SG.STAGES.find((s) => s.id === id) || SG.STAGES[0];
})(typeof globalThis !== 'undefined' ? globalThis : window);
