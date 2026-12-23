import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { launch, openWorld } from './gpu.mjs';
import { fps, frames, shot, stills } from './storyboard.mjs';

const onlyStills = process.argv.includes('--stills-only');
const outDir = process.env.OUT_DIR || 'out';
const dt = 1 / fps;
fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync('stills', { recursive: true });
if (!onlyStills) fs.mkdirSync('frames', { recursive: true });

const browser = await launch();
try {
  const { page, frame, check } = await openWorld(browser);
  const cdp = await page.context().newCDPSession(page);
  async function render(input, file) {
    await frame(input, dt);
    const { data } = await cdp.send('Page.captureScreenshot', {
      format: 'png', optimizeForSpeed: true, fromSurface: true
    });
    check();
    const png = Buffer.from(data, 'base64');
    if (png.readUInt32BE(16) !== 1920 || png.readUInt32BE(20) !== 1080) {
      throw new Error('Wrong viewport at ' + file);
    }
    fs.writeFileSync(file, png);
  }

  for (const [name, state] of Object.entries(stills)) {
    const source = 'stills/' + name + '.png';
    await render(state, source);
    execFileSync('ffmpeg', [
      '-v', 'error', '-y', '-i', source, '-c:v', 'libwebp', '-quality', '90',
      '-an', path.join(outDir, name + '.webp')
    ]);
    console.log('[still]', name);
  }
  if (!onlyStills) {
    const start = performance.now();
    for (let i = 0; i < frames; i++) {
      await render(shot(i), 'frames/frame_' + String(i).padStart(4, '0') + '.png');
      if ((i + 1) % fps === 0 || i + 1 === frames) {
        const elapsed = ((performance.now() - start) / 1000).toFixed(1);
        console.log('[capture]', i + 1, '/', frames, 'in', elapsed, 's');
      }
    }
  }
  check();
} finally {
  await browser.close();
}
