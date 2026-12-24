import { GoogleApiClient } from './core/google-api.js';
import { FirebaseManagement } from './services/management.js';
import { FirebaseAdminServices } from './services/admin.js';
import { GoogleOAuth } from './auth/google-oauth.js';

export { GoogleOAuth, GOOGLE_SCOPES, defaultOAuthPath } from './auth/google-oauth.js';
export { FirebaseArsenalError } from './errors.js';
export { FirebaseManagement } from './services/management.js';

export class FirebaseToolkit {
  constructor(options = {}) {
    this.options = options;
    this.api = new GoogleApiClient({
      oauth: options.oauth,
      serviceAccount: options.serviceAccount,
      serviceAccountPath: options.serviceAccountPath
    });
    this.projects = new FirebaseManagement(this.api);
    this.admin = new FirebaseAdminServices(options);
  }

  async initializeAdmin() {
    await this.admin.initialize();
    return this;
  }

  auth() { return this.admin.auth(); }
  firestore() { return this.admin.firestore(); }
  database() { return this.admin.database(); }
  storage() { return this.admin.storage(); }
  bucket(name) { return this.admin.bucket(name); }
  messaging() { return this.admin.messaging(); }
  remoteConfig() { return this.admin.remoteConfig(); }
  appCheck() { return this.admin.appCheck(); }

  static async create(options = {}) {
    let oauth = options.oauth;
    if (!oauth && !options.serviceAccount && !options.serviceAccountPath && !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
      oauth = await GoogleOAuth.load();
    }
    return new FirebaseToolkit({ ...options, oauth });
  }
}

export async function createFirebase(options = {}) {
  return FirebaseToolkit.create(options);
}
