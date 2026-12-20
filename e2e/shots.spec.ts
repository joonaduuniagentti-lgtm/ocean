/**
 * `npm run shots`: screenshots of the key scenes at a phone viewport (844 × 390 CSS px, 2x,
 * landscape) into shots/, for visual review. Runs against the test build, which has the
 * `window.__ocean` hooks to set scenes up and freeze them.
 */
import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import './api';
import { seedReturningPlayer } from './seed';

mkdirSync('shots', { recursive: true });

test.beforeEach(async ({ page }) => {
  await seedReturningPlayer(page);
});

async function open(page: Page, query: string): Promise<void> {
  await page.goto(`./?quality=high${query}`);
  await page.waitForFunction(() => window.__ocean?.ready === true, null, { timeout: 45_000 });
  await page.waitForTimeout(600);
}

/** A fresh save (no book progress, no settings). */
async function fresh(page: Page, query: string): Promise<void> {
  await open(page, '');
  await page.evaluate(() => localStorage.clear());
  await open(page, query);
}

/** Lets game time pass (the software renderer runs slower than a phone). */
async function play(page: Page, gameSeconds: number): Promise<void> {
  await page.evaluate(async (s) => {
    const sea = window.__ocean.scene;
    const end = sea.clock + s;
    while (sea.clock < end) await new Promise((r) => setTimeout(r, 30));
  }, gameSeconds);
}

async function shot(page: Page, name: string): Promise<void> {
  await page.evaluate(() => window.__ocean.freeze(true));
  await page.waitForTimeout(250);
  await page.screenshot({ path: `shots/${name}.png` });
  await page.evaluate(() => window.__ocean.freeze(false));
}

async function swimAt(page: Page, name: string, x: number, depth: number, to: [number, number]): Promise<void> {
  await open(page, `&start=sea&x=${x}&depth=${depth}`);
  await page.evaluate(([tx, ty]) => window.__ocean.steer(tx as number, ty as number), to);
  await play(page, 2.2);
  await shot(page, name);
}

/** Holds the finger a little ahead of the lead, so she swims calmly. */
async function cruise(page: Page, dx: number, dy: number, seconds: number): Promise<void> {
  for (let t = 0; t < seconds; t += 0.4) {
    await page.evaluate(([ax, ay]) => {
      const l = window.__ocean.scene.lead;
      window.__ocean.steer(l.x + (ax as number), l.y + (ay as number));
    }, [dx, dy]);
    await play(page, 0.4);
  }
}

const lead = (page: Page): Promise<{ x: number; y: number }> => page.evaluate(() => window.__ocean.state().lead);

test('dock', async ({ page }) => {
  await open(page, '');
  await play(page, 1.6);
  await shot(page, '01-dock');
});

test('mid-jump', async ({ page }) => {
  await open(page, '');
  await page.locator('.jump').click();
  await page.waitForFunction(
    () => {
      const r = (window.__ocean.scene.jump as unknown as { runners: { stage: string; t: number }[] }).runners;
      return r[0]?.stage === 'air' && r[0].t > 0.22;
    },
    null,
    { timeout: 30_000 },
  );
  await shot(page, '02-jump');
});

test('splash into the water', async ({ page }) => {
  await open(page, '');
  await page.locator('.jump').click();
  await page.waitForFunction(() => {
    const r = (window.__ocean.scene.jump as unknown as { runners: { stage: string; t: number }[] }).runners;
    return r[0]?.stage === 'water' && r[0].t > 0.12;
  }, null, { timeout: 30_000 });
  await shot(page, '02b-splash');
});

test('shallows swimming with the follower', async ({ page }) => {
  await swimAt(page, '03-shallows', 1150, 3, [1750, 300]);
});

test('coral reef', async ({ page }) => {
  await swimAt(page, '04-reef', 7200, 9, [7700, 810]);
});

test('seagrass meadow', async ({ page }) => {
  await swimAt(page, '04a-seagrass', 4300, 6, [4800, 560]);
});

