import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

const FIREBASE_API = 'https://firebase.googleapis.com/v1beta1';
const CLOUD_API = 'https://cloudresourcemanager.googleapis.com/v3';

const encode = (value) => encodeURIComponent(value);

export class FirebaseManagement {
  constructor(api) {
    this.api = api;
  }

  async listCloudProjects({ pageSize = 100, pageToken } = {}) {
    const all = [];
    let token = pageToken;
    do {
      const url = new URL(`${CLOUD_API}/projects`);
      url.searchParams.set('pageSize', String(pageSize));
      if (token) url.searchParams.set('pageToken', token);
      const result = await this.api.requestJson('GET', url);
      all.push(...(result.projects ?? []));
      token = result.nextPageToken;
    } while (token && !pageToken);
    return pageToken ? { projects: all, nextPageToken: token ?? null } : all;
  }

  async listAvailableProjects({ pageSize = 100, pageToken } = {}) {
    const all = [];
    let token = pageToken;
    do {
      const url = new URL(`${FIREBASE_API}/availableProjects`);
      url.searchParams.set('pageSize', String(pageSize));
      if (token) url.searchParams.set('pageToken', token);
      const result = await this.api.requestJson('GET', url);
      all.push(...(result.projectInfo ?? []));
      token = result.nextPageToken;
    } while (token && !pageToken);
    return pageToken ? { projects: all, nextPageToken: token ?? null } : all;
  }

  async listProjects({ pageSize = 100, pageToken } = {}) {
    const all = [];
    let token = pageToken;
    do {
      const url = new URL(`${FIREBASE_API}/projects`);
      url.searchParams.set('pageSize', String(pageSize));
      if (token) url.searchParams.set('pageToken', token);
      const result = await this.api.requestJson('GET', url);
      all.push(...(result.results ?? []));
      token = result.nextPageToken;
    } while (token && !pageToken);
    return pageToken ? { projects: all, nextPageToken: token ?? null } : all;
  }

  async createCloudProject({ projectId, displayName = projectId, parent } = {}) {
    if (!projectId || !/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(projectId)) {
      throw new TypeError('projectId must be 6–30 characters, start with a lowercase letter, end with a letter or digit, and contain only lowercase letters, digits, or hyphens.');
    }
    const body = { projectId, displayName };
    if (parent) body.parent = parent;
    const operation = await this.api.requestJson('POST', `${CLOUD_API}/projects`, { body });
    return this.waitForOperation(operation, { baseUrl: CLOUD_API });
  }

  async addFirebase(projectId) {
    const operation = await this.api.requestJson('POST', `${FIREBASE_API}/projects/${encode(projectId)}:addFirebase`);
    if (operation?.name) return this.waitForOperation(operation, { baseUrl: FIREBASE_API });
    return operation;
  }

  async deleteCloudProject(projectId) {
    return this.api.requestJson('DELETE', `${CLOUD_API}/projects/${encode(projectId)}`);
  }

  async getProject(projectId) {
    return this.api.requestJson('GET', `${FIREBASE_API}/projects/${encode(projectId)}`);
  }

  async getIamPolicy(projectId) {
    return this.api.requestJson('POST', `${CLOUD_API}/projects/${encode(projectId)}:getIamPolicy`, { body: {} });
  }

  async setIamPolicy(projectId, policy) {
    if (!policy || typeof policy !== 'object') throw new TypeError('A complete IAM policy object is required.');
    return this.api.requestJson('POST', `${CLOUD_API}/projects/${encode(projectId)}:setIamPolicy`, { body: { policy } });
  }

  async addGoogleAnalytics(projectId, { analyticsAccountId, analyticsPropertyId } = {}) {
    if (!analyticsAccountId && !analyticsPropertyId) throw new TypeError('Provide analyticsAccountId or analyticsPropertyId.');
    return this.api.requestJson('POST', `${FIREBASE_API}/projects/${encode(projectId)}:addGoogleAnalytics`, {
      body: { ...(analyticsAccountId ? { analyticsAccountId } : {}), ...(analyticsPropertyId ? { analyticsPropertyId } : {}) }
    });
  }

