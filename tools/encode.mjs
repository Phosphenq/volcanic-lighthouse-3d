import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fps, frames } from './storyboard.mjs';

const outDir = process.env.OUT_DIR || 'out';
fs.mkdirSync(outDir, { recursive: true });
const movie = path.join(outDir, 'volcanic_lighthouse_3d.mp4');
const sheet = path.join(outDir, 'video_contact_sheet.png');
const inputs = fs.readdirSync('frames').filter(file => /^frame_\d+\.png$/.test(file)).sort();
assert.deepEqual(inputs, Array.from({ length: frames }, (_, i) =>
  'frame_' + String(i).padStart(4, '0') + '.png'));

function ffmpeg(...args) {
  execFileSync('ffmpeg', ['-nostdin', '-loglevel', 'warning', '-y', ...args], { stdio: 'inherit' });
}
ffmpeg('-framerate', String(fps), '-i', 'frames/frame_%04d.png',
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '15', '-pix_fmt', 'yuv420p',
  '-movflags', '+faststart', '-an', movie);

const fields = 'stream=index,codec_type,codec_name,width,height,r_frame_rate,avg_frame_rate,pix_fmt,duration,nb_frames,nb_read_frames:format=duration,nb_streams';
const probe = JSON.parse(execFileSync('ffprobe', [
  '-v', 'error', '-count_frames', '-show_entries', fields, '-of', 'json', movie
]));
console.log(JSON.stringify(probe, null, 2));
assert.equal(probe.streams.length, 1);
const video = probe.streams[0];
assert.deepEqual([video.codec_type, video.codec_name, video.width, video.height, video.pix_fmt],
  ['video', 'h264', 1920, 1080, 'yuv420p']);
assert.equal(video.r_frame_rate, fps + '/1');
assert.equal(video.avg_frame_rate, fps + '/1');
assert.equal(Number(video.nb_read_frames), frames);
assert.equal(Number(probe.format.duration), frames / fps);
const bytes = fs.readFileSync(movie);
assert.ok(bytes.indexOf('moov') > 0 && bytes.indexOf('moov') < bytes.indexOf('mdat'));

// Decode the finished stream, using exact frame numbers to avoid keyframe rounding.
const seconds = [.3, 1.5, 4, 8.5, 12.5, 15];
const select = seconds.map(t => 'eq(n,' + Math.round(t * fps) + ')').join('+');
ffmpeg('-i', movie, '-vf', "select='" + select + "',scale=640:360:flags=lanczos,tile=3x2",
  '-frames:v', '1', '-update', '1', '-an', sheet);
console.log('[sheet]', sheet, seconds);