test('rock arches and the cave', async ({ page }) => {
  await swimAt(page, '05a-arches', 10000, 13, [10500, 1200]);
});

test('sandy plain', async ({ page }) => {
  await swimAt(page, '05b-plain', 15200, 19, [15700, 1710]);
});

test('the rise out of the trench', async ({ page }) => {
  await swimAt(page, '07a-rise', 29200, 28, [29700, 2400]);
});

test('sea-fan garden', async ({ page }) => {
  await swimAt(page, '07b-fans', 32600, 17, [33100, 1500]);
});

test('far reef', async ({ page }) => {
  await swimAt(page, '07c-far-reef', 36000, 10, [36500, 860]);
});

test('lagoon and the island', async ({ page }) => {
  await swimAt(page, '07d-lagoon', 42400, 1.5, [42900, 100]);
});

test('kelp forest', async ({ page }) => {
  await swimAt(page, '05-kelp', 12600, 16, [13050, 1440]);
});

test('wreck', async ({ page }) => {
  await swimAt(page, '06-wreck', 17600, 24, [18050, 2160]);
});

test('trench', async ({ page }) => {
  await swimAt(page, '07-trench', 23400, 40, [23850, 3600]);
});

test('pause menu', async ({ page }) => {
  await open(page, '&start=sea&x=1500&depth=4');
  await play(page, 0.5);
  await page.locator('.pause').click();
  await expect(page.locator('.menu')).toHaveClass(/open/);
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'shots/08-pause.png' });
});

test('portrait overlay', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, '');
  await expect(page.locator('.rotate')).toHaveClass(/open/);
  await page.screenshot({ path: 'shots/09-portrait.png' });
});

test('back on the dock, sitting wet', async ({ page }) => {
  await open(page, '&start=sea&x=1200&depth=3');
  await page.evaluate(() => window.__ocean.toDock(true));
  await play(page, 1.2);
  await shot(page, '10-dock-sitting');
});

// ------------------------------------------------------------------ creatures

test('seabed creatures: crab waving, starfish spinning, clam open', async ({ page }) => {
  await open(page, '&start=sea&x=1700&depth=4.8');
  const ids = await page.evaluate(() => {
    const o = window.__ocean;
    const crab = o.members('crab')[1]?.i ?? -1;
    const star = o.members('starfish')[3]?.i ?? -1;
    const clam = o.members('clam')[0]?.i ?? -1;
    o.place(clam, 1790, 0);
    o.place(star, 1920, 0);
    o.place(crab, 2050, 0);
    o.teleport(1700, 4.9);
    return { crab, star, clam };
  });
  await play(page, 1.9);
  await page.evaluate(({ crab, star }) => {
    window.__ocean.tapCreature(crab);
    window.__ocean.tapCreature(star);
  }, ids);
  await play(page, 0.45);
  await shot(page, '11-seabed-creatures');
});

test('reef creatures: clownfish out of its anemone, pufferfish, a school', async ({ page }) => {
  await open(page, '&start=sea&x=3000&depth=8');
  await page.evaluate(() => {
    const o = window.__ocean;
    const clown = o.members('clownfish')[2]?.i ?? -1;
    o.visit('clownfish', -170, -90, 2);
    const puffer = o.members('pufferfish')[0]?.i ?? -1;
    const c = o.members('clownfish').find((m) => m.i === clown);
    if (c) o.place(puffer, c.x + 230, c.y - 170);
  });
  await play(page, 3);
  await shot(page, '12-reef-creatures');
});

test('turtle up close', async ({ page }) => {
  await open(page, '&start=sea&x=4000&depth=7');
  await page.evaluate(() => window.__ocean.visit('turtle', -330, -40));
  await play(page, 1);
  await shot(page, '13-turtle');
});

test('turtle ride', async ({ page }) => {
  await open(page, '&start=sea&x=4000&depth=7');
  const t = await page.evaluate(() => window.__ocean.visit('turtle', -200, -60));
  await play(page, 0.3);
  await page.evaluate((i) => window.__ocean.tapCreature(i), t);
  await play(page, 2);
  expect((await page.evaluate(() => window.__ocean.state())).riding).toBe(true);
  await shot(page, '14-turtle-ride');
});

