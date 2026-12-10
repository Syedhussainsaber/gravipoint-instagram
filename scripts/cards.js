// Renders GraviPoint-branded cards (carousel cover/CTA, reel hook/end cards, story frames) to PNG
// with headless Chrome. Usage: node scripts/cards.js <spec.json>
// spec: [{ "type": "cover|cta|reelhook|reelend|story", "out": "path.png", ...fields }]
const fs = require('fs'), path = require('path'), os = require('os');
const { execFileSync } = require('child_process');

const CHROME = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(p => fs.existsSync(p));
const ROOT = path.join(__dirname, '..');
const LOGO = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'assets/brand/logo.png')).toString('base64');
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// **word** in a headline turns green
const hl = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<span class="g">$1</span>').replace(/\n/g, '<br>');

const CSS = `
*{box-sizing:border-box;margin:0;padding:0}
:root{--bg:#F3FAF5;--ink:#0A1F15;--ink2:#1D4A35;--muted:#3E5B4C;--green:#12803F;--greend:#0B5D3B;--orange:#F2A62B;--mint:#DDF0E4}
body{width:var(--w);height:var(--h);overflow:hidden;font-family:'Nunito Sans',sans-serif;color:var(--ink);
 background:radial-gradient(1100px 600px at 90% -5%,#DDF2E5 0%,rgba(243,250,245,0) 70%),radial-gradient(900px 500px at -10% 105%,#E0F3E8 0%,rgba(243,250,245,0) 70%),var(--bg)}
.wrap{position:absolute;inset:0;padding:var(--pad);display:flex;flex-direction:column}
.brand{display:flex;align-items:center;gap:18px}
.brand img{width:78px;height:78px;border-radius:18px}
.brand b{font-family:Poppins;font-weight:800;font-size:46px;letter-spacing:-.5px;line-height:1}
.brand small{display:block;font-size:22px;color:var(--muted);font-weight:600;margin-top:4px}
.pill{display:inline-block;background:var(--mint);color:var(--greend);font-weight:800;font-size:28px;padding:12px 26px;border-radius:999px;letter-spacing:.5px;text-transform:uppercase}
h1{font-family:Poppins;font-weight:900;letter-spacing:-2px;line-height:1.02;color:var(--ink)}
.g{color:var(--green)}
.sub{font-size:40px;line-height:1.3;color:var(--ink2);font-weight:600}
.dark{background:var(--greend);color:#fff}
.dark h1,.dark .sub{color:#fff}.dark .g{color:var(--orange)}
.swipe{display:flex;align-items:center;gap:16px;font-family:Poppins;font-weight:700;font-size:34px;color:var(--greend)}
.swipe i{display:inline-block;width:70px;height:70px;border-radius:50%;background:var(--green);color:#fff;font-style:normal;display:flex;align-items:center;justify-content:center;font-size:40px}
.row{display:flex;gap:22px;align-items:center}
.ico{width:92px;height:92px;border-radius:24px;background:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 20px rgba(11,93,59,.12)}
.ico svg{width:52px;height:52px;stroke:var(--green);fill:none;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
.card{background:#fff;border-radius:36px;padding:44px;box-shadow:0 10px 40px rgba(11,93,59,.10)}
.handle{font-family:Poppins;font-weight:800;color:var(--green)}
.opts{display:flex;flex-direction:column;gap:22px;margin-top:40px}
.opt{background:#fff;border:3px solid var(--mint);border-radius:28px;padding:30px 40px;font-family:Poppins;font-weight:700;font-size:52px}
.sticker{border:4px dashed #9CCBB0;border-radius:36px;height:360px;display:flex;align-items:center;justify-content:center;color:#7BAE92;font-size:30px;font-weight:700}
`;
const ICON = {
  save: '<svg viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4-6 4z"/></svg>',
  share: '<svg viewBox="0 0 24 24"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/></svg>',
  follow: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-7 7-7s7 3 7 7"/><path d="M19 8v6M16 11h6"/></svg>',
};
const brand = `<div class="brand"><img src="${LOGO}"><div><b>GraviPoint</b><small>The Centre of Productivity</small></div></div>`;

