/**
 * Flows that need forcing, run against the test build (`window.__ocean`): playing with a
 * creature, the shark's warning, a forced catch and what it resets, calm mode.
 */
import { expect, test, type Page } from './fixtures';
import './api';
import { seedReturningPlayer } from './seed';

test.beforeEach(async ({ page }) => {
  await seedReturningPlayer(page);
});

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

async function open(page: Page, query: string): Promise<void> {
  await page.goto(`./${query}`);
  await page.waitForFunction(() => window.__ocean?.ready === true, null, { timeout: 45_000 });
}

/** Lets game time pass. */
async function play(page: Page, seconds: number): Promise<void> {
  await page.evaluate(async (s) => {
    const end = window.__ocean.scene.clock + s;
    while (window.__ocean.scene.clock < end) await new Promise((r) => setTimeout(r, 30));
  }, seconds);
}

/**
 * Waits until `fn` holds in the page, giving the game `seconds` of its own time to get there,
 * not the machine's: a slow runner draws fewer frames, so the game's time passes more slowly.
 */
async function until<A>(page: Page, fn: (arg: A) => unknown, arg: A, seconds: number): Promise<void> {
  let settled = false;
  const holds = page.waitForFunction(fn as (arg: unknown) => unknown, arg as unknown, { timeout: 0 });
  holds.catch(() => undefined);
  const late = play(page, seconds).then(
    () => {
      if (!settled) throw new Error(`not within ${seconds} s of game time: ${String(fn)}`);
    },
    () => undefined,
  );
  try {
    await Promise.race([holds, late]);
  } finally {
    settled = true;
  }
}

test('playing with a creature, then the shark: warning, catch, back on the dock, jump again', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page, '?debug=1');
  await page.evaluate(() => localStorage.clear());
  await open(page, '?debug=1&start=sea&x=1500&depth=4');

  // Tap a crab: its trick counts as played (and met) in the fish book.
  const crab = await page.evaluate(() => window.__ocean.visit('crab', -260, -60, 1));
  expect(crab).toBeGreaterThanOrEqual(0);
  await play(page, 0.5);
  await page.evaluate((i) => window.__ocean.tapCreature(i), crab);
  await play(page, 0.5);
  expect(await page.evaluate(() => window.__ocean.book().crab)).toEqual({ met: true, played: 1 });

  // A shark visit starts with the warning: the fin at the screen edge.
  await page.evaluate(() => window.__ocean.sharkVisit());
  await play(page, 0.4);
  expect(await page.evaluate(() => window.__ocean.shark().phase)).toBe('warning');
  await expect(page.locator('.shark-alert')).toHaveClass(/open/);

  // A forced catch: bubbles, then the dock with the sisters sitting; the jump is right there.
  await page.evaluate(() => window.__ocean.sharkCatch());
  await expect(page.locator('.ui')).toHaveAttribute('data-phase', 'caught');
  await expect(page.locator('.wipe')).toHaveClass(/run/);
  await expect(page.locator('.ui')).toHaveAttribute('data-phase', 'dock', { timeout: 30_000 });
  const st = await page.evaluate(() => window.__ocean.state());
  expect(st.lead.mode).toBe('sit');
  expect(st.follower.mode).toBe('sit');
  expect(st.chain).toBe(0);
  expect(st.riding).toBe(false);
  expect(st.shark).toBe('away');
  await expect(page.locator('.jump')).toBeVisible();
  await expect(page.locator('.shark-alert')).not.toHaveClass(/open/);
  // The book survives the catch.
  expect(await page.evaluate(() => window.__ocean.book().crab?.played)).toBe(1);
  await page.locator('.jump').tap();
  await expect(page.locator('.ui')).toHaveAttribute('data-phase', 'jump');
  expect(errors).toEqual([]);
});

test('calm mode keeps the shark away', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page, '?debug=1&start=sea&x=1500&depth=4');
  await page.evaluate(() => window.__ocean.calm(true));
  await page.evaluate(() => window.__ocean.sharkVisit());
  await play(page, 1);
  expect(await page.evaluate(() => window.__ocean.shark().phase)).toBe('away');
  await page.evaluate(() => window.__ocean.calm(false));
  expect(errors).toEqual([]);
});

