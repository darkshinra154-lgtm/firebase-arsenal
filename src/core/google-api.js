import { GoogleAuth } from 'google-auth-library';
import { readFile } from 'node:fs/promises';
import { explainGoogleError } from '../errors.js';

const SCOPES = [
  'https://www.googleapis.com/auth/cloud-platform',
  'https://www.googleapis.com/auth/firebase'
];

export class GoogleApiClient {
  constructor({ oauth, serviceAccount, serviceAccountPath } = {}) {
    this.oauth = oauth ?? null;
    this.googleAuth = null;
    if (serviceAccount || serviceAccountPath || process.env.GOOGLE_APPLICATION_CREDENTIALS) {
      this.googleAuth = new GoogleAuth({
        ...(serviceAccount ? { credentials: serviceAccount } : {}),
        ...(serviceAccountPath ? { keyFile: serviceAccountPath } : {}),
        scopes: SCOPES
      });
    }
  }

  async getAccessToken() {
    if (this.oauth) return this.oauth.getAccessToken();
    if (this.googleAuth) {
      const client = await this.googleAuth.getClient();
      const result = await client.getAccessToken();
      const token = typeof result === 'string' ? result : result?.token;
      if (token) return token;
    }
    throw new Error(
      'No Google credentials found. Run `fbx auth login` for account/project management, or set GOOGLE_APPLICATION_CREDENTIALS to a service-account JSON file.'
    );
  }

  async request(method, url, { body, headers = {}, signal } = {}) {
    const token = await this.getAccessToken();
    const response = await fetch(url, {
      method,
      signal,
      headers: {
        authorization: `Bearer ${token}`,
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        ...headers
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });

    const text = await response.text();
    let payload = null;
    if (text) {
      try { payload = JSON.parse(text); } catch { payload = text; }
    }
    if (!response.ok) throw explainGoogleError(payload, response.status);
    return payload;
  }

  async requestJson(method, url, options) {
    return (await this.request(method, url, options)) ?? {};
  }
}
