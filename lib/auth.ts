/**
 * Google sign-in, client-side only.
 *
 * There is no backend in this project and there is not going to be one, so
 * this uses Google Identity Services' OAuth token flow, which needs a public
 * client ID and no secret. Nothing about the user's statement is involved.
 *
 * Two deliberate constraints:
 *  - The Google script is fetched only when someone actually taps the Google
 *    button. If you skip sign-in, the app still makes zero outbound requests.
 *  - The profile lives in memory. Refresh and it is gone, same as the
 *    transactions.
 */

export interface GoogleProfile {
  name: string;
  email: string;
  picture?: string;
}

const GSI_SRC = 'https://accounts.google.com/gsi/client';
const USERINFO = 'https://www.googleapis.com/oauth2/v3/userinfo';

export function googleClientId(): string | null {
  const id = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  return id && id.trim() ? id.trim() : null;
}

export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthError';
  }
}

/**
 * The "no client ID" message, written for wherever the page is actually
 * running. `.env.local` is a local-development file: a host never reads it,
 * so telling someone on a deployed site to edit it sends them in a circle.
 */
function missingClientIdMessage(): string {
  const host = typeof location === 'undefined' ? '' : location.hostname;
  const local = host === 'localhost' || host === '127.0.0.1' || host === '';

  const where = local
    ? 'Add NEXT_PUBLIC_GOOGLE_CLIENT_ID to a .env.local file in the project ' +
      'root and restart the server.'
    : 'Add NEXT_PUBLIC_GOOGLE_CLIENT_ID in your host’s environment ' +
      'variables (on Vercel: Settings → Environment Variables) and then ' +
      'redeploy — the value is baked in at build time, so saving it alone ' +
      'does nothing.';

  return `Google sign-in is not set up yet. ${where} See docs/SETUP.md. You can keep going without an account in the meantime.`;
}

let scriptPromise: Promise<void> | null = null;

function loadGoogleScript(): Promise<void> {
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise<void>((resolve, reject) => {
    if (document.querySelector(`script[src="${GSI_SRC}"]`)) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = GSI_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptPromise = null;
      reject(new AuthError('Could not reach Google. Check your connection.'));
    };
    document.head.appendChild(script);
  });

  return scriptPromise;
}

interface TokenResponse {
  access_token?: string;
  error?: string;
}

interface TokenClient {
  requestAccessToken: () => void;
}

interface GoogleGlobal {
  accounts: {
    oauth2: {
      initTokenClient: (config: {
        client_id: string;
        scope: string;
        callback: (response: TokenResponse) => void;
        error_callback?: (error: { type?: string }) => void;
      }) => TokenClient;
    };
  };
}

/**
 * Opens Google's popup and resolves with the profile.
 * Must be called from a user gesture or the popup is blocked.
 */
export async function signInWithGoogle(): Promise<GoogleProfile> {
  const clientId = googleClientId();
  if (!clientId) {
    throw new AuthError(missingClientIdMessage());
  }

  await loadGoogleScript();

  const google = (window as unknown as { google?: GoogleGlobal }).google;
  if (!google?.accounts?.oauth2) {
    throw new AuthError('Google sign-in failed to start. Try again.');
  }

  const token = await new Promise<string>((resolve, reject) => {
    const client = google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: 'openid email profile',
      callback: (response) => {
        if (response.access_token) resolve(response.access_token);
        else reject(new AuthError('Google did not return an account.'));
      },
      error_callback: (error) => {
        reject(
          new AuthError(
            error?.type === 'popup_closed'
              ? 'Sign-in cancelled.'
              : 'Google sign-in was blocked. Allow pop-ups and try again.',
          ),
        );
      },
    });
    client.requestAccessToken();
  });

  const response = await fetch(USERINFO, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw new AuthError('Could not read your Google profile.');

  const data = (await response.json()) as {
    name?: string;
    email?: string;
    picture?: string;
    given_name?: string;
  };

  return {
    name: data.name ?? data.given_name ?? 'there',
    email: data.email ?? '',
    picture: data.picture,
  };
}

/** "Himanshu Verma" -> "Himanshu" */
export function firstName(profile: GoogleProfile | null): string | null {
  if (!profile?.name) return null;
  return profile.name.trim().split(/\s+/)[0] ?? null;
}