test('the shark stays above 26 m while chasing a sister diving into the trench, and never visits the trench', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page, '?debug=1&start=sea&x=13400&depth=17');
  await page.evaluate(() => {
    const o = window.__ocean;
    const l = o.state().lead;
    o.sharkAt('chase', l.x - 900, l.y, 0);
    o.steer(20600, 3600);
  });
  let deepest = 0;
  for (let i = 0; i < 10; i++) {
    await play(page, 0.5);
    deepest = Math.max(deepest, await page.evaluate(() => window.__ocean.shark().y));
  }
  expect(deepest).toBeGreaterThan(0);
  expect(deepest).toBeLessThanOrEqual(26 * 90);
  // In the trench a visit never starts, however long they stay.
  await page.evaluate(() => window.__ocean.teleport(23000, 40));
  await page.evaluate(() => window.__ocean.sharkVisit());
  await play(page, 2);
  expect(await page.evaluate(() => window.__ocean.shark().phase)).toBe('away');
  expect(errors).toEqual([]);
});

test('headlamps switch on below 28 m and off again above 24 m', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page, '?debug=1&start=sea&x=20200&depth=20');
  await play(page, 0.5);
  expect((await page.evaluate(() => window.__ocean.state())).lead.lampOn).toBe(false);
  await page.evaluate(() => window.__ocean.teleport(20300, 31));
  await play(page, 0.8);
  const deep = await page.evaluate(() => window.__ocean.state());
  expect(deep.lead.lampOn).toBe(true);
  expect(deep.dark).toBe(true);
  // Between 24 and 28 m they stay on (no blinking around the switch depth).
  await page.evaluate(() => window.__ocean.teleport(20200, 26));
  await play(page, 0.5);
  expect((await page.evaluate(() => window.__ocean.state())).lead.lampOn).toBe(true);
  await page.evaluate(() => window.__ocean.teleport(20200, 21));
  await play(page, 0.5);
  expect((await page.evaluate(() => window.__ocean.state())).lead.lampOn).toBe(false);
  // The wreck's dark hold switches them on at any depth.
  await page.evaluate(() => window.__ocean.teleport(18070, 24));
  await play(page, 0.6);
  expect((await page.evaluate(() => window.__ocean.state())).lead.lampOn).toBe(true);
  expect(errors).toEqual([]);
});

test('a hot spring lifts the sisters, and a current carries them like a slide until a tap lets go', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page, '?debug=1&start=sea&x=25250&depth=44');
  await page.evaluate(() => window.__ocean.release());
  const y0 = (await page.evaluate(() => window.__ocean.state())).lead.y;
  await play(page, 1.5);
  const y1 = (await page.evaluate(() => window.__ocean.state())).lead.y;
  expect(y0 - y1).toBeGreaterThan(300);

  // Into the outbound current: it catches the lead and carries everyone far along.
  await page.evaluate(() => window.__ocean.teleport(13950, 10.8));
  await page.evaluate(() => window.__ocean.steer(14400, 960));
  await until(page, () => window.__ocean.state().current === 'out', null, 10);
  await page.evaluate(() => window.__ocean.release());
  const x0 = (await page.evaluate(() => window.__ocean.state())).lead.x;
  await play(page, 3);
  const st = await page.evaluate(() => window.__ocean.state());
  expect(st.current).toBe('out');
  expect(st.lead.x - x0).toBeGreaterThan(2000);
  // A tap anywhere lets go.
  await page.touchscreen.tap(300, 300);
  await until(page, () => window.__ocean.state().current === '', null, 5);
  expect(errors).toEqual([]);
});

test('night mode: the button turns the sea dark, the lamps come on, and it is remembered', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page, '?debug=1&start=sea&x=2600&depth=3');
  expect((await page.evaluate(() => window.__ocean.state())).dark).toBe(false);
  await page.locator('.night-btn').tap();
  await expect(page.locator('.ui')).toHaveAttribute('data-night', 'on');
  await play(page, 3);
  const st = await page.evaluate(() => window.__ocean.state());
  expect(st.dark).toBe(true);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('ocean.save.v1') ?? '{}').night)).toBe(true);
  await open(page, '?debug=1&start=sea&x=2600&depth=3');
  await expect(page.locator('.ui')).toHaveAttribute('data-night', 'on');
  await page.locator('.night-btn').tap();
  await expect(page.locator('.ui')).toHaveAttribute('data-night', 'off');
  expect(errors).toEqual([]);
});

