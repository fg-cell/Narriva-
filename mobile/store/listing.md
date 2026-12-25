# Google Play listing — Narriva

Everything below is copy you can paste into Play Console. Items in `[BRACKETS]` must be replaced by you before submitting.

## Store listing

| Field | Limit | Value |
| --- | --- | --- |
| App name | 30 chars | `Narriva: AI Story Narrator` (26) |
| Short description | 80 chars | `Read with an invisible narrator that follows the page and reads aloud.` (70) |
| Full description | 4000 chars | See below (~2,300) |
| Category | — | Books & Reference |
| Tags (suggested) | up to 5 | Books, Reading, Classics, Read aloud, Ebooks |
| Contact email | — | `[YOUR SUPPORT EMAIL]` |
| Privacy policy URL | — | `[PUBLIC HTTPS URL WHERE YOU HOST PRIVACY.md]` |
| Ads | — | No ads |
| In-app purchases | — | Only if Google Play Billing is added; otherwise leave as "No" and launch with Plus in demo mode |

### Full description

```text
Narriva is an ebook reader with an invisible narrator. Open a story, tap Listen, and the narrator reads while a soft highlight follows the word on a real, paginated page — no player, no timeline, no clutter.

BEYOND READING
• A real page, not a scrolling box — paper, ink, running header and folio.
• Tap Listen and the narrator begins. Nothing starts without you.
• Auto mode keeps reading page after page; Manual mode reads only the page you asked for.
• Choose a narrator style, voice and pace from the Narrator panel.

A ROOM THAT CHANGES WITH THE STORY
• Six moods — from golden hour warmth to midnight hush — wash the background as scenes shift.
• Four original short stories written for Narriva, each with chapters, characters and places.

A WHOLE WORLD OF CLASSICS
• Search Project Gutenberg's public-domain catalogue and read classics right inside the reader.
• The same narrator, pagination and mood lighting work with online books too.

INSIDE THE STORY
• Story Universe: meet the characters, places and relationship map for what you're reading.
• Story companion: ask for a recap, who is here, where you are, or an explanation of the page — it waits while the narrator reads and never interrupts.
• Wallpapers & ebook posters: Atmosphere, Ebook poster and Character card styles drawn live on the device, with search across your stories.

YOUR READING, REMEMBERED
• A daily listening goal, a gentle weekly chart and quiet stats — stored on your device.
• A local reading profile; no account or sign-in required.

START FREE
• Open 3 online classics, preview 2 wallpapers in each style, and read all four original stories.
• Narriva Plus (optional) unlocks unlimited online classics and every wallpaper style. Plans and availability are shown in the app.

A NOTE ABOUT NARRATION
Narriva reads aloud using your device's built-in text-to-speech voices. Voice quality and available languages depend on the voices installed on your phone; you can add richer voices in your device settings.

Narriva is made for readers who want to disappear into a story — and for anyone who has to look up from the page now and then.
```

### What's new (release notes, ≤500 chars)

```text
First release. Meet your invisible narrator: four original stories, Project Gutenberg classics, Auto and Manual narration, Story Universe, the story companion, and wallpaper styles you can search.
```

## Store assets (already generated)

| Asset | Requirement | File |
| --- | --- | --- |
| App icon | 512×512 PNG, 32-bit | `store/play-icon-512.png` |
| Feature graphic | 1024×500 PNG | `store/play-feature-graphic-1024x500.png` |
| Phone screenshots | 2–8 images, 1080×1920 PNG | `store/screenshots/01-discover.png` … `06-story-universe.png` |

Suggested screenshot order: Discover → Invisible narrator → Story companion → Online library → Wallpapers → Story universe.

## Console forms — answers and hints

### App access
- No login is required. All screens are reachable without credentials.
- If you ship with real payments enabled, provide test instructions; for a demo-mode build, note that Plus is a local demo and no payment occurs.

### Ads
- The app contains no ads. Answer **No**.

### Content rating questionnaire (IARC)
- Category: **Reference, News, or Educational** (or the closest Books/Reading option offered).
- No user-generated content, no social features, no gambling, no ads, no location sharing.
- Expect **Everyone / PEGI 3**. The app is a reader: original short stories are gentle fantasy/mystery with mild suspense, and the online library contains public-domain classics that may include mature themes. Answer the questionnaire truthfully and check the resulting certificate.

### Data safety (current build as configured in `mobile/`)
- **Data collected or shared by the developer: none.** No account, analytics SDK, crash-reporting SDK, ad SDK, location, contacts, camera or microphone access.
- **Data stored on the device only (not collected):** profile name, avatar, favourite genre, reading progress, listening stats and daily goal, saved online-book metadata, wallpaper and narration settings, plan/trial state and pending checkout reference.
- **Data in transit:** HTTPS requests to `gutenberg.org` (catalogue, covers, book text); the web build also relays book text through public CORS relays (`proxy.corsfix.com`, fallback `r.jina.ai`). Pinterest is only opened as an external link when the user taps a Pinterest button.
- **Payments:** the default build has no payment processing (Plus is a clearly-labelled local demo). If you enable the optional Paystack bridge + worker, an email address and plan choice are sent to your worker and Paystack, and you must update the Data safety form and privacy policy accordingly. If you sell digital subscriptions inside the Play-distributed app via Google Play Billing instead, payment data is handled by Google Play.
- **Data deletion:** there is no server-side account. Uninstalling the app or clearing its storage deletes all local data. If payments are enabled, add `[YOUR SUPPORT EMAIL]` for deletion questions and declare it in the form.
- **Security:** data in transit uses HTTPS; the app does not embed payment secret keys.

### Before you submit — replace / complete
1. `[YOUR SUPPORT EMAIL]` in this file and in `PRIVACY.md`.
2. Publish `PRIVACY.md` at a public HTTPS URL and paste it into Play Console.
3. Decide how Narriva Plus is handled in the Play build (see the README's Play Billing note).
4. Complete the Content rating and Data safety forms in Play Console.
5. If you later add analytics, crash reporting or Play Billing, update the Data safety form to match.
