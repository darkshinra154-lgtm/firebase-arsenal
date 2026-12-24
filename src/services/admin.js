import { readFile } from 'node:fs/promises';

export class FirebaseAdminServices {
  constructor({ projectId, serviceAccount, serviceAccountPath, databaseURL, storageBucket, appName = '[DEFAULT]' } = {}) {
    this.options = { projectId, serviceAccount, serviceAccountPath, databaseURL, storageBucket, appName };
    this.app = null;
    this.modules = null;
  }

  async initialize() {
    if (this.app) return this;
    let appModule;
    try {
      appModule = await import('firebase-admin/app');
    } catch (error) {
      throw new Error(`Firebase Admin SDK is not installed. Run: npm install firebase-admin. Details: ${error.message}`);
    }

    const { initializeApp, cert, applicationDefault, getApps } = appModule;
    const { projectId, serviceAccount, serviceAccountPath, databaseURL, storageBucket, appName } = this.options;
    let credential;
    if (serviceAccount) {
      credential = cert(serviceAccount);
    } else if (serviceAccountPath) {
      const json = JSON.parse(await readFile(serviceAccountPath, 'utf8'));
      credential = cert(json);
    } else if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
      credential = applicationDefault();
    } else {
      throw new Error('Firebase Admin requires a service account. Pass serviceAccount/serviceAccountPath or set GOOGLE_APPLICATION_CREDENTIALS. A Google OAuth login used for project management is not a replacement for a service account.');
    }

    const existing = getApps().find((item) => item.name === appName);
    this.app = existing ?? initializeApp({
      credential,
      ...(projectId ? { projectId } : {}),
      ...(databaseURL ? { databaseURL } : {}),
      ...(storageBucket ? { storageBucket } : {})
    }, appName);

    this.modules = {
      auth: await import('firebase-admin/auth'),
      firestore: await import('firebase-admin/firestore'),
      database: await import('firebase-admin/database'),
      storage: await import('firebase-admin/storage'),
      messaging: await import('firebase-admin/messaging'),
      remoteConfig: await import('firebase-admin/remote-config'),
      appCheck: await import('firebase-admin/app-check')
    };
    return this;
  }

  assertReady() {
    if (!this.app || !this.modules) throw new Error('Firebase Admin is not initialized. Run `await firebase.initializeAdmin()` first.');
  }

  auth() { this.assertReady(); return this.modules.auth.getAuth(this.app); }
  firestore() { this.assertReady(); return this.modules.firestore.getFirestore(this.app); }
  database() { this.assertReady(); return this.modules.database.getDatabase(this.app); }
  storage() { this.assertReady(); return this.modules.storage.getStorage(this.app); }
  bucket(name) { return this.storage().bucket(name); }
  messaging() { this.assertReady(); return this.modules.messaging.getMessaging(this.app); }
  remoteConfig() { this.assertReady(); return this.modules.remoteConfig.getRemoteConfig(this.app); }
  appCheck() { this.assertReady(); return this.modules.appCheck.getAppCheck(this.app); }

  async createUser(properties) { return this.auth().createUser(properties); }
  async getUser(uid) { return this.auth().getUser(uid); }
  async getUserByEmail(email) { return this.auth().getUserByEmail(email); }
  async updateUser(uid, properties) { return this.auth().updateUser(uid, properties); }
  async deleteUser(uid) { return this.auth().deleteUser(uid); }
  async listUsers(maxResults = 1000, pageToken) { return this.auth().listUsers(maxResults, pageToken); }
  async setCustomUserClaims(uid, claims) { return this.auth().setCustomUserClaims(uid, claims); }
  async revokeRefreshTokens(uid) { return this.auth().revokeRefreshTokens(uid); }
  async generatePasswordResetLink(email, settings) { return this.auth().generatePasswordResetLink(email, settings); }
  async generateEmailVerificationLink(email, settings) { return this.auth().generateEmailVerificationLink(email, settings); }
  async generateSignInWithEmailLink(email, settings) { return this.auth().generateSignInWithEmailLink(email, settings); }
  async deleteUsers(uids) { return this.auth().deleteUsers(uids); }
  async createCustomToken(uid, claims) { return this.auth().createCustomToken(uid, claims); }
  async verifyIdToken(idToken, checkRevoked = false) { return this.auth().verifyIdToken(idToken, checkRevoked); }
  async sendMessage(message, dryRun = false) { return this.messaging().send(message, dryRun); }
  async sendEach(messages, dryRun = false) { return this.messaging().sendEach(messages, dryRun); }
  async subscribeToTopic(tokens, topic) { return this.messaging().subscribeToTopic(tokens, topic); }
  async unsubscribeFromTopic(tokens, topic) { return this.messaging().unsubscribeFromTopic(tokens, topic); }
  async verifyAppCheckToken(token) { return this.appCheck().verifyToken(token); }
}