test('helping: glasses back to the turtle granny, hatchlings to their mother, the octopus game', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page, '?debug=1&start=sea&x=4600&depth=8');
  await page.evaluate(() => localStorage.removeItem('ocean.save.v1'));
  await open(page, '?debug=1&start=sea&x=4600&depth=8');
  // Swim to the glasses in the seagrass: picked up; then to the granny: given back.
  await page.evaluate(() => window.__ocean.steer(4700, 1000));
  await play(page, 2.5);
  await page.evaluate(() => window.__ocean.teleport(6420, 10.6));
  await page.evaluate(() => window.__ocean.release());
  await until(page, () => window.__ocean.state().helping.returned === 1, null, 8);
  // Back to the dock and in again: what was given back stays given back for the rest of the game.
  await page.evaluate(() => window.__ocean.toDock());
  await page.evaluate(() => window.__ocean.teleport(4600, 8));
  expect(await page.evaluate(() => window.__ocean.state().helping.returned)).toBe(1);

  // The hatchlings follow and go home to their mother.
  await page.evaluate(() => window.__ocean.teleport(2250, 2.9));
  await until(page, () => window.__ocean.state().helping.following === 1, null, 5);
  await page.evaluate(() => window.__ocean.teleport(5300, 5.6));
  await until(page, () => window.__ocean.state().helping.reunions === 1, null, 8);

  // The octopus: a tap starts the game, it hides, a tap finds it.
  await page.evaluate(() => window.__ocean.teleport(9000, 12));
  expect(await page.evaluate(() => window.__ocean.tapOctopus())).toBe(true);
  await until(page, () => window.__ocean.octopus().phase === 1, null, 5);
  expect(await page.evaluate(() => window.__ocean.tapOctopus())).toBe(true);
  expect(await page.evaluate(() => window.__ocean.octopus().phase)).toBe(2);

  // A new start of the game: everything is lost again, to be helped again.
  await open(page, '?debug=1&start=sea&x=4600&depth=8');
  const h = await page.evaluate(() => window.__ocean.state().helping);
  expect(h.returned).toBe(0);
  expect(h.reunions).toBe(0);
  expect(await page.evaluate(() => window.__ocean.octopus().phase)).toBe(0);
  expect(await page.evaluate(() => 'quests' in JSON.parse(localStorage.getItem('ocean.save.v1') ?? '{}'))).toBe(false);
  expect(errors).toEqual([]);
});

test('hand signals: the buttons make the lead sign, her sister and the fish answer, "play" starts the octopus game', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page, '?debug=1&start=sea&x=7300&depth=7');
  await page.evaluate(() => window.__ocean.release());
  await play(page, 1);
  // "Come here": she signs, fish swim over, her sister comes to her side.
  await page.locator('.sign-come').click();
  await until(page, () => window.__ocean.state().signs.lead === 1, null, 3);
  await until(page, () => window.__ocean.state().signs.answering > 0, null, 3);
  await play(page, 2.2);
  let st = await page.evaluate(() => window.__ocean.state());
  expect(st.signs.lead).toBe(0);
  expect(Math.hypot(st.follower.x - st.lead.x, st.follower.y - st.lead.y)).toBeLessThan(300);
  // "Shall we play?": her sister answers with the same open arms, the fish keep answering.
  await page.locator('.sign-play').click();
  await until(page, () => window.__ocean.state().signs.follower === 3, null, 3);
  st = await page.evaluate(() => window.__ocean.state());
  expect(st.signs.answering).toBeGreaterThan(0);
  // "Go away": they dart off.
  await play(page, 2);
  await page.locator('.sign-away').click();
  await until(page, () => window.__ocean.state().signs.lead === 2, null, 3);
  expect(await page.evaluate(() => window.__ocean.state().signs.given)).toBe(3);

  // "Shall we play?" next to the waiting octopus starts hide-and-seek.
  await page.evaluate(() => window.__ocean.teleport(9000, 12));
  await page.evaluate(() => window.__ocean.release());
  await play(page, 2.2);
  expect(await page.evaluate(() => window.__ocean.octopus().phase)).toBe(0);
  await page.locator('.sign-play').click();
  await until(page, () => window.__ocean.octopus().phase === 1, null, 5);

  // Only while swimming.
  await page.evaluate(() => window.__ocean.toDock());
  await expect(page.locator('.signs')).toBeHidden();
  expect(errors).toEqual([]);
});

