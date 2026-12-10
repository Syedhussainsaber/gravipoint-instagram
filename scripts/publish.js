// Publishes due items from content/schedule.json to Instagram through the official
// Instagram API with Instagram Login (graph.instagram.com). No browser automation, no passwords.
//
//   node scripts/publish.js            dry run: shows what is due and the public URLs it would send
//   node scripts/publish.js --live     actually publishes due items
//   node scripts/publish.js --check    checks the token, account and publishing quota only
//
// Env (from .env locally, from repository secrets in GitHub Actions):
//   IG_USER_ID        the Instagram professional account id
//   IG_ACCESS_TOKEN   long-lived Instagram User access token (instagram_business_content_publish)
//   MEDIA_BASE_URL    public https base where this folder is served, e.g. https://<user>.github.io/<repo>/
//   GRAPH_VERSION     optional, e.g. v24.0
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const SCHEDULE = path.join(ROOT, 'content', 'schedule.json');
const LOG = path.join(ROOT, 'content', 'posted.json');

for (const f of ['.env']) {                       // tiny .env loader, no dependency
  const p = path.join(ROOT, f);
  if (fs.existsSync(p)) for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^"|"$/g, '');
  }
}
const { IG_USER_ID, IG_ACCESS_TOKEN, MEDIA_BASE_URL, GRAPH_VERSION } = process.env;
const LIVE = process.argv.includes('--live'), CHECK = process.argv.includes('--check');
const API = `https://graph.instagram.com/${GRAPH_VERSION ? GRAPH_VERSION + '/' : ''}`;
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function call(method, p, params = {}) {
  const url = new URL(API + p);
  const body = new URLSearchParams({ ...params, access_token: IG_ACCESS_TOKEN });
  const res = method === 'GET' ? await fetch(url + '?' + body) : await fetch(url, { method, body });
  const json = await res.json();
  if (!res.ok || json.error) throw new Error(`${method} ${p}: ${JSON.stringify(json.error || json)}`);
  return json;
}

// "2026-12-11" + "09:00" in IST -> Date
const istDate = (day, time) => new Date(`${day}T${time}:00+05:30`);
const url = rel => new URL(rel.replace(/\\/g, '/'), MEDIA_BASE_URL.endsWith('/') ? MEDIA_BASE_URL : MEDIA_BASE_URL + '/').href;
const isVideo = f => /\.(mp4|mov)$/i.test(f);

async function waitReady(id) {
  for (let i = 0; i < 60; i++) {                  // up to ~5 minutes for video processing
    const { status_code } = await call('GET', id, { fields: 'status_code' });
    if (status_code === 'FINISHED') return;
    if (status_code === 'ERROR' || status_code === 'EXPIRED') throw new Error(`container ${id} ${status_code}`);
    await sleep(5000);
  }
  throw new Error(`container ${id} not ready after 5 minutes`);
}

async function container(item) {
  const me = `${IG_USER_ID}/media`, m = item.media;
  if (item.type === 'REELS') return (await call('POST', me, { media_type: 'REELS', video_url: url(m[0]), caption: item.caption, share_to_feed: 'true' })).id;
  if (item.type === 'STORY') return (await call('POST', me, { media_type: 'STORIES', [isVideo(m[0]) ? 'video_url' : 'image_url']: url(m[0]) })).id;
  if (item.type === 'IMAGE') return (await call('POST', me, { image_url: url(m[0]), caption: item.caption })).id;
  if (item.type === 'CAROUSEL') {
    const kids = [];
    for (const f of m) {
      const id = (await call('POST', me, { is_carousel_item: 'true', [isVideo(f) ? 'video_url' : 'image_url']: url(f), ...(isVideo(f) ? { media_type: 'VIDEO' } : {}) })).id;
      await waitReady(id); kids.push(id);
    }
    return (await call('POST', me, { media_type: 'CAROUSEL', children: kids.join(','), caption: item.caption })).id;
  }
  throw new Error('unknown type ' + item.type);
}

async function main() {
  for (const k of ['IG_USER_ID', 'IG_ACCESS_TOKEN', 'MEDIA_BASE_URL']) if (!process.env[k]) {
    if (CHECK) throw new Error(`missing ${k} (put it in .env or the repository secrets)`);
    if (LIVE) { console.log(`not configured yet: ${k} is missing, so nothing was published`); return; }
  }
  if (CHECK || LIVE) {
    const me = await call('GET', 'me', { fields: 'user_id,username,account_type' });
    const q = await call('GET', `${IG_USER_ID}/content_publishing_limit`, { fields: 'quota_usage,config' });
    const used = q.data?.[0]?.quota_usage ?? '?', total = q.data?.[0]?.config?.quota_total ?? '?';
    console.log(`account @${me.username} (${me.account_type}), published in last 24h: ${used}/${total}`);
    if (CHECK) return;
    if (typeof used === 'number' && typeof total === 'number' && used >= total - 2) throw new Error('publishing quota nearly used, stopping');
  }
  const sched = JSON.parse(fs.readFileSync(SCHEDULE, 'utf8'));
  const log = fs.existsSync(LOG) ? JSON.parse(fs.readFileSync(LOG, 'utf8')) : {};
  const now = new Date();
  const due = sched.items.filter(i => i.approved && !log[i.id] && istDate(i.date, i.time) <= now
    && now - istDate(i.date, i.time) < 6 * 3600e3);   // skip anything more than 6h late rather than dumping a backlog
  if (!due.length) return console.log('nothing due');
  for (const item of due.slice(0, 3)) {           // at most 3 per run, so a missed day never floods the feed
    for (const f of item.media) if (!fs.existsSync(path.join(ROOT, f))) throw new Error(`${item.id}: missing file ${f}`);
    if (!LIVE) { console.log(`[dry run] ${item.id} ${item.type} ${item.date} ${item.time} IST`, item.media.map(f => MEDIA_BASE_URL ? url(f) : f)); continue; }
    try {
      const id = await container(item); await waitReady(id);
      const { id: mediaId } = await call('POST', `${IG_USER_ID}/media_publish`, { creation_id: id });
      log[item.id] = { media_id: mediaId, at: new Date().toISOString() };
      console.log(`published ${item.id} -> ${mediaId}`);
    } catch (e) {
      log[item.id + ':error'] = { error: String(e.message).slice(0, 500), at: new Date().toISOString() };
      console.error(`FAILED ${item.id}: ${e.message}`); process.exitCode = 1;
    }
    fs.writeFileSync(LOG, JSON.stringify(log, null, 2));
    await sleep(20000);
  }
}
main().catch(e => { console.error(e.message); process.exit(1); });
