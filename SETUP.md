# GraviPoint auto-poster: setup (all free)

How it works: `content/schedule.json` lists each post with its IST time and `approved: true/false`.
A free GitHub Actions job runs every 30 minutes, and `scripts/publish.js` publishes anything due
through Instagram's official API. GitHub Pages serves the images and videos, because the API
fetches media from a public link. Nothing unapproved is ever posted.

## 1. Meta app and token (Syed, about 10 minutes)
1. Open https://developers.facebook.com/apps and click **Create App**.
2. Use case **Other** > Next. App type **Business** > Next. Name it "GraviPoint Poster", add your email.
3. On the app dashboard find **Instagram** and click **Set up**.
4. Go to **Instagram > API setup with Instagram login**, and under **Generate access tokens** add @gravipoint
   (the account must be public) and log in to it when asked.
5. Click **Generate token** next to @gravipoint and copy it. It lasts 60 days; the weekly refresh job renews it.
6. Paste it into a new file `.env` in this folder (copy `.env.example`). Never paste it into chat.
7. Run `node scripts/publish.js --check`. It prints the account name and the user id to put in `IG_USER_ID`
   (or call `https://graph.instagram.com/v27.0/me?fields=user_id,username` with the token).

Own-account publishing works in development mode with Standard Access, no App Review.

## 2. GitHub (once)
- Public repo `gravipoint-instagram`, Pages on the `main` branch root.
- Repository secrets: `IG_USER_ID`, `IG_ACCESS_TOKEN`, and optionally `GH_PAT` for the token refresh job.
- Repository variable: `MEDIA_BASE_URL` = `https://syedhussainsaber.github.io/gravipoint-instagram/`.
- Note: the repo is public, so upcoming posts are visible there before they go live.

## 3. Daily production
- `node scripts/cards.js content/dayN/cards.json` renders hook, cover, CTA and story cards.
- `node scripts/make_reel.js hook.png frame.png infographic.png end.png out.mp4` builds a 15s reel.
- Captions are checked with the skill: `py -X utf8 .claude/skills/ig-caption/caption.py file.txt`,
  `.../ig-human/detect.py`, and hooks with `.../ig-reel/hookscore.py`.
