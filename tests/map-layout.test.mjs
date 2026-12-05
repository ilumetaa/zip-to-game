import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const source = readFileSync(new URL('../src/game/smashdown.js', import.meta.url), 'utf8');

function section(start, end) {
  const from = source.indexOf(start);
  const to = source.indexOf(end, from + start.length);
  assert(from !== -1 && to !== -1, `Could not find game section: ${start}`);
  return source.slice(from, to);
}

function declaration(start) {
  const from = source.indexOf(start);
  const to = source.indexOf(';', from);
  assert(from !== -1 && to !== -1, `Could not find game declaration: ${start}`);
  return source.slice(from, to + 1);
}

// Run the actual builders and player collision code without needing a WebGL browser.
const makeWorld = new Function(`
  ${section('const VS = ', 'const COLR =')}
  ${declaration('const ASPHALT =')}
  ${declaration('const CEDAR =')}
  const grid = new Uint8Array(N), burn = new Uint8Array(N);
  const idx = (i, j, k) => i + k * STRZ + j * STRY;
  ${section('function hash3(', 'const _c =')}
  const vehicles = [];
  let riding = null;
  function resetVehicles() { vehicles.length = 0; }
  function registerVehicle(kind, x0, x1, z0, z1, y0, y1, alongZ, pose) {
    const w = alongZ ? x1 - x0 + 1 : z1 - z0 + 1;
    const l = alongZ ? z1 - z0 + 1 : x1 - x0 + 1;
    for (let j = y0; j <= y1; j++) for (let a = 0; a < l; a++) for (let b = 0; b < w; b++) {
      const i = alongZ ? x0 + b : x0 + a, k = alongZ ? z0 + a : z0 + b;
      grid[idx(i, j, k)] = 0;
    }
    vehicles.push({ ...pose, kind, w, l, h: y1 - y0 + 1 });
  }
  ${section('function vehToLocal(', 'const _vl =')}
  const _vl = { x: 0, y: 0, z: 0 };
  ${section('function fill(i0,', 'const MAPS = [')}
  ${section('const MAPS = [', 'let curMap =')}
  ${section('function centreMap()', 'function genWorld()')}
  const visited = new Uint8Array(N), queue = new Int32Array(N), NB26 = [];
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
    if (a || b || c) NB26.push(a + b * STRZ + c * STRY);
  }
  function handleComponent(n, silent) {
    if (!silent) throw new Error('Only initial world generation is supported');
    for (let q = 0; q < n; q++) grid[queue[q]] = 0;
  }
  ${section('function checkStructure(silent)', 'function handleComponent(n, silent)')}
  ${section('const player = {', 'let firstPerson =')}
  ${section('function boxHits(', '/* ============================== weapons')}
  let currentMap = 0;

  function select(n) {
    currentMap = n;
    clearWorld();
    MAPS[n].build();
    if (MAPS[n].centre) centreMap();
    checkStructure(true);
  }
  function move(yaw, steps) {
    const offset = MAPS[currentMap].centre ? MOFF : 0;
    player.yaw = yaw;
    keys.KeyW = true;
    for (let n = 0; n < steps; n++) updatePlayer(1 / 60);
    keys.KeyW = false;
    return { i: (player.x - OX) / VS - offset - 0.5, k: (player.z - OZ) / VS - offset - 0.5, y: player.y };
  }
  function walk(i, k, y, steps, yaw = Math.PI) {
    const offset = MAPS[currentMap].centre ? MOFF : 0;
    player.x = (i + offset + 0.5) * VS + OX;
    player.z = (k + offset + 0.5) * VS + OZ;
    player.y = y;
    player.vx = player.vy = player.vz = 0;
    player.yaw = yaw; player.pitch = 0; player.ground = true; player.eye = y + 1.55;
    const startBlocked = boxHits(player.x, player.y, player.z);
    return { startBlocked, ...move(yaw, steps) };
  }
  function cell(i, j, k) {
    const offset = MAPS[currentMap].centre ? MOFF : 0;
    return grid[idx(i + offset, j, k + offset)];
  }
  function hash() {
    let h = 2166136261;
    for (const value of grid) h = Math.imul(h ^ value, 16777619);
    return (h >>> 0).toString(16);
  }
  function count() {
    let total = 0;
    for (let i = STRY; i < N; i++) if (grid[i]) total++;
    return total;
  }
  function spawnClear(y) {
    const spawn = MAPS[currentMap].spawn;
    return !boxHits(spawn.x, y, spawn.z);
  }
  return { select, walk, move, cell, hash, count, spawnClear };
`);

