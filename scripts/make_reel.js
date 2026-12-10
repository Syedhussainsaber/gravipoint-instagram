// Builds a ~15s 1080x1920 Reel: hook card -> infographic (slow push-in) under a hook header -> follow card.
// Usage: node scripts/make_reel.js <hook.png> <frame.png> <infographic.png> <end.png> <out.mp4>
const { execFileSync } = require('child_process');
const [hook, frame, info, end, out] = process.argv.slice(2);
const FPS = 30, H = 2.5, M = 10, E = 3, X = 0.5;           // seconds: hook, middle, end, crossfade
const MF = Math.round((M + X * 2) * FPS);
const f = [
  `[0:v]scale=1080:1920,zoompan=z='1+0.0004*on':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=${Math.round((H + X) * FPS)}:s=1080x1920:fps=${FPS},setsar=1[h]`,
  `[2:v]scale=1920:2400,zoompan=z='1+0.06*on/${MF}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=${MF}:s=960x1200:fps=${FPS}[ig]`,
  `[1:v]scale=1080:1920,loop=loop=-1:size=1,fps=${FPS},trim=duration=${M + X * 2},setpts=PTS-STARTPTS[fr]`,
  `[fr][ig]overlay=60:300:shortest=1,setsar=1[m]`,
  `[3:v]scale=1080:1920,loop=loop=-1:size=1,fps=${FPS},trim=duration=${E},setpts=PTS-STARTPTS,setsar=1[e]`,
  `[h][m]xfade=transition=fade:duration=${X}:offset=${H}[hm]`,
  `[hm][e]xfade=transition=fade:duration=${X}:offset=${H + M + X}[v0]`,
  `[v0]format=yuv420p[v]`,
].join(';');
const total = H + M + E + X;
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', hook, '-i', frame, '-i', info, '-i', end,
  '-f', 'lavfi', '-t', String(total), '-i', 'anullsrc=r=44100:cl=stereo',
  '-filter_complex', f, '-map', '[v]', '-map', '4:a', '-t', String(total),
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-profile:v', 'high', '-r', String(FPS),
  '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', out], { stdio: 'inherit' });
console.log('reel ->', out);
