/**
 * `npm run perf`: update time, awake entities, draw calls and particles in the busiest scenes
 * with the CPU slowed down 4× (Chrome DevTools protocol), an allocation profile of the hot
 * loops, and the heap over a five-minute scripted swim. Results go to shots/perf.json.
 *
 * Headless Chrome renders WebGL in software, so frame rates here mean nothing; update time is
 * the game's own work per frame (logic, creatures, layers, light map setup) and is comparable.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { test, type CDPSession, type Page } from '@playwright/test';
import './api';
import { seedReturningPlayer } from './seed';

const results: Record<string, unknown> = {};

async function open(page: Page, query: string): Promise<void> {
  await page.goto(`./?debug=1&quality=high${query}`);
  await page.waitForFunction(() => window.__ocean?.ready === true, null, { timeout: 60_000 });
}

async function play(page: Page, seconds: number): Promise<void> {
  await page.evaluate(async (s) => {
    const sea = window.__ocean.scene;
    const end = sea.clock + s;
    while (sea.clock < end) await new Promise((r) => setTimeout(r, 30));
  }, seconds);
}

interface Sample {
  updateMs: number;
  awake: number;
  drawCalls: number;
  particles: number;
  lights: number;
}

/** Averages the debug overlay's numbers over a few seconds of game time. */
async function sample(page: Page, seconds: number): Promise<Sample> {
  const acc = { updateMs: 0, awake: 0, drawCalls: 0, particles: 0, lights: 0, maxUpdate: 0 };
  let n = 0;
  for (let t = 0; t < seconds; t += 0.5) {
    await play(page, 0.5);
    const s = await page.evaluate(() => {
      const d = document.querySelector('.debug') as HTMLElement;
      const sea = window.__ocean.scene;
      return {
        updateMs: Number(d.dataset.updateMs),
        awake: Number(d.dataset.awake),
        drawCalls: Number(d.dataset.drawCalls),
        particles: sea.effects.aliveCount(),
        lights: sea.lightList.n,
      };
    });
    acc.updateMs += s.updateMs;
    acc.maxUpdate = Math.max(acc.maxUpdate, s.updateMs);
    acc.awake += s.awake;
    acc.drawCalls += s.drawCalls;
    acc.particles += s.particles;
    acc.lights += s.lights;
    n++;
  }
  const r = (v: number): number => Math.round((v / n) * 100) / 100;
  return { updateMs: r(acc.updateMs), awake: r(acc.awake), drawCalls: r(acc.drawCalls), particles: r(acc.particles), lights: r(acc.lights) };
}

async function throttle(page: Page, rate: number): Promise<CDPSession> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  return cdp;
}

const scenes: { name: string; query: string; setup: (page: Page) => Promise<void> }[] = [
  { name: 'dock', query: '', setup: async () => undefined },
  {
    name: 'reef, school following',
    query: '&start=sea&x=3000&depth=8',
    setup: async (page) => {
      await page.evaluate(() => {
        const o = window.__ocean;
        const k = Math.max(0, o.members('smallFish').findIndex((m) => m.x > 2700 && m.x < 3600));
        o.visit('smallFish', -420, 0, k);
        const l = o.state().lead;
        o.steer(l.x + 600, l.y);
      });
      await play(page, 3);
    },
  },
  {
    name: 'kelp forest, shark chase',
    query: '&start=sea&x=8000&depth=9',
    setup: async (page) => {
      await page.evaluate(() => {
        const o = window.__ocean;
        const l = o.state().lead;
        o.sharkAt('chase', l.x - 700, l.y, 0);
        o.steer(l.x + 900, l.y + 100);
      });
    },
  },
  {
    name: 'trench, beams, lantern fish, jellyfish',
    query: '&start=sea&x=23000&depth=40',
    setup: async (page) => {
      await page.evaluate(() => {
        const o = window.__ocean;
        o.visit('lanternFish', -520, -30, 0);
        const l = o.state().lead;
        o.steer(l.x + 700, l.y + 20);
      });
      await play(page, 2);
    },
  },
  {
    name: 'tunnel grotto: crystals, glow worms, cave fish',
    query: '&start=sea&x=38700&depth=50.5',
    setup: async (page) => {
      await page.evaluate(() => window.__ocean.steer(39300, 4545));
      await play(page, 2);
    },
  },
  {
    name: 'night surface: plankton stirred up',
    query: '&start=sea&x=3000&depth=0.9',
    setup: async (page) => {
      await page.evaluate(() => {
        const o = window.__ocean;
        o.night(true);
        const l = o.state().lead;
        o.steer(l.x + 900, l.y + 20);
      });
      await play(page, 2);
    },
  },
  {
    name: 'coral valley: corals, anemones, reef fish',
    query: '&start=sea&x=63000&depth=12',
    setup: async (page) => {
      await page.evaluate(() => window.__ocean.steer(64200, 1150));
      await play(page, 2);
    },
  },
  {
    name: 'sunken city at night: windows, bells, fountain',
    query: '&start=sea&x=76300&depth=9',
    setup: async (page) => {
      await page.evaluate(() => {
        window.__ocean.night(true);
        window.__ocean.steer(77600, 900);
      });
      await play(page, 2);
    },
  },
  {
    name: 'wreck hold, lamps and chest',
    query: '&start=sea&x=18070&depth=24',
    setup: async (page) => {
      await page.evaluate(() => window.__ocean.steer(6760, 2120));
      await play(page, 2);
    },
  },
];