const T = {
  // Carousel slide 1, 1080x1350
  cover: s => ({ w: 1080, h: 1350, pad: '80px', html: `${brand}
    <div style="margin-top:auto"><span class="pill">${esc(s.tag)}</span>
    <h1 style="font-size:${s.size || 112}px;margin-top:36px">${hl(s.title)}</h1>
    <p class="sub" style="margin-top:34px">${esc(s.sub)}</p></div>
    <div style="margin-top:auto;display:flex;justify-content:space-between;align-items:center">
    <span class="handle" style="font-size:32px">@gravipoint</span><span class="swipe">Swipe <i>&rarr;</i></span></div>` }),
  // Carousel last slide, 1080x1350
  cta: s => ({ w: 1080, h: 1350, pad: '80px', dark: true, html: `${brand.replace('<b>', '<b style="color:#fff">').replace('<small>', '<small style="color:#CFE8DA">')}
    <h1 style="font-size:96px;margin-top:auto">${hl(s.title || 'Found this **useful?**')}</h1>
    <div style="display:flex;flex-direction:column;gap:30px;margin-top:60px">
      <div class="row"><div class="ico">${ICON.save}</div><p class="sub">Save it for later</p></div>
      <div class="row"><div class="ico">${ICON.share}</div><p class="sub">${esc(s.share || 'Send it to a friend who needs it')}</p></div>
      <div class="row"><div class="ico">${ICON.follow}</div><p class="sub">Follow <b style="color:var(--orange)">@gravipoint</b> for daily cheat sheets</p></div>
    </div><div style="margin-top:auto"></div>` }),
  // Reel first frame / cover, 1080x1920. Keep text inside the 1080x1350 centre safe area.
  reelhook: s => ({ w: 1080, h: 1920, pad: '300px 80px 380px', html: `${brand}
    <div style="margin:auto 0"><span class="pill">${esc(s.tag)}</span>
    <h1 style="font-size:${s.size || 118}px;margin-top:40px">${hl(s.title)}</h1>
    ${s.sub ? `<p class="sub" style="margin-top:40px">${esc(s.sub)}</p>` : ''}</div>` }),
  reelend: s => ({ w: 1080, h: 1920, pad: '300px 80px 380px', dark: true, html: `
    <div style="margin:auto 0;text-align:center"><img src="${LOGO}" style="width:150px;height:150px;border-radius:34px">
    <h1 style="font-size:96px;margin-top:50px">${hl(s.title || 'Save this.\n**Follow** for more.')}</h1>
    <p class="sub" style="margin-top:40px">Daily money, career and productivity cheat sheets</p>
    <p class="handle" style="font-size:52px;margin-top:40px;color:var(--orange)">@gravipoint</p></div>` }),
  // Reel middle frame, 1080x1920: hook line on top, empty 960x1200 box at y=300 for the infographic
  reelframe: s => ({ w: 1080, h: 1920, pad: '70px 60px', html: `<div style="height:220px;display:flex;align-items:center;gap:26px">
    <img src="${LOGO}" style="width:96px;height:96px;border-radius:22px;flex:none">
    <h1 style="font-size:${s.size || 58}px;letter-spacing:-1px;line-height:1.08">${hl(s.title)}</h1></div>
    <div style="position:absolute;left:52px;top:292px;width:976px;height:1216px;border-radius:28px;background:#fff;box-shadow:0 12px 40px rgba(11,93,59,.16)"></div>` }),
  // Story frame, 1080x1920, with an empty slot where the poll/quiz/question sticker goes
  story: s => ({ w: 1080, h: 1920, pad: '200px 80px 260px', html: `${brand}
    <span class="pill" style="margin-top:110px;align-self:flex-start">${esc(s.tag)}</span>
    <h1 style="font-size:${s.size || 92}px;margin-top:36px">${hl(s.title)}</h1>
    ${s.img ? `<img src="file:///${require('path').resolve(ROOT, s.img).replace(/\\/g,'/')}" style="margin-top:50px;width:100%;border-radius:28px;box-shadow:0 12px 40px rgba(11,93,59,.18)">` : s.options ? `<div class="opts">${s.options.map(o => `<div class="opt">${esc(o)}</div>`).join('')}</div>`
      : `<div class="sticker" style="margin-top:60px">${esc(s.slot || 'Sticker goes here')}</div>`}
    ${s.sub ? `<p class="sub" style="margin-top:auto">${esc(s.sub)}</p>` : ''}` }),
};

function render(spec) {
  const t = T[spec.type](spec);
  const html = `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Nunito+Sans:wght@400;600;700;800&family=Poppins:wght@600;700;800;900&display=block" rel="stylesheet">
<style>${CSS} body{--w:${t.w}px;--h:${t.h}px;--pad:${t.pad}}</style></head>
<body class="${t.dark ? 'dark' : ''}"><div class="wrap">${t.html}</div></body></html>`;
  const tmp = path.join(os.tmpdir(), `gp_card_${process.pid}_${Math.random().toString(36).slice(2)}.html`);
  fs.writeFileSync(tmp, html);
  const out = path.resolve(ROOT, spec.out);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
    `--window-size=${t.w},${t.h}`, '--virtual-time-budget=8000', `--screenshot=${out}`, 'file:///' + tmp.replace(/\\/g, '/')],
    { stdio: 'ignore' });
  fs.unlinkSync(tmp);
  console.log('card', spec.type, '->', spec.out);
}

const specs = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
for (const s of specs) render(s);
