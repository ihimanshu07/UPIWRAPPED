# UPI Wrapped

A Spotify-Wrapped-style year in review for Indian bank and UPI statements.

Upload a CSV, a bank PDF or a Google Pay statement, tap through nine
full-screen story cards, and share any of them as a 1080×1920 image. **Everything — parsing, categorisation, analytics,
image export — happens in your browser. The file never leaves your device.**

A full year is not required. The story describes whatever period the statement
actually covers — a year, a quarter or a single month — and relabels itself
accordingly.

| Front page | Upload | Sharing asks for an account |
|---|---|---|
| ![Sign-in screen](docs/screenshots/00-auth.png) | ![Upload screen](docs/screenshots/01-upload.png) | ![Share sign-in gate](docs/screenshots/share-signin-gate.png) |

---

## Screenshots

| | | |
|---|---|---|
| ![Intro](docs/screenshots/card-01.png) | ![Total spent](docs/screenshots/card-02.png) | ![Categories](docs/screenshots/card-03.png) |
| Intro | Spent and received | Top categories |
| ![Expensive day](docs/screenshots/card-04.png) | ![Late night](docs/screenshots/card-05.png) | ![Top merchant](docs/screenshots/card-06.png) |
| Most expensive day | Late-night habit | Most-paid name |
| ![Months](docs/screenshots/card-07.png) | ![Personality](docs/screenshots/card-08.png) | ![Summary](docs/screenshots/card-09.png) |
| Busiest vs quietest month | Money personality | Summary |

Supporting screens:

| Column mapping | Hide amounts | Shared image (1080×1920) |
|---|---|---|
| ![Column mapper](docs/screenshots/column-mapper.png) | ![Hide amounts](docs/screenshots/hide-amounts.png) | ![Export](docs/screenshots/share-hidden.png) |

A one-month statement gets a different card 7 — days of the week instead of a
twelve-month chart — and an intro and summary that say *November 2026* rather
than *2026*:

| One month: intro | One month: day of week |
|---|---|
| ![One-month intro](docs/screenshots/month-intro-card.png) | ![Weekday chart](docs/screenshots/month-weekday-card.png) |

Every screenshot in this README is a real capture of the running app, generated
by `scripts/verify-ui.mjs` against the sample statement.

---

## Privacy

This is the whole point of the project, so it is worth being specific.

**What the app does**

- Reads your file with the `File` API and parses it locally, in chunks, so a
  large statement does not freeze the tab. Nothing is uploaded.
- Keeps transactions in memory only — a plain Zustand store with **no `persist`
  middleware**. Refresh the page and every trace is gone.
- Writes nothing to `localStorage`, `sessionStorage`, IndexedDB or cookies.
- Renders share images on a local `<canvas>` and hands the blob straight to the
  OS share sheet or a download link.
- Loads no analytics, no tag manager, no third-party scripts.
- Self-hosts its font (the `geist` package ships the files), so there is no
  Google Fonts request — not even at build time.
- Self-hosts pdf.js's worker too. `scripts/copy-pdf-worker.mjs` copies it out of
  `node_modules` into `public/` on every `predev` and `prebuild`, so it is
  served from your own origin and can never drift from the installed version.

**The one exception: Google sign-in**

Reading your wrapped needs no account. **Sharing a card does** — that is the
one action that produces something for other people, so it is the one action
that asks who you are. Everything else, including the whole nine-card story,
works signed out.

This is a product rule, not a security boundary: it is enforced in the
browser, like everything else here, and there is no server to enforce it
anywhere else.

Google sign-in is also the only feature in the app that talks to anyone else,
so it is fenced off deliberately:

- Google's script is fetched **only when you tap the Google button**. Skip
  sign-in and the app still makes zero outbound requests, which is what
  `scripts/verify-ui.mjs` asserts on every run — reading a statement all the
  way through nine cards reaches the network never.
- It uses the OAuth token flow with a public client ID. There is no backend,
  no client secret, and no token is ever persisted.
- The scope is `openid email profile`. Your statement is not involved in any
  way — it is parsed after sign-in, locally, exactly as it is for everyone else.
- The profile lives in the same in-memory store as the transactions. Refresh
  and you are signed out.
- Signing out also clears the loaded statement, so a shared laptop does not
  keep someone else's numbers on screen.