/** Swims a stretch of tunnel `index`, steering at a point a little ahead on its middle line. */
async function swimTunnel(page: Page, index: number, fromX: number, toX: number): Promise<void> {
  await page.evaluate(([i, x]) => {
    const t = window.__ocean.scene.worldView.tunnels[i as number]!;
    window.__ocean.teleport(x as number, t.centreAt(x as number) / 90);
  }, [index, fromX]);
  for (let k = 0; k < 80; k++) {
    const done = await page.evaluate(([i, end]) => {
      const sea = window.__ocean.scene;
      const t = sea.worldView.tunnels[i as number]!;
      const ax = sea.lead.x + 220;
      window.__ocean.steer(ax, t.has(ax) ? t.centreAt(ax) : sea.lead.y);
      return sea.lead.x > (end as number);
    }, [index, toX]);
    if (done) break;
    await play(page, 0.4);
    // Never up out of the passage through the rock above.
    const st = await page.evaluate((i) => {
      const sea = window.__ocean.scene;
      const t = sea.worldView.tunnels[i]!;
      const x = sea.lead.x;
      return { x, y: sea.lead.y, c: t.has(x) ? t.centreAt(x) : NaN, h: t.has(x) ? t.halfAt(x) : NaN, g: sea.ground.groundY(x) };
    }, index);
    if (st.c - st.h > st.g + 50) expect(Math.abs(st.y - st.c)).toBeLessThan(st.h);
  }
  expect(await page.evaluate(() => window.__ocean.scene.lead.x)).toBeGreaterThan(toX);
}

test('the tunnel: in from the trench, through the passage, and out into the polar abyss', async ({ page }) => {
  // A long swim: more time on a slow runner.
  test.slow();
  const errors = collectErrors(page);
  // Swims a stretch of the tunnel, steering at a point a little ahead on its middle line.
  const swim = (fromX: number, toX: number): Promise<void> => swimTunnel(page, 0, fromX, toX);
  await open(page, '?debug=1&start=sea&x=26900&depth=38');
  // In through the mouth by the hot springs.
  await swim(26950, 29200);
  // A stretch with a grotto.
  await swim(38200, 40000);
  // Out of the far mouth into the abyss.
  await swim(45800, 47900);
  const st = await page.evaluate(() => window.__ocean.state());
  expect(st.lead.y).toBeGreaterThan(4500);
  expect(errors).toEqual([]);
});