  async waitForOperation(operation, { baseUrl, timeoutMs = 180_000, intervalMs = 1500 } = {}) {
    if (!operation?.name) return operation;
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const result = await this.api.requestJson('GET', `${baseUrl}/${operation.name}`);
      if (result.done) {
        if (result.error) {
          throw new Error(`Google operation failed: ${result.error.message ?? JSON.stringify(result.error)}`);
        }
        return result.response ?? result;
      }
      await new Promise((resolve) => setTimeout(resolve, intervalMs));
    }
    throw new Error(`Timed out waiting for Google operation: ${operation.name}`);
  }

  async listApps(projectId, platform = 'all') {
    const platforms = platform === 'all' ? ['android', 'ios', 'web'] : [platform.toLowerCase()];
    const allowed = new Set(['android', 'ios', 'web']);
    for (const item of platforms) {
      if (!allowed.has(item)) throw new TypeError('platform must be android, ios, web, or all.');
    }
    const output = [];
    for (const item of platforms) {
      const plural = `${item}Apps`;
      let pageToken;
      do {
        const url = new URL(`${FIREBASE_API}/projects/${encode(projectId)}/${plural}`);
        if (pageToken) url.searchParams.set('pageToken', pageToken);
        const result = await this.api.requestJson('GET', url);
        output.push(...(result[plural] ?? []).map((app) => ({ ...app, platform: item })));
        pageToken = result.nextPageToken;
      } while (pageToken);
    }
    return output;
  }

  async createAndroidApp(projectId, { packageName, displayName } = {}) {
    if (!packageName) throw new TypeError('packageName is required, e.g. com.example.app.');
    const operation = await this.api.requestJson('POST', `${FIREBASE_API}/projects/${encode(projectId)}/androidApps`, {
      body: { packageName, ...(displayName ? { displayName } : {}) }
    });
    return operation?.name ? this.waitForOperation(operation, { baseUrl: FIREBASE_API }) : operation;
  }

  async createIOSApp(projectId, { bundleId, displayName } = {}) {
    if (!bundleId) throw new TypeError('bundleId is required.');
    const operation = await this.api.requestJson('POST', `${FIREBASE_API}/projects/${encode(projectId)}/iosApps`, {
      body: { bundleId, ...(displayName ? { displayName } : {}) }
    });
    return operation?.name ? this.waitForOperation(operation, { baseUrl: FIREBASE_API }) : operation;
  }

  async createWebApp(projectId, { displayName } = {}) {
    const operation = await this.api.requestJson('POST', `${FIREBASE_API}/projects/${encode(projectId)}/webApps`, {
      body: displayName ? { displayName } : {}
    });
    return operation?.name ? this.waitForOperation(operation, { baseUrl: FIREBASE_API }) : operation;
  }

  async listShaCertificates(projectId, appId) {
    const result = await this.api.requestJson('GET', `${FIREBASE_API}/projects/${encode(projectId)}/androidApps/${encode(appId)}/sha`);
    return result.shaCertificates ?? [];
  }

  async addShaCertificate(projectId, appId, { shaHash, certType } = {}) {
    if (!shaHash) throw new TypeError('shaHash is required.');
    if (!['SHA_1', 'SHA_256'].includes(certType)) throw new TypeError('certType must be SHA_1 or SHA_256.');
    return this.api.requestJson('POST', `${FIREBASE_API}/projects/${encode(projectId)}/androidApps/${encode(appId)}/sha`, {
      body: { name: '', shaHash, certType }
    });
  }

  async deleteShaCertificate(projectId, appId, shaHash) {
    if (!shaHash) throw new TypeError('shaHash is required.');
    const resource = `projects/${encode(projectId)}/androidApps/${encode(appId)}/sha/${encode(shaHash)}`;
    return this.api.request('DELETE', `${FIREBASE_API}/${resource}`);
  }

  async deleteApp(projectId, platform, appId) {
    const type = { android: 'androidApps', ios: 'iosApps', web: 'webApps' }[platform.toLowerCase()];
    if (!type) throw new TypeError('platform must be android, ios, or web.');
    return this.api.requestJson('DELETE', `${FIREBASE_API}/projects/${encode(projectId)}/${type}/${encode(appId)}`);
  }

  async getAndroidConfig(projectId, appId) {
    const result = await this.api.requestJson('GET', `${FIREBASE_API}/projects/${encode(projectId)}/androidApps/${encode(appId)}/config`);
    if (!result.configFileContents) throw new Error('Google did not return configFileContents for this Android app.');
    const text = Buffer.from(result.configFileContents, 'base64').toString('utf8');
    return { ...result, text, json: JSON.parse(text) };
  }

  async downloadAndroidConfig(projectId, appId, outputPath = 'google-services.json') {
    const config = await this.getAndroidConfig(projectId, appId);
    await mkdir(dirname(outputPath), { recursive: true });
    await writeFile(outputPath, `${JSON.stringify(config.json, null, 2)}\n`, { mode: 0o600 });
    return { path: outputPath, config: config.json };
  }

  async getIOSConfig(projectId, appId) {
    const result = await this.api.requestJson('GET', `${FIREBASE_API}/projects/${encode(projectId)}/iosApps/${encode(appId)}/config`);
    if (!result.configFileContents) throw new Error('Google did not return configFileContents for this iOS app.');
    return { ...result, text: Buffer.from(result.configFileContents, 'base64').toString('utf8') };
  }

  async downloadIOSConfig(projectId, appId, outputPath = 'GoogleService-Info.plist') {
    const config = await this.getIOSConfig(projectId, appId);
    await mkdir(dirname(outputPath), { recursive: true });
    await writeFile(outputPath, config.text, { mode: 0o600 });
    return { path: outputPath, text: config.text };
  }

  async getWebConfig(projectId, appId) {
    return this.api.requestJson('GET', `${FIREBASE_API}/projects/${encode(projectId)}/webApps/${encode(appId)}/config`);
  }

  async downloadWebConfig(projectId, appId, outputPath = 'firebase-web-config.json') {
    const config = await this.getWebConfig(projectId, appId);
    await mkdir(dirname(outputPath), { recursive: true });
    await writeFile(outputPath, `${JSON.stringify(config, null, 2)}\n`, { mode: 0o600 });
    return { path: outputPath, config };
  }
}