If `NEXT_PUBLIC_GOOGLE_CLIENT_ID` is not set, the button is still shown and
says so when tapped; everything else works.

**How to verify it yourself**

1. Open DevTools → Network, tick *Preserve log*.
2. Load the page, choose *Continue without an account*, then upload a statement
   and tap through every card.
3. After the initial page load you will see **zero** further requests.

This is enforced in CI-able form: `scripts/verify-ui.mjs` drives a real browser
through the whole flow and asserts that the set of non-`localhost` requests is
empty. It currently reports:

```
"externalRequests": [],
"consoleErrors": [],
"failedRequests": []
```

**Hide amounts**

The toggle in the story footer masks every rupee value. It does not blur them —
it replaces the digits before they are ever put in the DOM, so the real numbers
are not present in the exported PNG either. The separators are dropped too, so
the mask does not leak the magnitude.

**What leaves your device**

Only what you choose to share: a PNG you explicitly export, through your own
OS share sheet — plus, if and only if you tap *Continue with Google*, an OAuth
exchange with Google that returns your name. The URL never carries your data; the only query parameters are
`?demo=1` and `?card=N`, which load the generated sample statement.

---

## Quick start

**New here? [docs/SETUP.md](docs/SETUP.md)** is the short version: run it, use
it, and set up Google sign-in (you need a client ID; you do *not* need a
client secret).

```bash
npm install
npm run dev          # http://localhost:3000
```

No statement handy? Click **Try with sample data**, or open
<http://localhost:3000/?demo=1> — it generates 800+ realistic fake transactions
with a seeded RNG, so the demo is identical every time.

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` / `npm start` | Production build and serve |
| `npm test` | 161 unit tests (parsers, analytics, categories, personality) |
| `npm run typecheck` | `tsc --noEmit` |
| `node scripts/verify-ui.mjs` | Drives a real browser: flow, a11y, screenshots, network assertions |
| `node scripts/verify-share.mjs` | Asserts the exported PNG is exactly 1080×1920 |
| `node scripts/verify-share-gate.mjs` | Asserts sharing without an account exports nothing |
| `node scripts/verify-month.mjs` | Uploads a one-month CSV and checks the story adapts to it |
| `node scripts/verify-pdf.mjs` | Uploads a generated bank PDF statement end to end |
| `node scripts/verify-gpay.mjs` | Uploads a generated Google Pay statement and checks the totals to the rupee |

The `scripts/verify-*.mjs` files need Chrome installed and the app already
running on port 3000; set `CHROME` at the top of each if yours lives elsewhere.

> Never run `npm run build` while a dev or prod server is live — the build
> overwrites `.next` underneath it and the running server starts 404ing its own
> chunks. Stop the server first.

---

## How it works

```
AuthScreen (sign in, or skip)  ──►  UploadScreen
                                         │
File ─┬─ lib/parsers/index.ts ── PapaParse ──┐
      └─ lib/parsers/pdf.ts ──── pdf.js ─────┤  (both produce the same rows)
                                             │
                             adapter.detect(headers)
                                     │
                    ┌────────────────┴────────────────┐
                 matched                          no match
                    │                                 │
            adapter.parse(rows)              column-mapping screen
                    │                                 │
                    └────────────┬────────────────────┘
                                 ▼
                      Transaction[]  (normalized)
                                 ▼
                       lib/categorize.ts
                                 ▼
                       lib/analytics.ts  →  WrappedData
                                 ▼
                   9 cards + lib/personality.ts