test('the warm sea: the developer menu, the snow tunnel, the boat, the bells', async ({ page }) => {
  // A long swim: more time on a slow runner.
  test.slow();
  const errors = collectErrors(page);
  await open(page, '?debug=1&start=sea&x=46000&depth=3');
  await page.evaluate(() => window.__ocean.release());
  // A tap on the pause button pauses as always.
  const pause = page.locator('.pause');
  await pause.click();
  await expect(page.locator('.menu.open')).toHaveCount(1);
  await page.locator('.menu-btn.resume').click();
  // Holding it for four seconds opens the developer menu instead (and does not pause as well);
  // a shorter hold does not.
  const box = (await pause.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(2_000);
  await page.mouse.up();
  await expect(page.locator('.dev-menu')).toBeHidden();
  await page.locator('.menu-btn.resume').isVisible().then(async (v) => v && page.locator('.menu-btn.resume').click());
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(4_400);
  await page.mouse.up();
  await expect(page.locator('.dev-menu')).toBeVisible();
  await expect(page.locator('.menu.open')).toHaveCount(0);
  expect(await page.evaluate(() => window.__ocean.state().paused)).toBe(true);
  // Every place is there; a tap goes there and carries on swimming.
  await expect(page.locator('.dev-place')).toHaveCount(30);
  await page.locator('.dev-place', { hasText: 'Korallilaakso' }).click();
  await expect(page.locator('.dev-menu')).toBeHidden();
  const st = await page.evaluate(() => window.__ocean.state());
  expect(st.paused).toBe(false);
  expect(st.phase).toBe('swim');
  expect(Math.abs(st.lead.x - 61900)).toBeLessThan(300);

  // The snow tunnel: in from the polar abyss, under the land, out into the coral valley.
  await swimTunnel(page, 1, 52900, 55000);
  await swimTunnel(page, 1, 56300, 58000);
  await swimTunnel(page, 1, 60200, 61400);
  expect(await page.evaluate(() => window.__ocean.state().lead.y)).toBeLessThan(1500);

  // A giant clam opens for a sister waiting beside it and gives a pearl; it goes to the pelican's boat.
  const before = await page.evaluate(() => window.__ocean.state().helping.returned);
  const hidden = () => window.__ocean.scene.helpers.questItems('boat').filter((i) => i.state === 4).length;
  expect(await page.evaluate(hidden)).toBe(5);
  await page.evaluate(() => window.__ocean.visit('giantClam', -150, -40));
  await page.evaluate(() => window.__ocean.release());
  await until(page, () => window.__ocean.scene.helpers.questItems('boat').some((i) => i.state === 0), null, 12);
  const pearl = await page.evaluate(() => {
    const it = window.__ocean.scene.helpers.questItems('boat').find((i) => i.state === 0)!;
    return { id: it.id, x: it.x, y: it.y };
  });
  expect(await page.evaluate(hidden)).toBe(4);
  // Waiting on beside the same clam gives no second pearl.
  await page.waitForTimeout(6_000);
  expect(await page.evaluate(hidden)).toBe(4);
  await page.evaluate(([x, y]) => window.__ocean.teleport(x as number, (y as number) / 90), [pearl.x, pearl.y]);
  await page.evaluate(() => window.__ocean.release());
  await until(page, (id) => window.__ocean.scene.helpers.questItems('boat').find((i) => i.id === id)!.state === 1, pearl.id, 5);
  await page.evaluate(() => window.__ocean.teleport(70500, 1.2));
  await until(page, (b) => window.__ocean.state().helping.returned === b + 1, before, 8);
  // With every pearl back, the sail goes up and the boat sails off along the terrace.
  await page.evaluate(() => {
    for (const it of window.__ocean.scene.helpers.questItems('boat')) it.state = 3;
  });
  await until(page, () => window.__ocean.scene.helpers.questOwner('boat')!.raise >= 1, null, 5);
  const x0 = await page.evaluate(() => window.__ocean.scene.helpers.questOwner('boat')!.x);
  await page.waitForTimeout(1_500);
  expect(Math.abs((await page.evaluate(() => window.__ocean.scene.helpers.questOwner('boat')!.x)) - x0)).toBeGreaterThan(40);
  // Now and then the pelican flies off and dives for a fish.
  await until(page, () => window.__ocean.scene.helpers.questOwner('boat')!.dive > 1.6, null, 15);

  // A singing crystal rings only when a sister touches it, not when she swims close by.
  const chime = await page.evaluate(() => {
    const t = window.__ocean.scene.worldView.tunnelLayer;
    // One in the middle of the list (deep inside the tunnel), at rest.
    const i = Math.floor(t.chimeCount / 2);
    return { i, ...t.chime(i)! };
  });
  await page.evaluate((c) => {
    const sea = window.__ocean.scene;
    // Past it on the open side (below one on the roof, above one on the floor), her middle far
    // enough off that no part of her touches it.
    const y = c.roof ? c.y + c.r + 120 : c.y - c.r - 120;
    sea.placeAt(c.x - 420, y);
    sea.startSwimming(true);
    window.__ocean.steer(c.x + 600, y);
  }, chime);
  await play(page, 2.5);
  expect(await page.evaluate((i) => window.__ocean.scene.worldView.tunnelLayer.chime(i)!.ring, chime.i)).toBe(0);
  await page.evaluate((c) => {
    const sea = window.__ocean.scene;
    window.__ocean.release();
    sea.placeAt(c.x, c.y);
  }, chime);
  await until(page, (i) => window.__ocean.scene.worldView.tunnelLayer.chime(i)!.ring > 0, chime.i, 3);

  // A bell rings when a sister swims into it.
  await page.evaluate(() => {
    const sea = window.__ocean.scene;
    const b = sea.world.bells[0]!;
    sea.placeAt(b.x - 300, b.y + 60);
    sea.startSwimming(true);
    window.__ocean.steer(b.x + 400, b.y + 60);
  });
  await until(page, () => Math.abs(window.__ocean.scene.worldView.bells.angle(0)) > 0.05, null, 5);
  expect(errors).toEqual([]);
});

test('swimming on from the dive never stops dead (no hidden shore in open water)', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page, '?start=sea');
  // A finger held ahead of the lead: she swims on at full speed past x 2100.
  const stops = await page.evaluate(async () => {
    const sea = window.__ocean.scene;
    window.__ocean.steer(sea.lead.x + 500, sea.lead.y);
    let last = 0;
    let n = 0;
    // Game time, not the machine's: a slow runner only takes longer.
    const t0 = sea.clock;
    while (sea.lead.x < 2200 && sea.clock - t0 < 15) {
      await new Promise((r) => requestAnimationFrame(r));
      if (last > 100 && sea.lead.vx < 1) n++;
      last = sea.lead.vx;
    }
    return { n, x: sea.lead.x };
  });
  expect(stops.x).toBeGreaterThan(2200);
  expect(stops.n).toBe(0);
  expect(errors).toEqual([]);
});