test('dolphin up close', async ({ page }) => {
  await open(page, '&start=sea&x=20500&depth=3');
  await page.evaluate(() => window.__ocean.visit('dolphin', -380, 60));
  await play(page, 0.8);
  await shot(page, '15-dolphin');
});

test('dolphin ride with a leap over the surface', async ({ page }) => {
  await open(page, '&start=sea&x=20500&depth=3');
  const d = await page.evaluate(() => window.__ocean.visit('dolphin', -200, -30));
  await play(page, 0.3);
  await page.evaluate((i) => window.__ocean.tapCreature(i), d);
  await page.waitForFunction((i) => (window.__ocean.scene.creatures.creature(i)?.y ?? 0) < -90, d, { timeout: 60_000 });
  await shot(page, '16-dolphin-leap');
});

test('a school swirls round the leading sister', async ({ page }) => {
  await open(page, '&start=sea&x=1500&depth=4');
  // A school in the shallows near the dock.
  await page.evaluate(() => {
    const o = window.__ocean;
    o.visit('smallFish', -420, 0, Math.max(0, o.members('smallFish').findIndex((m) => m.x > 1400 && m.x < 3000)));
  });
  await cruise(page, 230, 0, 4);
  // Keep cruising (gently curving) until a school has gathered.
  for (let i = 0; i < 6 && (await page.evaluate(() => window.__ocean.state())).chain <= 4; i++) await cruise(page, 200, i % 2 ? -60 : 70, 1.2);
  expect((await page.evaluate(() => window.__ocean.state())).chain).toBeGreaterThan(4);
  // Stop: the school swirls round the lead.
  await page.evaluate(() => window.__ocean.release());
  await play(page, 1.2);
  await shot(page, '17-school-follow');
});

test('pufferfish ball between the sisters', async ({ page }) => {
  await open(page, '&start=sea&x=3300&depth=7');
  const p = await page.evaluate(() => window.__ocean.visit('pufferfish', -170, -30));
  await play(page, 0.4);
  await page.evaluate((i) => window.__ocean.tapCreature(i), p);
  await play(page, 1.2);
  await shot(page, '18-puffer-ball');
});

test('octopus hiding, then found', async ({ page }) => {
  await open(page, '&start=sea&x=4700&depth=14');
  const o = await page.evaluate(() => window.__ocean.visit('octopus', -260, -120));
  await play(page, 1.5);
  await shot(page, '19-octopus-hidden');
  await page.evaluate((i) => window.__ocean.tapCreature(i), o);
  await play(page, 0.8);
  await shot(page, '20-octopus-found');
});

test('seahorse follows shyly and flips', async ({ page }) => {
  await open(page, '&start=sea&x=5000&depth=14');
  const s = await page.evaluate(() => window.__ocean.visit('seahorse', -230, -20));
  await cruise(page, 120, 0, 2.4);
  await page.evaluate((i) => window.__ocean.tapCreature(i), s);
  await play(page, 0.4);
  await shot(page, '21-seahorse');
});

// ------------------------------------------------------------------ fish book

test('fish book, empty', async ({ page }) => {
  await fresh(page, '');
  await play(page, 0.5);
  await page.locator('.book-btn').click();
  await expect(page.locator('.book')).toHaveClass(/open/);
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'shots/22-book-empty.png' });
});

test('fish book, partly filled', async ({ page }) => {
  await fresh(page, '&start=sea&x=1500&depth=4');
  await page.evaluate(() =>
    window.__ocean.setBook({
      smallFish: { met: true, played: 3 },
      crab: { met: true, played: 1 },
      starfish: { met: true, played: 0 },
      clownfish: { met: true, played: 2 },
      turtle: { met: true, played: 3 },
      octopus: { met: true, played: 1 },
    }),
  );
  await page.locator('.pause').click();
  await page.locator('.menu .to-book').click();
  await expect(page.locator('.book')).toHaveClass(/open/);
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'shots/23-book-partial.png' });
});

