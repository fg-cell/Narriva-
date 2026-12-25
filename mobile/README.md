# Narriva

An invisible AI narrator for books. You open a story and the narrator waits quietly until you tap **Listen** — no player, no timeline. The page is a real, paginated page: paper, ink, running header, folio, justified paragraphs and a soft highlight on the word being spoken. The room around the book shifts with the story's mood.

## Run it on your phone (Expo Go)

1. Install **Expo Go** from the Play Store / App Store on your phone, and make sure the phone is on the **same Wi-Fi** as this computer.
2. In this folder, double-click **`narriva.cmd`** in the project root (the folder above `mobile`), or run:

   ```bat
   cd mobile
   npm install          :: first time only
   npx expo start
   ```

3. A QR code appears in the terminal. Scan it with Expo Go (Android: the Scan QR button inside Expo Go; iPhone: the Camera app).
4. If the phone cannot reach the computer, run `npx expo start --tunnel` instead.

From the Expo terminal you can also press `w` to open the same app in a desktop browser.

Other scripts:

```bash
npm run typecheck    # TypeScript, no emit
npx expo export --platform web   # static web build into dist/
```

## What's inside

| Path | What it does |
| --- | --- |
| `App.tsx` | Font loading, splash, four-tab shell, reader overlay, overlay screens (online library, profile, Plus), account-wide hamburger drawer |
| `src/components/TabBar.tsx` | Floating frosted-glass tab bar with an animated liquid-glass lens that slides and stretches under the active tab |
| `src/screens/ReaderScreen.tsx` | The living book: true page pagination, Listen-first narration with Auto/Manual mode and voice picker, word highlight, atmosphere crossfade, gesture page turns, dock panels (swipe down to dismiss, they stay open otherwise), StoryFlow notes, companion, persistent menu button |
| `src/utils/voice.ts` | Ranks the device's installed English voices (prefers natural/enhanced/premium voices), picks one per narrator style, and gives each style its pitch/pace cues |
| `src/utils/paystack.ts` | Paystack checkout bridge used by the Plus screen: start checkout via the payment worker, verify the payment, remember a pending reference (falls back to demo mode when no worker URL is configured) |
| `../worker/paystack-worker.mjs` | Cloudflare Worker that keeps the Paystack secret key off the phone (`POST /initialize`, `GET /verify`); deploy config in `../wrangler.paystack.jsonc` |
| `src/screens/DiscoverScreen.tsx` | Home: menu + avatar header, hero, continue card, online-library banner, spotlight, shelves |
| `src/screens/LibraryScreen.tsx` | Local books and your online shelf, progress, finished books |
| `src/screens/UniverseScreen.tsx` | Characters, places, relationship map, wallpapers in three styles — Atmosphere, Ebook poster, Characters — with full-screen previews and Pinterest search links (free plan: 2 previews per style) |
| `src/screens/InsightsScreen.tsx` | Daily goal, weekly chart, stats, moods, badges |
| `src/screens/SideMenu.tsx` | Hamburger drawer, `MenuButton`, `AvatarButton` |
| `src/screens/OnlineScreen.tsx` | Search Project Gutenberg, book details, download into the reader |
| `src/screens/ProfileScreen.tsx` | Create / edit your reading profile (name, avatar, favourite genre) |
| `src/screens/PlusScreen.tsx` | Narriva Plus plan screen — Paystack hosted checkout when a payment worker is configured, clearly-labelled local demo mode otherwise; trial can be ended before it finishes |
| `src/components/AuroraBackground.tsx` | Animated aurora glows, dust motes, starfield |
| `src/components/BookCover.tsx` | Procedural SVG covers for local books; real cover art for online classics |
| `src/state/AppState.tsx` | AsyncStorage persistence: settings, progress, daily stats, profile, plan, online shelf |
| `src/data/stories.ts` | Four hand-written stories, six moods, characters, places |
| `src/data/online.ts` | Project Gutenberg search, detail, plain-text download and parsing |
| `src/utils/paginate.ts` | Flow pagination: words → pages for the current text size and page size |

## How the online library works

