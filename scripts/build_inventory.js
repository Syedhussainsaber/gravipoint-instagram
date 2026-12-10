// Builds plan/inventory.csv: one row per infographic with a content pillar and status.
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'assets', 'infographics');
const rules = [
  ['AI & Digital', /(^|_)ai(_|$)|prompt|online_safety|phishing|password/],
  ['Money', /money|budget|50_30_20|invoice|buy_it|tax|insurance|grocery|revenue|borrowing|emergency_fund|rent_or_buy|travel_budget|kids_money|month_end|terms_simple/],
  ['Freelance & Business', /freelance|business|startup|side_hustle|customer|sales|store|shop|product|prices|hire_or_outsource|marketing|social|website|hiring|metrics|brief/],
  ['Career', /resume|interview|job|career|onboarding|one_on_one|feedback|negotiation|profile|performance|public_speaking|communicate|email|work_you_love|say_yes/],
  ['Productivity', /procrastinat|calendar|meeting|project|productiv|goal|eisenhower|effort|weekly_review|note|spreadsheet|24_hours|study|exam|learn|first|mindset|work_from_home/],
  ['Life & Wellbeing', /./],
];
const rows = fs.readdirSync(dir).filter(f => f.endsWith('.png')).map(f => {
  const m = f.match(/gravipoint_new_(\d+)_(.+)\.png/); const slug = m[2];
  const pillar = rules.find(([, re]) => re.test(slug))[0];
  return { id: +m[1], file: 'assets/infographics/' + f, topic: slug.replace(/_/g, ' '), pillar };
}).sort((a, b) => a.id - b.id);
const out = ['id,topic,pillar,file,used_as_post,used_as_reel']
  .concat(rows.map(r => [r.id, `"${r.topic}"`, `"${r.pillar}"`, r.file, '', ''].join(',')));
fs.writeFileSync(path.join(__dirname, '..', 'plan', 'inventory.csv'), out.join('\n') + '\n');
const c = {}; rows.forEach(r => c[r.pillar] = (c[r.pillar] || 0) + 1); console.log(rows.length, c);
