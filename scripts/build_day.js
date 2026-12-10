// Builds every asset for the days in a week file and adds them to content/schedule.json (approved: false).
// Usage: node scripts/build_day.js content/week1.json [dayNumber]
const fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const week = JSON.parse(fs.readFileSync(path.resolve(process.argv[2]), 'utf8'));
const only = process.argv[3] ? +process.argv[3] : null;
const info = n => {
  const f = fs.readdirSync(path.join(ROOT, 'assets/infographics')).find(x => x.startsWith(`gravipoint_new_${String(n).padStart(2, '0')}_`));
  if (!f) throw new Error('no infographic ' + n); return path.join(ROOT, 'assets/infographics', f);
};
const ff = (...a) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...a]);
const jpg = (src, out, size) => ff('-i', src, '-vf', `scale=${size}:flags=lanczos`, '-q:v', '2', out);
const REEL_TIMES = ['09:00', '15:00', '20:30'], POST_TIMES = ['12:30', '18:00'];
const sched = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/schedule.json'), 'utf8'));

for (const d of week.days) {
  if (only && d.day !== only) continue;
  const dir = `content/day${d.day}`, b = `${dir}/build`;
  fs.mkdirSync(path.join(ROOT, b), { recursive: true });
  for (const s of ['stories', 'post1', 'post2']) fs.mkdirSync(path.join(ROOT, dir, s), { recursive: true });
  const cards = [{ type: 'reelend', out: `${b}/reel_end.png` }];
  d.reels.forEach((r, i) => cards.push(
    { type: 'reelhook', out: `${b}/r${i + 1}_hook.png`, tag: r.tag, title: r.hook, size: r.size },
    { type: 'reelframe', out: `${b}/r${i + 1}_frame.png`, title: r.frame }));
  d.posts.forEach((p, i) => cards.push(
    { type: 'cover', out: `${b}/p${i + 1}_1.png`, tag: p.tag, title: p.title, sub: p.sub, size: p.size },
    { type: 'cta', out: `${b}/p${i + 1}_3.png`, share: p.share }));
  cards.push({ type: 'story', out: `${b}/s1.png`, tag: 'Quick quiz', ...d.stories.quiz },
             { type: 'story', out: `${b}/s3.png`, tag: 'Ask me', options: ['Reply to this story and tell me'], ...d.stories.question });
  fs.writeFileSync(path.join(ROOT, dir, 'cards.json'), JSON.stringify(cards, null, 1));
  execFileSync('node', [path.join(__dirname, 'cards.js'), path.join(ROOT, dir, 'cards.json')], { stdio: 'ignore' });

  d.posts.forEach((p, i) => {
    jpg(path.join(ROOT, `${b}/p${i + 1}_1.png`), path.join(ROOT, dir, `post${i + 1}/1.jpg`), '1080:1350');
    jpg(info(p.info), path.join(ROOT, dir, `post${i + 1}/2.jpg`), '1080:1350');
    jpg(path.join(ROOT, `${b}/p${i + 1}_3.png`), path.join(ROOT, dir, `post${i + 1}/3.jpg`), '1080:1350');
  });
  // 13:00 story: "new post" card showing post 1's infographic
  const reshare = [{ type: 'story', out: `${b}/s2.png`, tag: 'New post', title: d.posts[0].title, img: `${dir}/post1/2.jpg`, size: 80 }];
  fs.writeFileSync(path.join(ROOT, b, 's2.json'), JSON.stringify(reshare));
  execFileSync('node', [path.join(__dirname, 'cards.js'), path.join(ROOT, b, 's2.json')], { stdio: 'ignore' });
  jpg(path.join(ROOT, `${b}/s1.png`), path.join(ROOT, dir, 'stories/0830_quiz.jpg'), '1080:1920');
  jpg(path.join(ROOT, `${b}/s2.png`), path.join(ROOT, dir, 'stories/1300_reshare.jpg'), '1080:1920');
  jpg(path.join(ROOT, `${b}/s3.png`), path.join(ROOT, dir, 'stories/2130_question.jpg'), '1080:1920');

  const reelFiles = d.reels.map((r, i) => {
    const out = `${dir}/reel${i + 1}.mp4`;
    execFileSync('node', [path.join(__dirname, 'make_reel.js'), `${b}/r${i + 1}_hook.png`, `${b}/r${i + 1}_frame.png`, info(r.info), `${b}/reel_end.png`, out], { cwd: ROOT, stdio: 'ignore' });
    return out;
  });
  let md = `# Day ${d.day} captions (${d.date})\n`;
  d.reels.forEach((r, i) => { fs.writeFileSync(path.join(ROOT, dir, `r${i + 1}.txt`), r.caption + '\n'); md += `\n## Reel ${i + 1}, ${REEL_TIMES[i]} IST\n\n${r.caption}\n`; });
  d.posts.forEach((p, i) => { fs.writeFileSync(path.join(ROOT, dir, `p${i + 1}.txt`), p.caption + '\n'); md += `\n## Post ${i + 1}, ${POST_TIMES[i]} IST\n\n${p.caption}\n`; });
  fs.writeFileSync(path.join(ROOT, dir, 'captions.md'), md);

  const p = `d${d.day}`, items = [
    { id: `${p}-story-0830`, time: '08:30', type: 'STORY', media: [`${dir}/stories/0830_quiz.jpg`] },
    { id: `${p}-reel-0900`, time: '09:00', type: 'REELS', media: [reelFiles[0]], caption: d.reels[0].caption },
    { id: `${p}-post-1230`, time: '12:30', type: 'CAROUSEL', media: [1, 2, 3].map(n => `${dir}/post1/${n}.jpg`), caption: d.posts[0].caption },
    { id: `${p}-story-1300`, time: '13:00', type: 'STORY', media: [`${dir}/stories/1300_reshare.jpg`] },
    { id: `${p}-reel-1500`, time: '15:00', type: 'REELS', media: [reelFiles[1]], caption: d.reels[1].caption },
    { id: `${p}-post-1800`, time: '18:00', type: 'CAROUSEL', media: [1, 2, 3].map(n => `${dir}/post2/${n}.jpg`), caption: d.posts[1].caption },
    { id: `${p}-reel-2030`, time: '20:30', type: 'REELS', media: [reelFiles[2]], caption: d.reels[2].caption },
    { id: `${p}-story-2130`, time: '21:30', type: 'STORY', media: [`${dir}/stories/2130_question.jpg`] },
  ].map(i => ({ ...i, date: d.date, approved: false }));
  sched.items = sched.items.filter(i => !i.id.startsWith(p + '-')).concat(items);
  fs.writeFileSync(path.join(ROOT, 'content/schedule.json'), JSON.stringify(sched, null, 2));
  console.log(`day ${d.day} built`);
}