```

### Parsers — `lib/parsers/`

An adapter is just:

```ts
interface StatementAdapter {
  id: string;
  label: string;
  detect(headers: string[]): boolean;   // cheap, header-only
  parse(rows: CsvRow[]): ParseResult;
}
```

`genericBankAdapter` ships by default and handles the three shapes nearly every
Indian export takes:

- `Date, Narration, Withdrawal Amt., Deposit Amt.` (HDFC/ICICI style)
- `Date, Description, Amount, DR/CR` (Axis/Kotak style)
- `Date, Description, Amount` where a negative amount means money out

The sign convention is decided **once per file**, not per row: if the amount
column never goes negative, the file is a spends-only export and every row is a
debit. Guessing per row is how you end up reporting someone's grocery bill as
income.

**To add a bank:** write one file exporting a `StatementAdapter` and add it to
`ADAPTERS` in `lib/parsers/index.ts`. Nothing else changes.

If no adapter claims the file, the user picks the columns themselves. The
mapping screen pre-fills its dropdowns by scoring each column (how many cells
parse as a date / an amount / look like prose) and previews the first row using
the real parser, so what you see is what you get.

### PDF — `lib/parsers/pdf.ts`, `pdfLines.ts`, `gpayPdf.ts`

pdf.js is loaded dynamically, so the ~350 KB only arrives if someone actually
drops a PDF. Its worker is served from `public/`, copied there from
`node_modules` on `predev`/`prebuild`, because letting webpack emit it as an
asset makes Terser parse a module as a classic script and the build fails.

Text fragments are grouped into visual lines, then the format is decided once
for the whole document and one of two readers runs:

**Bank statements — `pdfLines.ts`.** The table header is located to learn the
x-position of the Withdrawal/Deposit/Balance columns, and each figure is
attributed to the nearest column. Without a usable header it falls back to
"the last number on the line is the running balance".

**Google Pay — `gpayPdf.ts`.** A Google Pay "Transaction statement" is not a
table at all. Each transaction is a three-line block, there are no debit and
credit columns, and direction lives in the words:

```
01 Nov, 2026   Paid to DEBI MEAT SHOP                        ₹270
02:32 PM       UPI Transaction ID: 667121560101
               Paid by State Bank of India 3654
```

Two things make this format easy to get wrong, and both are tested:

- The third line of a *received* payment reads "Paid to State Bank of India
  3654" — the funding account, not the counterparty. Read direction off that
  line and every credit becomes a debit. The counterparty is therefore only
  looked for before the "UPI Transaction ID" marker.
- Amounts are printed as `₹90` or `₹5`, with no decimals and no grouping. The
  bank reader deliberately rejects bare digit runs as reference numbers, so it
  would drop most of the statement.

The time is carried into the date string, so the late-night card works on a
Google Pay statement too.

Both readers emit the same `CsvRow[]` a CSV produces, so everything downstream
is shared, and both are pure, so they are unit tested with synthetic lines
instead of fixture PDFs.

### Categorisation — `lib/categorize.ts` + `lib/merchants.ts`

A merchant's display name and its category are declared once, together:

```ts
{ name: 'Swiggy', category: 'Food', match: ['swiggy'] },
```

That one list powers both merchant extraction (`UPI/4321/SWIGGY/PAYMENT` →
`Swiggy`) and categorisation. Longest match wins, so `water bill` beats `bill`.
Unmatched descriptions fall through to generic keyword rules, then a
person-name heuristic, then `Other`.

### Analytics — `lib/analytics.ts`

Pure functions, no React, no `Date.now()`. One convention throughout: **spend
means debits only**; credits are reported separately and never net off against
spend. `buildWrapped()` assembles everything once; cards only read fields.

`describePeriod()` works out what the statement actually covers — ten or more
distinct months is a `year`, one month is a `month`, anything between is
`months` — and every card that would otherwise say "this year" reads that
instead. Card 7 swaps its twelve-month chart for a day-of-week chart when there
is only one month to show, and the most-paid-name card computes its cadence
over the real span rather than a hardcoded 365 days.

### Personality — `lib/personality.ts`

Rule-based with explicit thresholds in one exported `THRESHOLDS` object. Each
rule returns a score and a reason that always names the number that triggered
it, so "Night Owl" comes with *"71 payments after 11 PM — 9% of everything you
spent."* Highest score wins; ties break on declaration order.

---

## Design

All tokens live in [`lib/design-tokens.ts`](lib/design-tokens.ts), which
`tailwind.config.ts` imports. No colour is hardcoded anywhere else.

| Token | Value | Use | Contrast on `ink` |
|---|---|---|---|
| `ink` | `#000000` | Card background | — |
| `backdrop` | `#08080A` | Page behind the frame | — |
| `surface` | `#121214` | Raised stat blocks | — |
| `surfaceHi` | `#1A1A1D` | The one highlighted block per card | — |
| `paper` | `#F2F2F4` | Primary text | 18.8:1 |
| `muted` | `#9A9AA3` | Secondary text | 7.5:1 |
| `accent` | `#24FF84` | The one accent | 15.7:1 |
| `accentInk` | `#041209` | Text on the accent | 14.3:1 on `accent` |
| `hairline` | `rgba(242,244,248,.09)` | 1px rules, the only border |  |

