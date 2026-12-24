import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile, chmod } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { homedir } from 'node:os';
import { OAuth2Client } from 'google-auth-library';

export const GOOGLE_SCOPES = [
  'https://www.googleapis.com/auth/cloud-platform',
  'https://www.googleapis.com/auth/firebase',
  'https://www.googleapis.com/auth/userinfo.email'
];

export function defaultOAuthPath() {
  return process.env.FIREBASE_ARSENAL_OAUTH_PATH
    || join(homedir(), '.config', 'firebase-arsenal', 'google-oauth.json');
}

async function openBrowser(url) {
  const { spawn } = await import('node:child_process');
  const candidates = process.platform === 'android'
    ? [['termux-open-url', [url]], ['am', ['start', '-a', 'android.intent.action.VIEW', '-d', url]]]
    : process.platform === 'darwin'
      ? [['open', [url]]]
      : process.platform === 'win32'
        ? [['cmd', ['/c', 'start', '', url]]]
        : [['xdg-open', [url]]];

  for (const [command, args] of candidates) {
    try {
      const child = spawn(command, args, { stdio: 'ignore', detached: true });
      child.once('error', () => {});
      child.unref();
      return true;
    } catch {
      // Try the next platform opener.
    }
  }
  return false;
}

export class GoogleOAuth {
  constructor(client, credentialsPath = defaultOAuthPath()) {
    this.client = client;
    this.credentialsPath = credentialsPath;
    this.client.on('tokens', (tokens) => {
      void this.save({ ...this.client.credentials, ...tokens });
    });
  }

  static async load({ credentialsPath = defaultOAuthPath() } = {}) {
    let saved;
    try {
      saved = JSON.parse(await readFile(credentialsPath, 'utf8'));
    } catch (error) {
      if (error.code === 'ENOENT') return null;
      throw new Error(`Cannot read OAuth credentials at ${credentialsPath}: ${error.message}`);
    }

    if (!saved.clientId || !saved.clientSecret || !saved.tokens?.refresh_token) {
      throw new Error(`OAuth credentials file is incomplete: ${credentialsPath}`);
    }

    const client = new OAuth2Client(saved.clientId, saved.clientSecret);
    client.setCredentials(saved.tokens);
    return new GoogleOAuth(client, credentialsPath);
  }

  static async login({
    clientId = process.env.GOOGLE_OAUTH_CLIENT_ID,
    clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET,
    credentialsPath = defaultOAuthPath(),
    timeoutMs = 300_000,
    logger = console
  } = {}) {
    if (!clientId || !clientSecret) {
      throw new Error(
        'Set GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET first. Create an OAuth Client ID of type Desktop app in Google Cloud Console.'
      );
    }

    const state = randomBytes(24).toString('hex');
    let resolveCode;
    let rejectCode;
    const codePromise = new Promise((resolve, reject) => {
      resolveCode = resolve;
      rejectCode = reject;
    });

    const server = createServer((req, res) => {
      const callbackUrl = new URL(req.url, 'http://127.0.0.1');
      if (callbackUrl.pathname !== '/oauth2callback') {
        res.writeHead(404).end('Not found');
        return;
      }
      const oauthError = callbackUrl.searchParams.get('error');
      if (oauthError) {
        res.writeHead(400, { 'content-type': 'text/plain; charset=utf-8' }).end(`Google sign-in failed: ${oauthError}. You can close this tab.`);
        rejectCode(new Error(`Google OAuth failed: ${oauthError}`));
        return;
      }
      if (callbackUrl.searchParams.get('state') !== state) {
        res.writeHead(400, { 'content-type': 'text/plain; charset=utf-8' }).end('Invalid OAuth state. You can close this tab.');
        rejectCode(new Error('OAuth state validation failed.'));
        return;
      }
      const code = callbackUrl.searchParams.get('code');
      if (!code) {
        res.writeHead(400).end('Missing authorization code.');
        rejectCode(new Error('Google did not return an authorization code.'));
        return;
      }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end('<main style="font:16px sans-serif;padding:2rem"><h2>Google account connected</h2><p>You can close this tab and return to Termux.</p></main>');
      resolveCode(code);
    });

    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });

    const address = server.address();
    const redirectUri = `http://127.0.0.1:${address.port}/oauth2callback`;
    const client = new OAuth2Client(clientId, clientSecret, redirectUri);
    const authUrl = client.generateAuthUrl({
      access_type: 'offline',
      prompt: 'consent',
      scope: GOOGLE_SCOPES,
      state
    });

    logger.log('\nOpen this Google sign-in link in your browser:\n');
    logger.log(authUrl);
    logger.log('\nWaiting for the sign-in callback...\n');
    await openBrowser(authUrl);

    let timeout;
    try {
      const code = await Promise.race([
        codePromise,
        new Promise((_, reject) => {
          timeout = setTimeout(() => reject(new Error('Google sign-in timed out. Run `fbx auth login` again.')), timeoutMs);
        })
      ]);
      const { tokens } = await client.getToken(code);
      if (!tokens.refresh_token) {
        throw new Error('Google did not return a refresh token. Revoke the app access in your Google Account and run login again.');
      }
      client.setCredentials(tokens);
      const oauth = new GoogleOAuth(client, credentialsPath);
      await oauth.save(tokens, { clientId, clientSecret });
      logger.log(`Google account credentials saved securely to: ${credentialsPath}`);
      return oauth;
    } finally {
      clearTimeout(timeout);
      server.close();
    }
  }

  async save(tokens = this.client.credentials, clientInfo = null) {
    await mkdir(dirname(this.credentialsPath), { recursive: true, mode: 0o700 });
    let existing = {};
    try { existing = JSON.parse(await readFile(this.credentialsPath, 'utf8')); } catch {}
    const data = {
      clientId: clientInfo?.clientId ?? existing.clientId ?? this.client._clientId,
      clientSecret: clientInfo?.clientSecret ?? existing.clientSecret ?? this.client._clientSecret,
      tokens: { ...(existing.tokens ?? {}), ...tokens }
    };
    await writeFile(this.credentialsPath, `${JSON.stringify(data, null, 2)}\n`, { mode: 0o600 });
    await chmod(this.credentialsPath, 0o600).catch(() => {});
  }

  async getAccessToken() {
    const result = await this.client.getAccessToken();
    if (!result?.token) throw new Error('Google OAuth did not return an access token. Run `fbx auth login`.');
    return result.token;
  }

  async getEmail() {
    const token = await this.getAccessToken();
    const response = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { authorization: `Bearer ${token}` }
    });
    if (!response.ok) return null;
    const profile = await response.json();
    return profile.email ?? null;
  }
}
