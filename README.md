# Squish Sprint (app version)

The same game as the claude.ai version, as a website anyone can open. No Claude account needed.

**Play:** https://behroozkhorashadi.github.io/squish-sprint/
Players can add it to their home screen (phone) or install it (Chrome/Edge: the install icon in the address bar).

## Files
- `index.html`: the game (built from `../squish-sprint.html` by `perl build.pl`; don't edit it by hand)
- `net.js`: online play through Firebase
- `firebase-config.js`: your Firebase settings go here
- `database.rules.json`: who may write what (paste into Firebase)
- `manifest.webmanifest`, `sw.js`, `icon-*.png`: make it installable as an app

## 1. Firebase (free game server)
1. Go to https://console.firebase.google.com and click **Create a project** (Google Analytics: off).
2. **Build > Authentication > Get started > Sign-in method > Anonymous > Enable > Save.**
3. **Build > Realtime Database > Create database** (pick a location near you, start in **locked mode**).
4. In the database's **Rules** tab, replace everything with the contents of `database.rules.json`, then **Publish**.
5. **Project settings** (gear icon) > **Your apps** > the web icon `</>` > give it a name > **Register app**.
   Already done: `firebase-config.js` holds the settings for the "squish-sprint" project.

## 2. GitHub Pages (free website)
1. On github.com, click **New repository**, name it `squish-sprint`, make it **Public**, create it.
2. **Add file > Upload files**, drag in every file from this folder, **Commit changes**.
3. **Settings > Pages > Build and deployment: Deploy from a branch > main / (root) > Save.**
4. After a minute the game is at `https://behroozkhorashadi.github.io/squish-sprint/`.
5. In Firebase: **Authentication > Settings > Authorized domains > Add domain**: `behroozkhorashadi.github.io`.

## 3. Become the owner (once)
On your own computer, open `https://behroozkhorashadi.github.io/squish-sprint/#claim`.
The first browser to do this becomes the owner forever (Founder skin, Give Brother skin).
Do it before you share the link. The owner is tied to that browser, so don't clear its site data.

## Limits
- Free Firebase plan: 100 players online at once and about 10 GB of data a month (roughly 30+ hours of full 10-player games).
- Translation only works in the claude.ai version.
- Coins and clothes are saved per browser.