test('book complete: a party on the dock', async ({ page }) => {
  await fresh(page, '&start=sea&x=1500&depth=4');
  await page.evaluate(() => {
    const all: Record<string, { met: boolean; played: number }> = {};
    for (const id of window.__ocean.species()) all[id] = { met: true, played: 3 };
    window.__ocean.setBook(all);
    window.__ocean.toDock(false);
  });
  await play(page, 0.8);
  await expect(page.locator('.cheer')).toHaveClass(/open/);
  await shot(page, '24-dock-book-complete');
});

// ------------------------------------------------------------------ shark

test('shark warning: shadow in the distance and the fin at the edge', async ({ page }) => {
  await open(page, '&start=sea&x=3000&depth=6');
  await play(page, 0.5);
  await page.evaluate(() => window.__ocean.sharkVisit());
  await play(page, 1.8);
  await expect(page.locator('.shark-alert')).toHaveClass(/open/);
  await shot(page, '25-shark-warning');
});

test('shark patrols the kelp forest, the sisters hide', async ({ page }) => {
  await open(page, '&start=sea&x=12800&depth=18');
  await play(page, 1);
  const l = await lead(page);
  await page.evaluate(([x, y]) => window.__ocean.sharkAt('patrol', (x as number) + 460, (y as number) - 240, Math.PI), [l.x, l.y]);
  await play(page, 1.6);
  const s = await page.evaluate(() => window.__ocean.shark());
  expect(s.hidden).toBe(true);
  expect(s.phase).toBe('patrol');
  await shot(page, '26-shark-kelp-hidden');
});

test('shark chase', async ({ page }) => {
  await open(page, '&start=sea&x=3000&depth=5');
  await play(page, 0.5);
  const l = await lead(page);
  await page.evaluate(([x, y]) => {
    window.__ocean.sharkAt('chase', (x as number) - 900, (y as number) + 40, 0);
    // A slow swim away: the shark (slower than the sisters at full speed) still closes in.
    window.__ocean.release();
  }, [l.x, l.y]);
  await page.waitForFunction(() => {
    const st = window.__ocean.state();
    return window.__ocean.shark().x > st.view.left + 260 || st.shark !== 'chase';
  }, null, { timeout: 30_000 });
  await shot(page, '27-shark-chase');
});

test('a catch: bubbles fill the screen, then the dock', async ({ page }) => {
  await open(page, '&start=sea&x=3000&depth=5');
  await play(page, 0.5);
  await page.evaluate(() => window.__ocean.sharkCatch());
  await expect(page.locator('.wipe')).toHaveClass(/run/, { timeout: 10_000 });
  await page.evaluate(() => {
    for (const a of document.getAnimations()) {
      a.pause();
      a.currentTime = 600;
    }
  });
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'shots/28-catch-bubbles.png' });
  await page.evaluate(() => {
    for (const a of document.getAnimations()) a.play();
  });
  await expect(page.locator('.ui')).toHaveAttribute('data-phase', 'dock', { timeout: 10_000 });
  await expect(page.locator('.wipe')).not.toHaveClass(/run/, { timeout: 10_000 });
  await play(page, 1.5);
  await shot(page, '29-dock-after-catch');
});

// ------------------------------------------------------------------ depth (stage 5)

test('headlamps click on at the twilight boundary', async ({ page }) => {
  await open(page, '&start=sea&x=20300&depth=26.5');
  await page.evaluate(() => window.__ocean.steer(7900, 2900));
  await page.waitForFunction(() => {
    const l = window.__ocean.state().lead;
    return l.lampOn && l.lampLevel > 0.5;
  }, null, { timeout: 60_000 });
  await shot(page, '30-lamps-click-on');
});