test('the caves: in by a tap on the reef\'s cave mouth, the key opens the door, paint keeps the light, out by the daylight', async ({ page }) => {
  test.slow();
  const errors = collectErrors(page);
  await open(page, '?debug=1&start=sea&x=65800&depth=13');
  await play(page, 0.5);
  // Swimming past in front of the mouth is not being in the dark: the headlamps stay off.
  await page.evaluate(() => {
    const g = window.__ocean.scene.world.cave.entrance;
    window.__ocean.teleport(g.x, g.y / 90);
  });
  await play(page, 1);
  expect(await page.evaluate(() => window.__ocean.scene.both.some((s) => s.lamp.on))).toBe(false);
  await page.evaluate(() => window.__ocean.teleport(65800, 13));
  await play(page, 0.5);
  // A real tap on the mouth.
  const at = await page.evaluate(() => {
    const s = window.__ocean.scene;
    const g = s.world.cave.entrance;
    const k = s.view.zoom / s.ctx.screen.model.pxPerCss;
    return { x: (g.x - s.view.left) * k, y: (g.y - s.view.top) * k };
  });
  await page.mouse.click(at.x, at.y);
  await until(page, () => window.__ocean.scene.caves.inside, null, 10);
  await play(page, 0.6);
  expect(await page.evaluate(() => window.__ocean.scene.lead.lamp.on)).toBe(false);

  // The closed door keeps them out; the key waits in another passage.
  const far = await page.evaluate(async () => {
    const o = window.__ocean;
    const d = o.scene.world.cave.door;
    o.teleport(d.x - 800, d.y / 90);
    o.steer(d.x + 700, d.y);
    const end = o.scene.clock + 5;
    while (o.scene.clock < end) await new Promise((r) => setTimeout(r, 30));
    o.release();
    return o.scene.lead.x - d.x;
  });
  expect(far).toBeLessThan(-150);
  await page.evaluate(() => {
    const k = window.__ocean.scene.world.cave.key;
    window.__ocean.teleport(k.x, k.y / 90);
  });
  await until(page, () => window.__ocean.scene.caves.door.phase === 'carried', null, 3);

  // In the dim painted cave the lamps come on, and a painting glows on where their light has been.
  await page.evaluate(() => {
    const p = window.__ocean.scene.world.cave.paintings[0]!;
    window.__ocean.teleport(p.x - 420, (p.y + 60) / 90);
    window.__ocean.steer(p.x + 300, p.y - 40);
  });
  await until(page, () => window.__ocean.scene.lead.lamp.on, null, 3);
  await until(page, () => window.__ocean.scene.caves.layer!.paintings.lit(0) > 0.15, null, 8);
  await page.evaluate(() => {
    window.__ocean.release();
    const d = window.__ocean.scene.world.cave.door;
    window.__ocean.teleport(d.x - 420, d.y / 90);
  });
  await play(page, 2);
  expect(await page.evaluate(() => window.__ocean.scene.caves.layer!.paintings.lit(0))).toBeGreaterThan(0.1);

  // Near the door the key flies to the lock; the door rolls away and they swim in to the treasure.
  await until(page, () => window.__ocean.scene.caves.door.open >= 1, null, 8);
  await page.evaluate(() => {
    const d = window.__ocean.scene.world.cave.door;
    window.__ocean.steer(d.x + 900, d.y);
  });
  await until(page, () => window.__ocean.scene.lead.x > window.__ocean.scene.world.cave.door.x + 300, null, 10);

  // Out: swimming into the daylight.
  await page.evaluate(() => {
    const g = window.__ocean.scene.world.cave.exit;
    window.__ocean.release();
    window.__ocean.teleport(g.x + 700, g.y / 90);
    window.__ocean.steer(g.x - 600, g.y);
  });
  await until(page, () => !window.__ocean.scene.caves.inside, null, 12);
  await page.evaluate(() => window.__ocean.release());
  const out = await page.evaluate(() => window.__ocean.scene.lead.x - window.__ocean.scene.world.cave.entrance.x);
  expect(Math.abs(out)).toBeLessThan(600);

  // The palace's shell: tails, and legs again on the dock.
  await page.evaluate(() => {
    const c = window.__ocean.scene.world.charms[0]!;
    window.__ocean.teleport(c.x - 60, (window.__ocean.scene.floorAt(c.x, 900) - 60) / 90);
  });
  await until(page, () => window.__ocean.scene.magic.w >= 1, null, 6);
  await page.evaluate(() => window.__ocean.scene.goToDock(true));
  expect(await page.evaluate(() => window.__ocean.scene.magic.w)).toBe(0);
  expect(errors).toEqual([]);
});

