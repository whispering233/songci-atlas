// 底图资产烘焙入口：pnpm -F web bake:map
// 产出 packages/web/public/assets/ 下的成品；原料只落 scripts/bake/.cache/。

import { mkdir } from 'node:fs/promises';
import { bakePaper } from './paper';
import { bakeTerrain } from './terrain';
import { bakeTerritory } from './territory';
import { bakeWater } from './water';
import { W } from './grid';

const OUT = new URL('../../public/assets/', import.meta.url);
const MOBILE_FIRST_SCREEN = [`terrain-${W / 2}.webp`, 'paper-512.webp', 'rivers.json', 'lakes.json', 'song-territory.json'];

await mkdir(OUT, { recursive: true });
const sizes = {
  ...(await bakeTerrain(OUT)),
  ...(await bakeWater(OUT)),
  ...(await bakeTerritory(OUT)),
  ...(await bakePaper(OUT)),
};

const kb = (b: number) => `${(b / 1024).toFixed(1)} KB`;
console.log('\n资产（实测字节）：');
for (const [name, bytes] of Object.entries(sizes)) console.log(`  ${name.padEnd(22)} ${String(bytes).padStart(8)}  ${kb(bytes)}`);
const mobile = MOBILE_FIRST_SCREEN.reduce((sum, name) => sum + sizes[name], 0);
console.log(`  ${'移动首屏合计'.padEnd(20)} ${String(mobile).padStart(8)}  ${kb(mobile)}`);
console.log(`  桌面合计            ${String(Object.values(sizes).reduce((a, b) => a + b, 0)).padStart(8)}  ${kb(Object.values(sizes).reduce((a, b) => a + b, 0))}`);