test('trench: both beams light the rocks and the lantern fish gather', async ({ page }) => {
  await open(page, '&start=sea&x=23000&depth=40');
  const i = await page.evaluate(() => window.__ocean.visit('lanternFish', -520, -30, 0));
  await page.evaluate((m) => {
    const o = window.__ocean;
    const f = o.members('lanternFish').find((c) => c.i === m);
    if (f) o.steer(f.x + 200, f.y + 20);
  }, i);
  await play(page, 2.6);
  await page.evaluate(() => window.__ocean.release());
  await play(page, 0.6);
  await shot(page, '31-trench-beams');
});

test('jellyfish glow and bounce', async ({ page }) => {
  await open(page, '&start=sea&x=23000&depth=38');
  const j = await page.evaluate(() => {
    const o = window.__ocean;
    // A jellyfish out in open water, away from the trench walls.
    const list = o.members('jellyfish');
    const k = Math.max(0, list.findIndex((m) => m.x > 22800 && m.x < 24500));
    return o.visit('jellyfish', -320, -170, k);
  });
  // Hold the finger beyond the jellyfish so the lead swims right onto it.
  await page.evaluate((m) => {
    const o = window.__ocean;
    const f = o.members('jellyfish').find((c) => c.i === m);
    if (f) o.steer(f.x + 260, f.y + 160);
  }, j);
  await page.waitForFunction((m) => (window.__ocean.members('jellyfish').find((c) => c.i === m)?.act ?? 0) > 0.6, j, { timeout: 60_000 });
  await play(page, 0.15);
  await shot(page, '32-jellyfish-bounce');
});

test('swimming deep in the trench (no plankton by day)', async ({ page }) => {
  await open(page, '&start=sea&x=22800&depth=37');
  await cruise(page, 340, -40, 3);
  await shot(page, '33-trench-swim');
});

test('inside the wreck: dark hold, lamps on, the chest opens', async ({ page }) => {
  await open(page, '&start=sea&x=18070&depth=24');
  await page.evaluate(() => window.__ocean.steer(6760, 2120));
  await page.waitForFunction(() => window.__ocean.state().lead.lampOn, null, { timeout: 60_000 });
  await play(page, 1.6);
  await page.evaluate(() => window.__ocean.release());
  await play(page, 1.2);
  await shot(page, '34-wreck-interior');
});

// ------------------------------------------------------------------ menus and first run (stage 6)

test('first launch: who is swimming?', async ({ page }) => {
  await open(page, '&onboarding');
  await expect(page.locator('.names-panel')).toHaveClass(/open/);
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'shots/35-names-panel.png' });
});

test('settings panel on the dock', async ({ page }) => {
  await open(page, '');
  await page.locator('.settings-btn').click();
  await expect(page.locator('.settings')).toHaveClass(/open/);
  await page.locator('.settings .music').click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'shots/36-settings.png' });
});

test('first-run hint: touch and hold to swim', async ({ page }) => {
  await open(page, '&onboarding&start=sea&x=1500&depth=4');
  await expect(page.locator('.hint-swim')).toHaveClass(/open/, { timeout: 20_000 });
  await page.evaluate(() => {
    for (const a of document.getAnimations()) {
      a.pause();
      a.currentTime = 900;
    }
  });
  await shot(page, '37-hint-swim');
});

test('first-run hint: tap a creature', async ({ page }) => {
  await open(page, '&onboarding&start=sea&x=1500&depth=4');
  // Swimming a little completes the first hint; then a creature comes near.
  await cruise(page, 200, 0, 2);
  await page.evaluate(() => {
    window.__ocean.release();
    window.__ocean.visit('starfish', -300, -90, 2);
  });
  await expect(page.locator('.hint-tap')).toHaveClass(/open/, { timeout: 30_000 });
  await page.evaluate(() => {
    for (const a of document.getAnimations()) {
      a.pause();
      a.currentTime = 520;
    }
  });
  await shot(page, '38-hint-tap');
});