test('the caves: a seed grows in the dark cave, and the player steers the fox through its burrow', async ({ page }) => {
  test.slow();
  const errors = collectErrors(page);
  await open(page, '?debug=1&start=sea&x=91500&depth=26.5');
  await play(page, 0.5);

  // A glowing seed is taken along and grows in the first bed they come to.
  await page.evaluate(() => {
    const s = window.__ocean.scene.world.cave.seeds[0]!;
    window.__ocean.teleport(s.x, s.y / 90);
  });
  await until(page, () => window.__ocean.scene.caves.garden.carried === 1, null, 3);
  await page.evaluate(() => {
    const b = window.__ocean.scene.caves.garden.beds[0]!;
    window.__ocean.teleport(b.x + 40, (b.y - 160) / 90);
  });
  await until(page, () => window.__ocean.scene.caves.garden.beds[0]!.grown >= 1, null, 8);
  expect(await page.evaluate(() => window.__ocean.scene.caves.garden.carried)).toBe(0);

  // The stone rolls away from the burrow's mouth, and a real tap on it sends the fox in.
  await page.evaluate(() => {
    const h = window.__ocean.scene.world.cave.burrows[0]!.hole;
    window.__ocean.teleport(h.x - 160, (h.y - 170) / 90);
  });
  await play(page, 1.2);
  const at = await page.evaluate(() => {
    const s = window.__ocean.scene;
    const h = s.world.cave.burrows[0]!.hole;
    const k = s.view.zoom / s.ctx.screen.model.pxPerCss;
    return { x: (h.x - s.view.left) * k, y: (s.caves.shape.floorAt(h.x, h.y) - 60 - s.view.top) * k };
  });
  await page.mouse.click(at.x, at.y);
  await until(page, () => window.__ocean.scene.caves.fox.active === 0, null, 5);
  const lead = await page.evaluate(() => window.__ocean.scene.lead.x);
  await play(page, 0.4);
  const found = await page.evaluate(async () => {
    const o = window.__ocean;
    const s = o.scene;
    const pts = s.world.cave.burrows[0]!.points;
    const end = s.clock + 45;
    for (let i = 1; i < pts.length && s.clock < end && s.caves.fox.active === 0; ) {
      const [x, y] = pts[i]!;
      const d = Math.hypot(x - s.fox.x, y - s.fox.y);
      if (d < 80 && i < pts.length - 1) i++;
      else o.steer(s.fox.x + ((x - s.fox.x) / d) * 260, s.fox.y + ((y - s.fox.y) / d) * 260);
      await new Promise((r) => setTimeout(r, 30));
    }
    o.release();
    return s.caves.fox.runs[0]!.got;
  });
  expect(found).toBe(true);
  await until(page, () => window.__ocean.scene.caves.fox.given[0], null, 5);
  await play(page, 1);
  // Back with the sisters, who have waited where they were.
  const after = await page.evaluate(() => ({ active: window.__ocean.scene.caves.fox.active, x: window.__ocean.scene.lead.x, fox: window.__ocean.scene.fox.x }));
  expect(after.active).toBe(-1);
  expect(Math.abs(after.x - lead)).toBeLessThan(250);
  expect(Math.abs(after.fox - after.x)).toBeLessThan(500);
  expect(errors).toEqual([]);
});
