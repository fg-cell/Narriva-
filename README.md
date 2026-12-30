# Narriva

**Beyond reading. Into the story.**

Narriva is a calm, paginated reading app built with Expo, React Native, and TypeScript. Open a story, tap **Listen**, and the narrator reads aloud while a gentle highlight follows each word and the room around the page shifts with the scene's mood.

<p align="center">
  <img src="artifacts/screens/01-discover.png" width="31%" alt="Narriva Discover screen with the daily goal, Continue listening card, and Project Gutenberg banner">
  <img src="artifacts/screens/04-reader-page-1.png" width="31%" alt="Narriva Reader screen showing a paginated story page with the spoken word highlighted">
  <img src="artifacts/screens/12-universe.png" width="31%" alt="Narriva Story Universe screen with the book's characters and places">
</p>

> **Project status:** in development, with no public release linked from this repository yet. The current mobile app lives in [`mobile/`](mobile/). The earlier browser-only prototype under [`public/`](public/) is not the mobile app described here.

## What Narriva does

- **Real pages, not a scrolling box.** Text is paginated for the current text size and screen, with paper, ink, a running header, and a folio. Every chapter opens on a fresh page.
- **A narrator that waits for you.** Opening or switching a book never starts playback. Tap **Listen** to begin. In *Auto* mode narration continues page after page; in *Manual* mode it reads only the page you asked for. Narrator style, voice, and pace can be changed from the Narrator panel.
- **A room that changes with the story.** Six moods shift the atmosphere around the pages, from golden-hour warmth to midnight hush.
- **A Story Universe.** For the four original stories written for Narriva, explore characters, places, moods, and a relationship map alongside the book. For online classics, StoryFlow's character notes are only guesses derived from names in the text, and they are labelled that way.
- **A library beyond the app.** Search Project Gutenberg's public OPDS catalogue, download public-domain classics from gutenberg.org, and read them inside the same paginated reader.
- **Reading that is remembered.** Set a daily listening goal and see a weekly chart and quiet stats stored on the device. Generated atmosphere posters, ebook posters, and character cards can be previewed as wallpapers.

## How narration works

Narriva reads aloud with your device's installed text-to-speech voices via `expo-speech`. It prioritises natural, enhanced, and premium voices when available and adjusts pitch and pace for each narrator style. There is no cloud narrator and no voice cloning. Audio quality depends on the voices installed on the device.

## Tech and layout

Built with **Expo SDK 58**, **React Native**, **React**, and **TypeScript**. State and reading progress are stored locally with AsyncStorage.

| Path | What lives there |
| --- | --- |
| [`mobile/`](mobile/) | The Expo / React Native app, its screens, state, native configuration, and store drafts |
| [`mobile/src/screens/ReaderScreen.tsx`](mobile/src/screens/ReaderScreen.tsx) | Paginated reader, narration modes, atmosphere, gestures, and reader panels |
| [`mobile/src/data/stories.ts`](mobile/src/data/stories.ts) | Four original stories and their moods, casts, and places |
| [`mobile/src/utils/paginate.ts`](mobile/src/utils/paginate.ts) | Flow pagination used by the reader |
| [`worker/paystack-worker.mjs`](worker/paystack-worker.mjs) | Optional Cloudflare Worker that keeps Paystack keys off the device |
| [`artifacts/screens/`](artifacts/screens/) | Captured screens from the current app |
| [`public/`](public/) | Earlier browser-only prototype, separate from the mobile app |

## Run it locally

From the repository root:

```bash
cd mobile
npm install
npx expo start
```

Scan the QR code with Expo Go on a phone on the same network, or press `w` for the web build. Type-check the app with:

```bash
npm run typecheck
```

Run the payment worker tests from the repository root (no keys or network needed — Paystack is mocked):

```bash
node --test worker/paystack-worker.test.mjs
```

GitHub Actions runs the worker tests, the app type-check, and the web export on every push to `main` and every pull request (see [`.github/workflows/ci.yml`](.github/workflows/ci.yml)).

The full setup, narration notes, wallpaper behaviour, and release checklist are in the [mobile README](mobile/README.md).

## Project status and known limits

Narriva is a work in progress. The following are the current boundaries, not hidden surprises:

- **Local-first.** The reading profile, progress, stats, plan, and online-shelf metadata are stored on this device. There is no account or cross-device sync yet.
- **Narriva Plus is a demo by default.** Without `EXPO_PUBLIC_PAYSTACK_FUNCTIONS_URL` configured, plans and the trial only change a local flag and no payment is taken. With the included Paystack worker deployed, Plus uses Paystack hosted checkout; it does not set up automatic renewal.
- **Android release builds need billing work before charging for Plus.** Expo/EAS build and submit profiles are configured for the Play internal track, but digital subscriptions distributed through Google Play require Google Play Billing. Without it, ship the Play build with Plus clearly in demo mode.
- **Saving wallpapers to the device gallery is not implemented.** Previews are generated on-device and clearly labelled.
- **Online classics are fetched live.** Search and covers come from Project Gutenberg; on web the text is relayed through a public CORS relay. Only metadata is persisted, so text is downloaded again when needed.

For the complete, feature-by-feature status notes, read [`mobile/README.md`](mobile/README.md).

## License

[MIT](LICENSE)