for (const [w, h, tag] of [[844, 390, 'a'], [915, 412, 'b'], [667, 375, 'c']] as const) {
  test(`busy reef scene at ${w}x${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await open(page, '&start=sea&x=7200&depth=9');
    await page.evaluate(() => {
      const o = window.__ocean;
      // A school over the reef.
      const fish = o.members('smallFish');
      const k = Math.max(0, fish.findIndex((m) => m.x > 6800 && m.x < 8800));
      o.visit('smallFish', -420, 0, k);
    });
    await cruise(page, 230, 0, 3);
    await shot(page, `39${tag}-viewport-${w}x${h}`);
  });
}

test('the fox paddles beside the big sister', async ({ page }) => {
  await open(page, '&start=sea&x=2600&depth=4');
  await cruise(page, 260, 0, 3);
  await shot(page, '40-fox-swim');
});

test('diving head first', async ({ page }) => {
  await open(page, '&start=sea&x=2600&depth=2');
  await cruise(page, 120, 320, 1.2);
  await shot(page, '41-dive');
});

for (const [id, x, depth, n] of [
  ['stingray', 4300, 7, '42'],
  ['gardenEel', 15200, 19, '43'],
  ['hermitCrab', 1600, 3, '44'],
  ['butterflyfish', 7200, 9, '45'],
  ['lobster', 10200, 15, '46'],
  ['nudibranch', 7400, 10, '47'],
  ['blueFish', 4300, 6, '48'],
  ['whale', 22000, 14, '49'],
  ['mantaRay', 22000, 8, '49a'],
  ['sunfish', 22000, 8, '49b'],
  ['tuna', 22000, 4, '49c'],
  ['anglerfish', 23000, 38, '49d'],
  ['lionfish', 32500, 16, '49e'],
  ['flounder', 40000, 4, '49f'],
] as const) {
  test(`${id} up close`, async ({ page }) => {
    await open(page, `&start=sea&x=${x}&depth=${depth}`);
    await page.evaluate((sp) => window.__ocean.visit(sp, sp === 'whale' || sp === 'mantaRay' ? -520 : -200, sp === 'whale' || sp === 'mantaRay' ? -60 : -90), id);
    await play(page, 1);
    await shot(page, `${n}-${id}`);
  });
}

test('whale ride', async ({ page }) => {
  await open(page, '&start=sea&x=22000&depth=14');
  const w = await page.evaluate(() => window.__ocean.visit('whale', -200, -150));
  await play(page, 0.3);
  await page.evaluate((i) => window.__ocean.tapCreature(i), w);
  await play(page, 2.5);
  expect((await page.evaluate(() => window.__ocean.state())).riding).toBe(true);
  await shot(page, '50-whale-ride');
});

test('the polar sea and the iceberg', async ({ page }) => {
  await swimAt(page, '60-polar-iceberg', 50900, 0.6, [51300, 40]);
});

test('the snowy shore at the end of the sea', async ({ page }) => {
  await swimAt(page, '61-snowy-shore', 54900, 0.6, [55300, 40]);
});

test('hot springs on the trench floor', async ({ page }) => {
  await swimAt(page, '62-hot-springs', 25000, 42, [25350, 3700]);
});

test('riding the home current', async ({ page }) => {
  await open(page, '&start=sea&x=30700&depth=19.5');
  await page.evaluate(() => window.__ocean.steer(30300, 1850));
  await page.waitForFunction(() => window.__ocean.state().current === 'home', null, { timeout: 10_000 });
  await page.evaluate(() => window.__ocean.release());
  await play(page, 2);
  await shot(page, '63-current-ride');
});

for (const [name, x, depth, aim] of [
  ['64-night-surface', 3000, 0.6, [3400, 30]],
  ['65-night-reef', 7300, 7, [7700, 640]],
  ['66-night-aurora', 50900, 0.6, [51300, 30]],
] as const) {
  test(`night: ${name}`, async ({ page }) => {
    await open(page, `&start=sea&x=${x}&depth=${depth}`);
    await page.evaluate(() => window.__ocean.night(true));
    await page.evaluate(([ax, ay]) => window.__ocean.steer(ax, ay), aim);
    await play(page, 2.5);
    await shot(page, name);
  });
}

test('night on the dock', async ({ page }) => {
  await open(page, '');
  await page.evaluate(() => window.__ocean.night(true));
  await play(page, 1);
  await shot(page, '67-night-dock');
});

test('the turtle granny and her speech bubble', async ({ page }) => {
  await swimAt(page, '68-granny', 6150, 9, [6350, 810]);
});

test('lost hatchlings wait for their mother', async ({ page }) => {
  await swimAt(page, '69-hatchlings', 1750, 1.2, [1810, 108]);
});

test('the hide-and-seek octopus, waiting and hidden', async ({ page }) => {
  await swimAt(page, '70-octopus-wait', 8900, 12, [9150, 1140]);
  await page.evaluate(() => window.__ocean.tapOctopus());
  await page.evaluate(() => window.__ocean.steer(9400, 1100));
  await play(page, 2.2);
  await shot(page, '71-octopus-hidden');
});

/** Presses a hand-signal button and shoots after `wait` game seconds. */
async function sign(page: Page, name: 'come' | 'away' | 'play', wait: number, shotName: string): Promise<void> {
  await page.locator(`.sign-${name}`).click();
  await play(page, wait);
  await shot(page, shotName);
}

test('hand signals: come, shall we play, and the fish answering', async ({ page }) => {
  await open(page, '&start=sea&x=7300&depth=7');
  await page.evaluate(() => window.__ocean.release());
  await play(page, 1.2);
  await sign(page, 'come', 0.75, '72-sign-come');
  await play(page, 2.5);
  await shot(page, '73-fish-came');
  await sign(page, 'play', 0.8, '74-sign-play');
  await play(page, 3);
  await shot(page, '75-play-swirl');
  await sign(page, 'away', 0.7, '76-sign-away');
});

test('the tunnel: its mouth by the hot springs, the passage, a grotto, and out into the polar abyss', async ({ page }) => {
  await swimAt(page, '77-tunnel-mouth', 27250, 38.5, [27750, 3500]);
  await swimAt(page, '78-tunnel', 30500, 44.5, [30900, 4010]);
  await swimAt(page, '79-tunnel-grotto', 38900, 50.5, [39300, 4545]);
  await swimAt(page, '80-tunnel-exit', 47000, 55.3, [47400, 4980]);
});

test('night: plankton stirred up at the surface, and a glowing current', async ({ page }) => {
  await open(page, '&start=sea&x=3000&depth=0.9');
  await page.evaluate(() => window.__ocean.night(true));
  await cruise(page, 500, 20, 2.4);
  await shot(page, '83-night-plankton');
  await open(page, '&start=sea&x=26000&depth=21');
  await page.evaluate(() => window.__ocean.night(true));
  await page.evaluate(() => window.__ocean.steer(25600, 1890));
  await play(page, 2);
  await shot(page, '84-night-current');
});

test('the polar abyss: the giant squid and the deepest chest', async ({ page }) => {
  await open(page, '&start=sea&x=48600&depth=60');
  await page.evaluate(() => window.__ocean.visit('giantSquid', 420, -30, 1));
  await page.evaluate(() => window.__ocean.release());
  await play(page, 1.5);
  await shot(page, '81-giant-squid');
  await swimAt(page, '82-abyss-chest', 49800, 99.5, [50100, 9050]);
});

test('the polar sea: its shelf garden, belugas and polar cod, sea angels and comb jellies in the dark', async ({ page }) => {
  await swimAt(page, '82b-polar-shelf', 45800, 7, [46200, 700]);
  await open(page, '&start=sea&x=52000&depth=14');
  await page.evaluate(() => window.__ocean.visit('beluga', -420, -40));
  await page.evaluate(() => window.__ocean.release());
  await play(page, 1.5);
  await shot(page, '82c-belugas');
  await open(page, '&start=sea&x=49000&depth=40');
  await page.evaluate(() => window.__ocean.visit('combJelly', -260, -40, 10));
  await page.evaluate(() => window.__ocean.release());
  await play(page, 1.5);
  await shot(page, '82d-comb-jellies');
});

test('the warm sea: the snow tunnel, the coral valley, the giant clams, the boat and the sunken city', async ({ page }) => {
  // Many places, and the pelican's dive is waited for in game time.
  test.setTimeout(300_000);
  await swimAt(page, '85-snow-tunnel-mouth', 52500, 24, [53100, 2400]);
  await swimAt(page, '86-snow-tunnel-grotto', 56700, 29, [57300, 2620]);
  await swimAt(page, '87-snow-tunnel-exit', 60700, 14.6, [61300, 1300]);
  await swimAt(page, '88-coral-valley', 62200, 13.5, [62800, 1220]);
  await swimAt(page, '89-coral-arch', 63000, 13.5, [63800, 1250]);
  await swimAt(page, '90-coral-cave', 65600, 14, [66100, 1300]);
  await swimAt(page, '90b-snow-tunnel-climb', 58600, 26, [59200, 2200]);
  // A cleaning station: the sister stops and the cleaners come to nibble her.
  await open(page, '&start=sea&x=62840&depth=12');
  await page.evaluate(() => window.__ocean.visit('cleanerShrimp', -70, -80));
  await page.evaluate(() => window.__ocean.release());
  await play(page, 4.5);
  await shot(page, '90c-cleaning-station');
  await open(page, '&start=sea&x=69800&depth=6');
  await page.evaluate(() => window.__ocean.visit('giantClam', -200, -60));
  await page.evaluate(() => window.__ocean.release());
  await play(page, 4);
  await shot(page, '91-giant-clam-open');
  await swimAt(page, '92-boat', 69900, 1.2, [70300, 100]);
  // Every pearl back: the sail goes up and the boat sails off; then the pelican dives.
  await page.evaluate(() => {
    for (const it of window.__ocean.scene.helpers.questItems('boat')) it.state = 3;
  });
  await play(page, 2.5);
  await shot(page, '92b-boat-sail');
  // The pelican's dive: in the air with its wings folded, and flying home with the fish.
  await open(page, '&start=sea&x=70000&depth=0.3');
  await page.evaluate(() => {
    for (const it of window.__ocean.scene.helpers.questItems('boat')) it.state = 3;
  });
  await page.waitForFunction(() => window.__ocean.scene.helpers.questOwner('boat')!.dive >= 1.3, null, { timeout: 15_000, polling: 'raf' });
  await shot(page, '92c-pelican-plunge');
  await page.waitForFunction(() => window.__ocean.scene.helpers.questOwner('boat')!.dive >= 2.6, null, { timeout: 15_000, polling: 'raf' });
  await shot(page, '92d-pelican-fish');
  await swimAt(page, '93-city-gate', 73300, 11.5, [74000, 1030]);
  await swimAt(page, '94-bell-tower', 75700, 8, [76400, 720]);
  // Someone peeking out of a window (it ducks when a sister rushes close).
  await open(page, '&start=sea&x=74700&depth=11');
  await play(page, 6);
  await shot(page, '94b-window-peekers');
  await swimAt(page, '95-city-square', 76600, 11.5, [77400, 1030]);
  await swimAt(page, '96-temple', 77800, 11.5, [78500, 1030]);
  await swimAt(page, '97-palace', 80300, 7, [81000, 630]);
  await open(page, '&start=sea&x=76300&depth=11');
  await page.evaluate(() => window.__ocean.night(true));
  await page.evaluate(() => window.__ocean.steer(77000, 1000));
  await play(page, 2);
  await shot(page, '98-city-night');
  await open(page, '&start=sea&x=84300&depth=2');
  await page.evaluate(() => window.__ocean.night(false));
  await page.evaluate(() => window.__ocean.steer(85000, 150));
  await play(page, 2.2);
  await shot(page, '99-east-beach');
});

test('the developer menu (a long press on the pause button)', async ({ page }) => {
  await open(page, '&start=sea&x=46000&depth=3');
  await page.evaluate(() => window.__ocean.release());
  const box = (await page.locator('.pause').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(2_500);
  await shot(page, '100-dev-hold');
  await page.waitForTimeout(2_000);
  await page.mouse.up();
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'shots/101-dev-menu.png' });
});