- Search and book details come from **Project Gutenberg's public OPDS catalogue** (`gutenberg.org`). Nothing is hosted by Narriva.
- The full text is downloaded when you open a book. On web, browsers block reading Gutenberg's text file directly across origins, so the app relays it through a public CORS relay (`proxy.corsfix.com`, falling back to `r.jina.ai`). On the phone (Expo Go) the text is fetched directly from gutenberg.org.
- Only book **metadata** is remembered on the device (so the book stays on your shelf); the text is downloaded again each session and cached in memory while the app is open.
- Online classics have **no invented ratings, listener counts, characters or places**. StoryFlow's character notes for them are guessed from names in the text and say so.

## Narration: Auto vs Manual, and voices

- Opening or switching a book **never** starts the narrator. A short note reminds you to tap **▶ Listen** when you want it. Opening a different book also stops whatever was being read.
- **Auto** (default): tap Listen once and the narrator keeps going — page after page. Swiping to another page while it is reading continues narration there.
- **Manual**: the narrator reads only the page you asked for. Turning the page or reaching the end stops it and waits for Listen again. Good for reading without distraction.
- Change the mode, narrator style (Storyteller / Dramatic / Calm), voice and pace in the **Narrator** panel from the reader dock.
- The voice list is ranked from the voices actually installed on your device (natural/enhanced voices first). For richer voices, add them in your phone settings — iPhone: Settings › Accessibility › Spoken Content › Voices; Android: Settings › Text-to-speech.
- StoryFlow explanations and companion answers stay on screen until you swipe down on the panel's top bar or tap ✕.

## Paystack checkout (Narriva Plus)

The app never holds the Paystack secret key. A tiny Cloudflare Worker starts and verifies transactions; the shopper pays on Paystack's hosted checkout page in their browser. This works in Expo Go with no native module.

1. In your Paystack dashboard, copy your **secret key** (`sk_test_…` for testing, `sk_live_…` for real payments).
2. From the **project root** (the folder above `mobile`):

   ```bat
   npx wrangler deploy --config wrangler.paystack.jsonc
   npx wrangler secret put PAYSTACK_SECRET_KEY --config wrangler.paystack.jsonc
   ```

   Optional: `npx wrangler secret put ALLOWED_ORIGIN --config wrangler.paystack.jsonc` to lock the worker to your web origin, and edit `vars` in `wrangler.paystack.jsonc` for currency/prices.
3. Copy `mobile/.env.example` to `mobile/.env` and set `EXPO_PUBLIC_PAYSTACK_FUNCTIONS_URL` to the deployed `https://narriva-paystack.<your-subdomain>.workers.dev` URL.
4. Restart the Expo dev server (env values are baked in at start) and rebuild the web export.

Without step 3 the Plus screen stays in **demo mode** and says so: plans and the trial only switch on locally and nothing is charged. With Paystack on, there is no trial button; you pick a plan, enter an email for the receipt, finish on Paystack, then tap **Verify payment** (on web, returning with `?reference=…` verifies automatically). Cancelling switches the device back to Free straight away — this build takes one payment per period and does not set up automatic renewal, and the screen states that.

## Wallpapers & Pinterest

- Three styles per book, all drawn live on the device from the book's own data: **Atmosphere** (scene mood posters), **Ebook poster** (Classic edition, Opening line, Midnight monogram) and **Characters** (portrait cards from the story's cast).
- Free plan: 2 previews in each style; the rest are Plus-locked. Online Gutenberg classics have no hand-built cast, so their Characters tab shows an honest note instead of invented cards.
- **Pinterest**: there is no open Pinterest API without approved developer credentials, so Narriva does not connect to a Pinterest account. Instead, every preview and style has an "Explore on Pinterest" / "Explore ebook & character pins" button that opens a Pinterest search (`pinterest.com/search/pins/?q=…`) in the Pinterest app or browser.

## Build & release (Google Play)

Everything needed for an Android release build is configured:

- `app.json` — package `com.narriva.app`, version `1.0.0` / versionCode `1`, adaptive icon (foreground, background, monochrome), splash via the `expo-splash-screen` plugin, `expo-system-ui` for dark system bars, iOS build number and encryption flag.
- `assets/` — Narriva icon set: `icon.png` (1024), `android-icon-background.png`, `android-icon-foreground.png`, `android-icon-monochrome.png`, `splash-icon.png`, `favicon.png`.
- `eas.json` — EAS Build/Submit profiles: `development`, `preview` (internal APK), `production` (Play app bundle, auto-incrementing version code) and a submit profile that targets the Play **internal** track.
- `store/` — ready-to-upload Play assets and copy:
  - `listing.md` — title, short/full description, release notes, console form hints
  - `PRIVACY.md` — privacy policy draft (replace `[YOUR SUPPORT EMAIL]`, host at a public HTTPS URL)
  - `play-icon-512.png` and `play-feature-graphic-1024x500.png`
  - `screenshots/01-discover.png` … `06-story-universe.png` (1080×1920)

### Steps

Run these from `mobile/` in a normal terminal (they ask you to log in interactively — never paste secrets into chat):

```bat
npx eas-cli@latest login
npx eas-cli@latest init
npx eas-cli@latest build -p android --profile preview
npx eas-cli@latest build -p android --profile production
npx eas-cli@latest submit -p android
```

- On a machine without Git installed (like this one), set `EAS_NO_VCS=1` first so EAS uploads the project as an archive. `.easignore` controls what is left out.
- `login` signs in to your Expo account; `init` is first-time only and links the project (writes `projectId`).
- `preview` builds an installable APK for testing on a phone; `production` builds the `.aab` for Google Play with an auto-incremented version code.
- `submit` uploads the production build to the Play internal track.

`eas submit` needs a Google Play Console service-account key JSON. You also need a Play Console developer account, the app created in Console, the listing copy from `store/listing.md`, the hosted privacy policy URL, and completed Content rating / Data safety forms.

### Play Billing note

Google Play requires **Google Play Billing** for digital subscriptions sold inside an app distributed by Play. The optional Paystack checkout in this project (Plus screen + `../worker/paystack-worker.mjs`) is for Expo Go and the web build, not for a Play build that charges for Plus. To launch on Play either:

1. ship the Play build with Plus in its clearly-labelled local demo mode and do not describe it as a paid subscription, or
2. integrate Google Play Billing before enabling real Plus purchases in the Play build.

### Generated native code

`android/` and `ios/` are not committed. They are generated from `app.json` (Continuous Native Generation) during `eas build`, or locally with `npx expo prebuild --no-install --platform android` (delete the generated `android/` afterwards). A prebuild check confirmed the adaptive icon, monochrome icon, splash and `expo-system-ui` settings resolve correctly.

### Checks

```bash
npm run typecheck
npx expo-doctor                   # 19/20 locally: the .expo git-ignore check is a false positive on this machine (no git installed; .expo/ is in .gitignore)
npx expo export --platform web
```

## Honest notes

- Narration timing is scheduled per word and runs in parallel with `expo-speech` when "Speak aloud" is on. With the voice off, highlighting still runs silently at reading pace.
- On web, `expo-speech` uses the browser voice; the silent highlight track is identical.
- The liquid-glass tab lens uses blur where the platform supports it (iOS natively; Android via `dimezisBlurView`) with a dark tint fallback, and the animation runs on the native driver. Check it on your own phone — Expo Go on web shows the tint and sheen, not true blur.
- Page text starts at **15px ("Small")** so each written-for-Narriva chapter (4–6 paragraphs) lands on one page. Larger sizes reflow and may carry a chapter onto a second page, exactly like a printed book. Text is never in a scrolling box; every chapter opens on a fresh page.
- **Narriva Plus is a demo unless Paystack is configured.** With `EXPO_PUBLIC_PAYSTACK_FUNCTIONS_URL` set (see above), Subscribe uses real Paystack hosted checkout. Without it, the trial and plans only switch a flag on this device; no card is collected and nothing is charged, and the screen says so prominently.
- **The profile is local.** It is stored on this device only, with no account or sync. Paid plans are also remembered per device, not by account; the Paystack reference is kept as a simple receipt.
- Free plan: the 4 written-for-Narriva books, 3 online classics opened in total, and 2 wallpaper previews in each style. Plus lifts the online and wallpaper limits.
- Saving wallpapers to the phone gallery is not implemented yet — the preview screen says so.
- The trial (demo mode only) lasts 7 days, needs no card, and can be ended early from the Plus screen — nothing is charged before or after.
- Progress, stats, profile, plan and online-shelf metadata are stored on the device with AsyncStorage (key `narriva.state.v1`).
