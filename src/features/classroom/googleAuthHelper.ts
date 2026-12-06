export function getConfiguredGoogleClientId(): string | null {
  const val = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
  return val && val.trim().length > 0 ? val.trim() : null;
}

async function ensureGisLoaded(): Promise<void> {
  if ((window as unknown as { google?: { accounts?: unknown } }).google?.accounts) return;
  await new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google Identity Services.'));
    document.head.appendChild(script);
  });
}

/**
 * Shared one-click OAuth2 consent helper for optional Google Classroom & Google Drive scopes.
 * Completely separate from initial Google Sign-In.
 */
export async function requestGoogleScopesToken(
  clientId: string,
  scopes: readonly string[]
): Promise<string> {
  await ensureGisLoaded();

  const googleObj = (window as unknown as {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            prompt: string;
            callback: (resp: { access_token?: string; error?: string }) => void;
          }) => { requestAccessToken: () => void };
        };
      };
    };
  }).google;

  if (!googleObj?.accounts?.oauth2) {
    throw new Error('Google Identity Services unavailable.');
  }

  return new Promise<string>((resolve, reject) => {
    const client = googleObj.accounts!.oauth2!.initTokenClient({
      client_id: clientId,
      scope: scopes.join(' '),
      prompt: 'consent',
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error || 'Google authorization was cancelled.'));
        } else {
          resolve(resp.access_token);
        }
      },
    });
    client.requestAccessToken();
  });
}
