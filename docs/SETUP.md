# Setup

Everything you need to run UPI Wrapped and turn on Google sign-in.
The [README](../README.md) covers how it all works; this page is just the steps.

---

## 1. Run it

```bash
npm install
npm run dev
```

Open <http://localhost:3000>.

No statement handy? Click **Try with sample data**, or open
<http://localhost:3000/?demo=1>.

| Command | What it does |
|---|---|
| `npm run dev` | Dev server on port 3000 |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm test` | Unit tests |

> Don't run `npm run build` while a server is running. It overwrites `.next`
> underneath the live process and the running server starts 404ing its own
> files. Stop the server first.

---

## 2. Use it

1. **Sign in, or skip.** Skipping is fine — the whole story works without an
   account.
2. **Upload a statement.** A CSV, a bank PDF, or a Google Pay
   *Transaction statement* PDF. One month is enough; a full year is not
   required.
3. **Tap through nine cards.** Tap right to advance, left to go back, arrow
   keys on desktop, hold to pause.
4. **Share a card.** This is the one step that needs an account.

Your file is read in the browser. It is never uploaded, and nothing is written
to localStorage — refresh the page and every trace is gone.

---

## 3. Google sign-in

### You need a Client ID. You do **not** need a Client Secret.

This matters, so it is worth being blunt about it.

UPI Wrapped has **no backend**. Sign-in runs entirely in the browser using
Google Identity Services' OAuth token flow, which is designed for exactly this
and uses only the **public** Client ID. That ID ships inside the JavaScript
bundle on purpose — anyone can read it, and that is fine, because it is not a
credential.

A **Client Secret is a credential.** There is nowhere safe to put one in a
browser-only app: anything the browser can read, a visitor can read. So:

> **Never put your Client Secret in this project** — not in `.env.local`, not
> in the code, not in Vercel. If you have already created one, leave it unused
> in the Google console, or delete it.

### Get the Client ID

1. Go to the [Google Cloud console → Credentials](https://console.cloud.google.com/apis/credentials).
2. Pick a project, or create one.
3. **Create Credentials → OAuth client ID**.
   - If it asks you to configure the consent screen first: User type
     **External**, fill in the app name and your email, and under **Scopes**
     add `openid`, `.../auth/userinfo.email` and `.../auth/userinfo.profile`.
     While the app is in *Testing*, add your own Google account under
     **Test users** or sign-in will be refused.
4. Application type: **Web application**.
5. Under **Authorised JavaScript origins**, add every origin you will use:
   - `http://localhost:3000`
   - your deployed URL, e.g. `https://upi-wrapped.vercel.app`

   Origins only — no paths, no trailing slash.
6. You do **not** need to fill in *Authorised redirect URIs*. The token flow
   uses a popup, not a redirect.
7. Copy the **Client ID**. It looks like
   `1234567890-abcdefg.apps.googleusercontent.com`. Ignore the secret.

### Where to put it

Create a file called **`.env.local`** in the project root — the same folder as
`package.json`:

```
NEXT_PUBLIC_GOOGLE_CLIENT_ID=1234567890-abcdefg.apps.googleusercontent.com
```

Copy `.env.example` as a starting point. Then **restart the dev server** —
Next.js only reads env files at startup.

> **It has to be `.env.local`.** Editing `.env.example` changes nothing:
> that file is a template, and Next.js never reads it.

The `NEXT_PUBLIC_` prefix is what tells Next.js to expose the value to the
browser. Without it the value stays server-side and sign-in will not see it.

`.env.local` is gitignored, so it will not be committed.

### On Vercel

`.env.local` is a local file. **Vercel never sees it** — it is gitignored, and
hosts do not read it even when it is pushed. The deployed site needs the value
set on Vercel itself.

1. Project → **Settings** → **Environment Variables**:

   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | your client ID |

   Tick Production, Preview and Development.

2. **Redeploy.** This step is not optional. `NEXT_PUBLIC_` values are compiled
   into the JavaScript bundle at build time, so the deployment that is already
   live was built without the variable and will never pick it up. Deployments →
   latest → **⋯ → Redeploy**.

3. Add your deployed origins to **Authorised JavaScript origins** in the
   [Google console](https://console.cloud.google.com/apis/credentials) —
   origin only, no path, no trailing slash:

   ```
   https://your-project.vercel.app
   ```

   Preview deployments get a new URL each time, so sign-in only works on
   origins you have listed. Add your production domain and test there.

### Checking it worked

Tap **Continue with Google**. The message tells you which environment it is
complaining about: locally it asks for `.env.local`, and on a deployed site it
asks for your host's environment variables. If the deployed site still asks
after you set the variable, you have not redeployed yet.

---

## 4. Troubleshooting

| What you see | What it means |
|---|---|
| "Google sign-in is not set up yet" | `.env.local` missing or misnamed (`.env.example` does not count), or the server was not restarted |
| Popup closes instantly, `origin_mismatch` | The origin you are on is not in **Authorised JavaScript origins** |
| "Access blocked: app not verified" | Your consent screen is in *Testing* and this account is not a **Test user** |
| "Sign-in was blocked. Allow pop-ups" | The browser blocked the popup; allow pop-ups for this site |
| Changes not showing up | Hard-refresh: `Ctrl + Shift + R`. The browser caches the JS bundle |
| "We read that PDF but could not line up its columns" | An unrecognised PDF layout — export a CSV instead |

---

## 5. One honest caveat

The sign-in requirement on sharing is a **product rule, not a security
boundary**. It is enforced in the browser, and there is no server to enforce
it anywhere else, so anyone who opens devtools can get past it. It attaches a
name to a shared card; it does not protect anything.