const world = makeWorld();

function expectRoute(label, args, check) {
  const result = world.walk(...args);
  assert.equal(result.startBlocked, false, `${label}: starting position is blocked`);
  assert(check(result), `${label}: route ended at z=${result.k.toFixed(2)}, y=${result.y.toFixed(2)}`);
}

test("Wen's House retains its original voxel layout", () => {
  world.select(0);
  assert.equal(world.count(), 29684);
  assert.equal(world.hash(), '8fa492f');
});

test('Backyard Shed has clear workshop, greenhouse, and loft routes', () => {
  world.select(1);
  assert(world.spawnClear(0.2001));
  expectRoute('workshop doorway', [64, 44, 0.4001, 50], p => p.k > 60);
  expectRoute('greenhouse path', [30, 44, 0.2001, 80], p => p.k > 70);
  expectRoute('loft stairs', [50, 49, 0.4001, 45], p => p.k > 64 && p.y >= 2.39);
});

test('Downtown entrances, skybridge, and parking ramps are walkable', () => {
  world.select(2);
  assert(world.spawnClear(0.2001));
  for (const i of [16.5, 30.5, 44.5]) {
    expectRoute(`shop at x=${i}`, [i, 151, 0.4001, 40], p => p.k > 160);
  }
  expectRoute('town hall entrance', [101, 150, 0.4001, 40], p => p.k > 161);
  expectRoute('office to apartments skybridge', [103, 45, 5.0001, 100], p => p.k > 84 && p.y >= 4.99);
  for (const [name, x, z, levels] of [
    ['foundry', 14, 14, [3, 14]],
    ['office', 85, 14, [3, 14, 25]],
    ['apartments', 87, 87, [3, 14]],
    ['hotel', 161, 14, [3, 14, 25, 36]],
  ]) {
    for (let n = 0; n < levels.length; n++) {
      const reverse = n % 2 === 1;
      const args = [x + (reverse ? 12 : 2), z + (reverse ? 13 : -2), levels[n] * 0.2 + 0.0001, 45, reverse ? 0 : Math.PI];
      expectRoute(`${name} stairs level ${n + 1}`, args, p =>
        (reverse ? p.k < z + 2 : p.k > z + 10) && p.y >= (levels[n] + 11) * 0.2 - 0.01);
    }
  }
  const officeLanding = world.walk(87, 12, 0.6001, 35);
  assert(officeLanding.k > 24 && officeLanding.y >= 2.79, 'office first landing is not reachable');
  const officeTurn = world.move(-Math.PI / 2, 30);
  assert(officeTurn.i > 95, `office stair flights are not connected: ${JSON.stringify(officeTurn)}`);
  const officeUpper = world.move(0, 34);
  assert(officeUpper.k < 16 && officeUpper.y >= 4.99, `office second flight is not reachable: ${JSON.stringify(officeUpper)}`);
  world.move(-Math.PI / 2, 10);
  const bridgeApproach = world.move(Math.PI, 80);
  assert(bridgeApproach.k > 45 && bridgeApproach.y >= 4.99, `office stairs do not lead to the skybridge: ${JSON.stringify(bridgeApproach)}`);
  expectRoute('lower garage ramp', [182, 159, 0.6001, 55], p => p.k > 177 && p.y >= 2.39);
  expectRoute('upper garage ramp', [155, 184, 2.4001, 60, 0], p => p.k < 165 && p.y >= 4.39);
});

test('Dockside Warehouse has an unobstructed bay and reachable mezzanine', () => {
  world.select(3);
  assert(world.spawnClear(0.4001));
  assert.equal(world.cell(64, 7, 32), 0, 'cargo blocks the approach at head height');
  assert.notEqual(world.cell(64, 14, 32), 0, 'suspended cargo is missing');
  assert.notEqual(world.cell(66, 27, 31), 0, 'cargo is not connected to its hoist');
  expectRoute('loading bay aisle', [64, 20, 0.4001, 100], p => p.k > 60);
  expectRoute('mezzanine stairs', [42, 69, 0.6001, 60], p => p.k > 87 && p.y >= 3.39);
});