# Narriva — Privacy Policy

**Last updated:** 25 December 2026  
**Contact:** [YOUR SUPPORT EMAIL]

Narriva ("the app", "we", "us") is an ebook reader with a read-aloud narrator. We designed it to work without an account, and we keep your reading life on your device.

## In short

- No account or sign-in is required.
- We do not run analytics, crash-reporting or advertising SDKs in the app, and we do not sell personal information.
- Your profile, reading progress, stats and settings are stored only on your device.
- The app contacts Project Gutenberg to load public-domain books, and opens Pinterest or a payment page only when you tap the relevant button.

## 1. Information stored on your device

The app saves the following locally using your device's app storage. It is not sent to us and is removed when you uninstall the app or clear its storage.

| What | Examples |
| --- | --- |
| Reading profile | Display name, chosen avatar, favourite genre |
| Reading and listening activity | Progress in books, pages turned, minutes listened, daily goal, moods and badges |
| Online shelf | Titles/authors/cover URLs of Project Gutenberg books you opened |
| Preferences | Narrator style, voice, pace, mode, text size, wallpaper selection |
| Plan status | Free/Plus state and trial status (demo builds store this locally only) |
| Pending checkout | A payment reference, plan and start time, kept briefly so the app can verify a payment |

## 2. Information shared when you use certain features

| Feature | What is sent | To whom | Why |
| --- | --- | --- | --- |
| Online library | Book searches, and the IDs of books you open; ordinary request data such as IP address | Project Gutenberg (`gutenberg.org`) | To fetch the catalogue, cover images and book texts |
| Web version only | The Gutenberg text URL being downloaded | Public CORS relays (`proxy.corsfix.com`, with `r.jina.ai` as fallback) | Browsers block direct cross-origin downloads; phone builds fetch directly from Gutenberg and do not use these relays |
| Explore on Pinterest | A search phrase you open through the Pinterest button | Pinterest (`pinterest.com`) | Opens Pinterest in your browser or app so you can browse public pins; Pinterest handles the request under its own privacy policy |
| Narriva Plus with Paystack enabled (non-Google Play builds) | The email address you type for the receipt and your chosen plan | Our payment bridge (Cloudflare Worker) and Paystack | To start and verify a one-off payment. Card details are entered only on Paystack's hosted checkout page and are never seen by the app or our bridge |
| Google Play (if you installed the app from Google Play or purchase through it) | Install and purchase data | Google | Handled by Google under Google Play's privacy policy |

Narriva does not use your device's location, contacts, camera or microphone. Text-to-speech uses your device's built-in speech engine; the text is not sent to us.

## 3. Payments

Where an in-app purchase is offered through Google Play, Google Play processes the transaction and we receive only entitlement status (whether Plus is active). We do not receive your card details.

A separate optional Paystack checkout exists for non-Play builds (for example the web preview or Expo Go). If that bridge is enabled, the email address you enter is sent to our payment bridge and Paystack to create the transaction and verify it. When Paystack is not connected, the Plus screen runs in a clearly labelled demo mode: nothing is charged and no payment details are collected.

## 4. Children's privacy

Narriva is not directed to children under 13. We do not knowingly collect personal information from children. The app has no account and no user-generated content. Its online library contains public-domain classics that may include mature themes.

## 5. Security and retention

We do not operate a server that stores your reading profile, progress or stats. Requests made by the app use HTTPS. Payment secret keys are kept on the payment bridge and are never included in the app. No method of transmission or storage is completely secure, so please treat your device accordingly.

## 6. Your choices

- **View or change your profile:** edit it on the Profile screen inside the app.
- **Delete local data:** clear the app's storage in your device settings or uninstall the app.
- **Use it offline or without external links:** don't open online library books or Pinterest buttons; the four built-in stories work without them.
- **Questions or requests:** contact us at [YOUR SUPPORT EMAIL]. If you enabled payments, we will respond to deletion and access questions about any checkout records we hold.

## 7. Changes to this policy

We may update this policy if the app's features change. We will change the "Last updated" date above and, for material changes, point to the new policy from the store listing or app.
