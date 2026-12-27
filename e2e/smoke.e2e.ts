import { expect, test, type Page } from '@playwright/test';
import { CI, VENUES } from '../playwright.config';

/*
 * Smoke test in WebKit (Safari's engine) and Firefox: each venue loads, WebGL draws the stadium, a seat view
 * opens from a shared link and closes again, and the day/evening and Low/High switches work, with
 * no errors on the page. Screenshots of each step are attached to the report.
 */

type Stats = { lost: boolean; colours: number; green: number; width: number; height: number };

/** Collects uncaught errors and console errors for the whole test. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  return errors;
}

async function boot(page: Page, url: string): Promise<void> {
  await page.goto(url);
  const loading = page.locator('#loading');
  await expect(loading).toHaveClass(/is-done|is-error/, { timeout: 60_000 });
  const failed = (await loading.getAttribute('class'))?.includes('is-error');
  expect(failed ? await page.locator('#loading-text').textContent() : null).toBeNull();
}

/**
 * Draws a frame and reads it straight back: whether the WebGL context is alive, how many distinct
 * colours there are (a blank or single-colour canvas means nothing drew) and the share of pitch
 * green.
 */
function frameStats(page: Page): Promise<Stats> {
  return page.evaluate(() => {
    const S = (window as unknown as { __stadium: { ctx: { renderer: import('three').WebGLRenderer; scene: import('three').Scene; camera: import('three').Camera } } }).__stadium;
    const r = S.ctx.renderer;
    r.render(S.ctx.scene, S.ctx.camera);
    const gl = r.getContext();
    const width = gl.drawingBufferWidth;
    const height = gl.drawingBufferHeight;
    const px = new Uint8Array(width * height * 4);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const colours = new Set<number>();
    let green = 0;
    let n = 0;
    for (let i = 0; i < px.length; i += 4 * 37) {
      const [cr, cg, cb] = [px[i], px[i + 1], px[i + 2]];
      if (cg > cr + 20 && cg > cb + 20) green++;
      colours.add(((cr >> 4) << 8) | ((cg >> 4) << 4) | (cb >> 4));
      n++;
    }
    return { lost: gl.isContextLost(), colours: colours.size, green: green / n, width, height };
  });
}

type Camera = { cameraController: { busy: boolean; update(dt: number): void } };

/**
 * Waits until the camera has finished flying. A flight moves on at most 0.1 s per drawn frame, so
 * where frames take seconds (Firefox on a CI runner with no GPU) it would take minutes: after 20 s the
 * rest of the flight, and any queued after it, is stepped through directly.
 */
async function settle(page: Page): Promise<void> {
  try {
    await page.waitForFunction(() => !(window as unknown as { __stadium: Camera }).__stadium.cameraController.busy, null, { timeout: 20_000 });
    return;
  } catch {
    // Too slow to fly in real time: finish it below.
  }
  const stillBusy = await page.evaluate(() => {
    const c = (window as unknown as { __stadium: Camera }).__stadium.cameraController;
    for (let i = 0; i < 10 && c.busy; i++) c.update(10);
    return c.busy;
  });
  expect(stillBusy).toBe(false);
}

/**
 * In CI, reports the WebGL renderer and the time per drawn frame as a GitHub annotation (a
 * `::notice` line in the output), readable on the run without signing in.
 */
async function reportRenderer(page: Page): Promise<void> {
  if (!CI) return;
  const { renderer, ms } = await page.evaluate(async () => {
    const gl = (window as unknown as { __stadium: { ctx: { renderer: import('three').WebGLRenderer } } }).__stadium.ctx.renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    const frame = () => new Promise<number>((r) => requestAnimationFrame(r));
    const t0 = await frame();
    let t = t0;
    for (let i = 0; i < 3; i++) t = await frame();
    return { renderer, ms: Math.round((t - t0) / 3) };
  });
  const where = `${test.info().project.name} ${test.info().titlePath[1]}`;
  console.log(`::notice title=WebGL (${where})::${renderer}, ${ms} ms a frame`);
}

async function snap(page: Page, name: string): Promise<void> {
  await test.info().attach(name, { body: await page.screenshot(), contentType: 'image/png' });
}

for (const [venue, url] of Object.entries(VENUES)) {
  test.describe(venue, () => {
    test('loads, draws, opens a seat view and switches the lighting and quality', async ({ page }) => {
      const errors = watchErrors(page);
      await boot(page, url);
      await reportRenderer(page);
      await settle(page);

      // Overview: something drew, including the pitch.
      const overview = await frameStats(page);
      expect(overview.lost).toBe(false);
      expect(overview.colours).toBeGreaterThan(30);
      expect(overview.green).toBeGreaterThan(0.02);
      await snap(page, 'overview');
      // Everything scrolls inside the panel: a page bigger than the screen can slide out of place on a phone.
      expect(await page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight])).toEqual([0, 0]);

      // Phones and phone-sized windows start on Low; a desktop window this size on High.
      const phone = (page.viewportSize()?.width ?? 1280) < 820;
      await expect(page.getByRole('radio', { name: phone ? 'low' : 'high' })).toBeChecked();

      // A shared seat link opens that seat's view.
      const id = await page.evaluate(() => {
        const S = (window as unknown as { __stadium: { stadium: { sections: Array<{ rows: Array<{ seats: unknown[] }> }>; id(ref: { section: number; row: number; seat: number }): string } } }).__stadium;
        const section = Math.floor(S.stadium.sections.length / 2);
        const rows = S.stadium.sections[section].rows;
        const row = Math.floor(rows.length / 2);
        return S.stadium.id({ section, row, seat: Math.floor(rows[row].seats.length / 2) });
      });
      await page.evaluate((h) => (location.hash = h), id);
      await expect(page.getByRole('button', { name: /back to overview/i })).toBeVisible();
      await settle(page);
      const seat = await frameStats(page);
      expect(seat.lost).toBe(false);
      expect(seat.colours).toBeGreaterThan(30);
      await snap(page, `seat ${id}`);

      // Evening, then back to day. Each switch is a transparent radio over its label, so check the
      // radio itself (Firefox reports the radio, not the label text, as what is under the pointer).
      await page.getByRole('radio', { name: 'evening' }).check();
      await expect(page.getByRole('radio', { name: 'evening' })).toBeChecked();
      const evening = await frameStats(page);
      expect(evening.lost).toBe(false);
      expect(evening.colours).toBeGreaterThan(20);
      await snap(page, 'seat, evening');
      await page.getByRole('radio', { name: 'day' }).check();

      // The other quality, then back.
      await page.getByRole('radio', { name: phone ? 'high' : 'low' }).check();
      expect((await frameStats(page)).colours).toBeGreaterThan(30);
      await page.getByRole('radio', { name: phone ? 'low' : 'high' }).check();

      // Back to the overview.
      await page.getByRole('button', { name: /back to overview/i }).click();
      await settle(page);
      expect((await frameStats(page)).green).toBeGreaterThan(0.02);

      expect(errors).toEqual([]);
    });
  });
}
