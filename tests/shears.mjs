// Run with: node --experimental-default-type=module --test tests/shears.mjs
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'three') return { url: new URL('./three-stub.mjs', import.meta.url).href, shortCircuit: true };
    return nextResolve(specifier, context);
  },
});

const { B, BLOCKS } = await import('../js/blocks.js');
const { I, ITEMS, matchGrid, maxStack, breakInfo } = await import('../js/items.js');
const { Mob, MobManager } = await import('../js/mobs.js');
const { World, CHUNK, HEIGHT } = await import('../js/world.js');

test('shears recipe, stack size, and carved pumpkin drops', () => {
  for (const cells of [[null, I.IRON_INGOT, I.IRON_INGOT, null], [I.IRON_INGOT, null, null, I.IRON_INGOT]]) {
    assert.equal(matchGrid(cells, 2).out, I.SHEARS);
  }
  assert.equal(matchGrid([I.IRON_INGOT, I.IRON_INGOT, null, null], 2), null);
  assert.equal(maxStack(I.SHEARS), 1);
  assert.equal(ITEMS[B.CARVED_PUMPKIN].kind, 'block');
  assert.notEqual(BLOCKS[B.CARVED_PUMPKIN].side, BLOCKS[B.PUMPKIN].side);
  assert.deepEqual(breakInfo(B.CARVED_PUMPKIN, null).drop(0), [B.CARVED_PUMPKIN, 1]);
});

test('carved pumpkin is stored as a world edit', () => {
  const world = new World(42, {}, {}, 2);
  world.chunks.set('0,0', { data: new Uint8Array(CHUNK * CHUNK * HEIGHT) });
  assert.equal(world.setBlock(1, 10, 1, B.CARVED_PUMPKIN), true);
  assert.equal(world.getBlock(1, 10, 1), B.CARVED_PUMPKIN);
  assert.equal(world.edits.get('0,0').get('1,10,1'), B.CARVED_PUMPKIN);
  const reloaded = new World(42, {}, {}, 2);
  reloaded.edits = new Map([...world.edits].map(([key, edits]) => [key, new Map(edits)]));
  const data = reloaded.genChunkData(0, 0);
  assert.equal(data[1 + CHUNK + 10 * CHUNK * CHUNK], B.CARVED_PUMPKIN);
});

test('shearing yields wool once, changes appearance, and requires grass to regrow', () => {
  const sheep = new Mob('sheep', 0.5, 1.01, 0.5);
  const calls = [];
  const drops = { spawn: (...args) => calls.push(args) };
  assert.equal(sheep.shear(drops), true);
  assert.equal(sheep.sheared, true);
  assert.equal(sheep.parts.body.scale.value, 0.85);
  assert.equal(calls[0][0], B.WOOL);
  assert.ok(calls[0][1] >= 1 && calls[0][1] <= 3);
  assert.equal(sheep.shear(drops), false);
  assert.equal(calls.length, 1);
  assert.equal(new Mob('pig', 0, 1, 0).shear(drops), false);

  let ground = B.DIRT;
  const world = {
    hasDataAt: () => true,
    getBlock: (x, y, z) => y === 0 ? ground : B.AIR,
    setBlock: (x, y, z, id) => { ground = id; },
  };
  const ctx = { world, player: { pos: { x: 0, y: 1, z: 0 } }, daylight: 1, time: 0 };
  sheep.regrowT = 0;
  sheep.update(0, ctx);
  assert.equal(sheep.sheared, true);
  ground = B.GRASS;
  sheep.update(0, ctx);
  assert.equal(ground, B.DIRT);
  assert.equal(sheep.sheared, false);
  assert.equal(sheep.parts.body.scale.value, 1);
  assert.equal(sheep.shear(drops), true);
  assert.equal(calls.length, 2);
});

test('sheared sheep do not drop wool on death', () => {
  const scene = { add() {}, remove() {} };
  const world = { hasDataAt: () => false };
  const manager = new MobManager(scene, world);
  manager.spawnT = Infinity;
  const sheep = manager.forceSpawn('sheep', 0, 1, 0);
  const loot = [];
  sheep.shear({ spawn() {} });
  sheep.dead = true;
  manager.update(0, {
    world, player: { pos: { x: 0, y: 1, z: 0 } },
    particles: { burst() {} }, drops: { spawn: (id) => loot.push(id) },
  });
  assert.deepEqual(loot, [I.MUTTON]);
});