test.beforeEach(async ({ page }) => {
  await seedReturningPlayer(page);
});

test.afterAll(() => {
  // Merge with earlier runs, so single tests can be re-run.
  const old = existsSync('shots/perf.json') ? (JSON.parse(readFileSync('shots/perf.json', 'utf8')) as Record<string, unknown>) : {};
  writeFileSync('shots/perf.json', JSON.stringify({ ...old, ...results }, null, 2));
});

test('busiest scenes with a 4× slower CPU', async ({ page }) => {
  const table: Record<string, Sample> = {};
  for (const sc of scenes) {
    await open(page, sc.query);
    const cdp = await throttle(page, 4);
    await sc.setup(page);
    table[sc.name] = await sample(page, 4);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await cdp.detach();
  }
  results.scenes = table;
  console.log(JSON.stringify(table, null, 2));
});

test('allocations in the hot loops (sampling heap profiler)', async ({ page }) => {
  await open(page, '&start=sea&x=23000&depth=40');
  await scenes[3]?.setup(page);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('HeapProfiler.enable');
  await cdp.send('HeapProfiler.collectGarbage');
  await cdp.send('HeapProfiler.startSampling', { samplingInterval: 512 });
  await play(page, 4);
  const { profile } = (await cdp.send('HeapProfiler.stopSampling')) as { profile: { head: Node } };
  interface Node {
    callFrame: { functionName: string; url: string; lineNumber: number };
    selfSize: number;
    children: Node[];
  }
  const by = new Map<string, number>();
  const walk = (n: Node): void => {
    const f = n.callFrame;
    const key = `${f.functionName || '(anonymous)'} ${f.url.split('/').pop() ?? ''}:${f.lineNumber}:${(f as { columnNumber?: number }).columnNumber ?? 0}`;
    by.set(key, (by.get(key) ?? 0) + n.selfSize);
    for (const c of n.children) walk(c);
  };
  walk(profile.head);
  const top = [...by.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => `${Math.round(v / 1024)} KB  ${k}`);
  results.allocationsTop = top;
  console.log(top.join('\n'));
});

test('memory stays flat over a five-minute scripted swim', async ({ page }) => {
  test.setTimeout(900_000);
  await open(page, '&start=sea&x=1500&depth=4');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('HeapProfiler.enable');
  const route: [number, number][] = [[1500, 4], [4400, 8], [7600, 11], [10600, 15], [12800, 18], [15600, 21], [18070, 24], [21800, 38], [24200, 44], [20500, 4], [2500, 6]];
  const heap: number[] = [];
  const start = Date.now();
  let leg = 0;
  while (Date.now() - start < 300_000) {
    const [x, d] = route[leg % route.length] as [number, number];
    await page.evaluate(([tx, td]) => {
      const o = window.__ocean;
      o.teleport(tx as number, td as number);
      o.steer((tx as number) + 900, (td as number) * 90 + 60);
    }, [x, d]);
    await page.waitForTimeout(9_000);
    if (leg % 3 === 2) {
      await cdp.send('HeapProfiler.collectGarbage');
      heap.push(await page.evaluate(() => (performance as unknown as { memory: { usedJSHeapSize: number } }).memory.usedJSHeapSize));
    }
    leg++;
  }
  const mb = heap.map((h) => Math.round((h / 1048576) * 10) / 10);
  results.heapMb = mb;
  results.swimSeconds = Math.round((Date.now() - start) / 1000);
  console.log('heap after GC (MB):', mb.join(', '));
});
