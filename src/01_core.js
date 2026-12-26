// ===================== Stealth Cruise Ship: Escape the Storm 3D (2P) =====================
'use strict';
const $ = (id) => document.getElementById(id);
const show = (id) => $(id).classList.remove('hidden');
const hide = (id) => $(id).classList.add('hidden');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const r2 = (v) => Math.round(v * 100) / 100;
const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
let SEED = 12345;
function rnd() { SEED = (SEED * 1664525 + 1013904223) >>> 0; return SEED / 4294967296; }

const SHIPS = [
  { em: '🛳️', th: 'เรือสำราญล่องหนสีขาว', en: 'White Stealth Liner', hull: 0xf4f7fb, deck: 0xffffff, trim: 0x1e6fd0, win: 0x9fe8ff, len: 46, wid: 9, decks: 2, speed: 26, hp: 100, pax: 120, stealthMax: 100 },
  { em: '🚤', th: 'เรือยอชต์ไซเบอร์', en: 'Cyber Stealth Yacht', hull: 0x1b2233, deck: 0x2b3550, trim: 0x00e5ff, win: 0x00e5ff, len: 34, wid: 7.5, decks: 1, speed: 34, hp: 80, pax: 60, stealthMax: 130 },
  { em: '🚢', th: 'เรือสำราญยักษ์ 3 ชั้น', en: 'Mega 3-Deck Cruise', hull: 0xe8eef7, deck: 0xffffff, trim: 0xd32f2f, win: 0xb3e5fc, len: 58, wid: 11, decks: 3, speed: 22, hp: 140, pax: 220, stealthMax: 100 },
  { em: '🧊', th: 'เรือตัดน้ำแข็งอาร์กติก', en: 'Arctic Icebreaker', hull: 0xd84315, deck: 0xfafafa, trim: 0x263238, win: 0xfff59d, len: 42, wid: 10, decks: 2, speed: 24, hp: 150, pax: 90, stealthMax: 90 },
  { em: '👑', th: 'เรือสำราญทองคำ VIP', en: 'Royal Gold Cruise', hull: 0xf6c945, deck: 0xfff3c4, trim: 0x8d6e00, win: 0xfffde7, len: 48, wid: 9.5, decks: 2, speed: 27, hp: 110, pax: 140, stealthMax: 110 },
  { em: '👻', th: 'เรือรบ-สำราญผีสิง', en: 'Ghost Phantom Cruiser', hull: 0x3a3f55, deck: 0x555b78, trim: 0x7cffb2, win: 0x7cffb2, len: 50, wid: 9, decks: 2, speed: 29, hp: 105, pax: 100, stealthMax: 150, ghost: true },
];
const SEAS = [
  { em: '⛈️', th: 'ทะเลพายุไต้ฝุ่น', en: 'Typhoon Sea', sky: 0x2a3446, fog: 0x33404f, deep: 0x0b2a45, shallow: 0x1d5a7a, foam: 0xdff3ff, amb: 0x8fa4c0, sun: 0xc8d6ea, wave: 1.0, rain: 1, snow: false, isl: 0x3f8f3a, sand: 0xd9c48a, light: 0.55 },
  { em: '🧊', th: 'มหาสมุทรอาร์กติกพายุหิมะ', en: 'Arctic Blizzard Sea', sky: 0x6d7f95, fog: 0x8a9bad, deep: 0x123a55, shallow: 0x3a7a95, foam: 0xffffff, amb: 0xc0d0e0, sun: 0xe8f0ff, wave: 0.85, rain: 0, snow: true, isl: 0xe8f2fa, sand: 0xd0e4f0, light: 0.8 },
  { em: '🌋', th: 'ทะเลภูเขาไฟมืด', en: 'Volcanic Storm Strait', sky: 0x2b1a1e, fog: 0x3d2426, deep: 0x1a1420, shallow: 0x4a2a2a, foam: 0xffd0b0, amb: 0xa07870, sun: 0xff9a6a, wave: 1.1, rain: 0.7, snow: false, isl: 0x3a2a2a, sand: 0x5a4038, light: 0.5, lava: true },
  { em: '🌌', th: 'สามเหลี่ยมเบอร์มิวดา', en: 'Bermuda Night Storm', sky: 0x070a1c, fog: 0x0c1230, deep: 0x040c22, shallow: 0x12305a, foam: 0x9fffe0, amb: 0x5060a0, sun: 0x8090d0, wave: 1.0, rain: 0.8, snow: false, isl: 0x1f5a45, sand: 0x8a8a70, light: 0.3, night: true },
];
const S = { ship: 0, sea: 0 };
try { const o = JSON.parse(localStorage.getItem('cruise2p_sel') || 'null'); if (o) { S.ship = clamp(o.ship | 0, 0, 5); S.sea = clamp(o.sea | 0, 0, 3); } } catch (e) {}
function saveSel() { try { localStorage.setItem('cruise2p_sel', JSON.stringify(S)); } catch (e) {} }

const G = { state: 'menu', play: '1p', flip: false, t: 0, paused: false, tut: false, online: false, W: 1, H: 1, camMode: 0, panes: [], locals: [], ended: false };
const WORLD = { size: 2600, harbor: { x: 0, z: 1150, r: 95 }, islands: [], start: { x: 0, z: -1050 } };