Elevation is carried by surface colour alone — there is not a single
`box-shadow` in the project.

Five type utilities and nothing else: `.t-display` (clamp 60–116px),
`.t-display-sm`, `.t-label` (11px, uppercase, 0.14em), `.t-body`, and `.t-em`
— one emphasised word per headline, set in a system serif italic against the
grotesque. Tabular numerals globally so count-ups do not jitter.

**The front page.** Two rows of miniature wrapped cards slide past each other
in a band at the top, fading into the page below. They are previews of the
real story cards, so the cover shows what the app makes.

This started as a full-bleed mosaic behind the whole screen, which is what the
reference does. It did not survive a 420px frame: any scrim dark enough for
body copy to sit on erased the cards, and anything lighter turned the text
illegible. Given its own band the cards stay crisp and fully coloured and the
type keeps plain black. Only `transform` animates; each row renders its tiles
twice and shifts by exactly -50%, which loops without a seam. The band is
`clamp(76px, 15vh, 190px)` so the sign-in column still fits a 590px frame.

**Motion.** Cards fade and slide up 24px over 400ms; exits fade in 200ms. Labels
reveal before numbers before supporting text, 100ms apart. Big numbers spring
from zero over ~1.2s. Bars grow with `scaleX`/`scaleY`, staggered by rank. Only
`transform` and `opacity` are ever animated. The progress bar is driven by a
MotionValue rather than React state, so a filling bar costs zero re-renders.

**Reduced motion.** `prefers-reduced-motion: reduce` swaps every transition for
a plain fade with no movement, count-ups jump to their final value, and bars
render at their final size.

---

## Accessibility

Lighthouse on the production build, measured on the sign-in screen and on two
story cards: **Performance 100, Accessibility 100, Best Practices 100,
SEO 100** on all three.

- Full keyboard control: `→` / `←` move between cards, `Space` pauses.
- Hold to pause, tap left third / right two-thirds to navigate, swipe on touch.
- Card changes are announced via an `aria-live` region without moving focus.
- Visible `:focus-visible` ring on every control.
- Pinch-zoom is **not** locked, despite the story format.
- All text passes WCAG AA against the background.

---

## Known limits

- **Scanned PDFs** have no text layer, so there is nothing to parse. The app
  says so and points you at a CSV export instead of failing silently.
- **PDF layouts** are recognised for ordinary bank statements and for Google
  Pay. A bank whose PDF uses neither shape falls back to the generic column
  reader, and a CSV export will always be more reliable.
- **Merchant extraction** is a heuristic. Known brands are reliable; an unusual
  P2P description may come through as a partial name.
- **Day-first dates** are assumed for ambiguous numeric dates (`01/02/2026` is
  1 February), matching every Indian bank export. Unambiguous month-first dates
  (`12/25/2026`) are still read correctly.
- **`?demo=1`** loads generated sample data, not anything real, skips the
  upload screen, and signs in a fake "Demo User" so the share flow is
  reachable without a Google account.
- **Partial parses** are rejected on purpose: if an adapter matches a file's
  headers but salvages fewer than half its rows, the app falls through to the
  column mapper rather than presenting a confident story built from three
  transactions.

---

## Deploying

The app is fully static — `next build` emits two prerendered routes and no
server code. Any static host works:

```bash
npx vercel          # or: npx vercel --prod
```

No API routes and no database. One optional environment variable:

| Variable | Required | What it does |
|---|---|---|
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | No | Enables *Continue with Google*. Without it the rest of the app is unaffected. |

To set it up: create an **OAuth 2.0 Client ID** of type *Web application* in the
[Google Cloud console](https://console.cloud.google.com/apis/credentials), add
your origin (e.g. `http://localhost:3000`) under *Authorised JavaScript
origins*, and put the ID in `.env.local`:

```
NEXT_PUBLIC_GOOGLE_CLIENT_ID=xxxxxxxx.apps.googleusercontent.com
```

It is a public identifier, not a secret — it ships in the client bundle by
design. There is no client secret anywhere in this project.

---

## Stack

Next.js 14 (App Router) · TypeScript · Tailwind · Framer Motion · PapaParse ·
pdf.js · html-to-image · Zustand · Vitest
