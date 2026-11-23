import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const coreFiles=['assets/rules.js','assets/sprites.js','assets/mechanics.js','assets/audio.js',
  'arena.js','board-ai.js','engine.js','audio.js','i18n.js','assets/audio/title.mp3','assets/audio/result.mp3'];
const provenance=JSON.parse(fs.readFileSync(path.join(root,'archon-modern/runtime-provenance.json'),'utf8'));
for(const file of coreFiles){
  const original=fs.readFileSync(path.join(root,'archon',file));
  const modern=fs.readFileSync(path.join(root,'archon-modern/runtime',file));
  assert(original.equals(modern),`Modern runtime changed native source: ${file}`);
  assert.equal(provenance.files[file],crypto.createHash('sha256').update(original).digest('hex'),`Stale provenance: ${file}`);
}
assert.equal(provenance.nativeCoreUnchanged,true);
console.log(`PASS ${coreFiles.length} byte-identical native runtime/audio files and their SHA-256 provenance.`);

const scope=vm.createContext({});
for(const file of ['assets/rules.js','assets/sprites.js','assets/mechanics.js','arena.js','board-ai.js','engine.js'])
  vm.runInContext(fs.readFileSync(path.join(root,'archon-modern/runtime',file),'utf8'),scope,{filename:file});
assert.equal(scope.ArchonEngine.HZ,1789790/(114*262));
let seed=37;
const g=new scope.ArchonEngine.Game({mode:'two',random:()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)});
for(const [sx,sy,x,y] of [[1,4,3,4],[7,4,5,4],[3,4,5,4]]){
  const u=g.at(sx,sy);
  assert(g.legalMoves(u).some(p=>p.x===x&&p.y===y),'Natural UI opening must be legal');
  assert(g.selectCell(sx,sy));assert(g.selectCell(x,y));
}
assert.equal(g.phase,'arena-intro');
assert.deepEqual(Array.from(g.arena.fighters,f=>f.type),[7,15]);
const n=g.arena.native,f=g.arena.fighters[0],nativeFrames=scope.ARCHON_ASSETS.units[f.type].frames;
for(const dir of [0,4,8,12,13,14,15,16])for(let phase=0;phase<(dir<12?4:1);phase++)for(const mirror of [0,128]){
  f.dir=dir|mirror;f.walkPhase=phase;
  const p=n.picture(f),index=scope.ARCHON_MECHANICS.frameOffsets[(f.dir+(f.walkPhase&3))&127]/16;
  assert.equal(p.x,f.x-8);assert.equal(p.y,f.y-8);assert.equal(p.width,16);assert.equal(p.height,16);
  const reverse=byte=>parseInt(byte.toString(2).padStart(8,'0').split('').reverse().join(''),2);
  assert.deepEqual(Array.from(p.rows),Array.from(nativeFrames[index],row=>mirror?reverse(row):row));
}
assert.equal(n.picture(f,true),null);
f.dir=0;f.walkPhase=0;
for(let i=0;i<74;i++)g.tick();assert.equal(g.phase,'arena-intro');
g.tick();assert.equal(g.phase,'arena');
assert(g.drainEvents().some(e=>e.type==='fight'));
console.log('PASS legal B5-D5 / H5-F5 / D5xF5 opening, native picture geometry/mirroring/frame offsets, NTSC clock and 75-tick introduction.');

// Run the established, actual Atari-derived fixtures against the copied core.
// Only their loader root is adapted in memory; classic tests and fixtures stay intact.
async function runNativeFixture(name){
  const original=fs.readFileSync(path.join(root,'tools',name),'utf8');
  const rootNeedle="const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')";
  const loader=/path\.join\(root,'archon',/g;
  assert.equal(original.split(rootNeedle).length,2,`Unexpected test root: ${name}`);
  assert.equal([...original.matchAll(loader)].length,1,`Unexpected core loader: ${name}`);
  const adapted=original.replace(rootNeedle,`const root=${JSON.stringify(root)}`)
    .replace(loader,"path.join(root,'archon-modern/runtime',");
  console.log(`Running original fixture suite against modern runtime: ${name}`);
  await import('data:text/javascript;base64,'+Buffer.from(adapted).toString('base64'));
}
for(const name of ['test-archon.mjs','test-archon-audio.mjs','test-archon-original.mjs','test-archon-raster.mjs'])
  await runNativeFixture(name);
console.log('PASS modern presentation reuses unchanged native core; inherited fidelity limits remain documented in research/archon/PORTING.md.');
