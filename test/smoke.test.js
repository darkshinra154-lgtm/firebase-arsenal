import test from 'node:test';
import assert from 'node:assert/strict';
import { createFirebase, FirebaseToolkit } from '../src/index.js';
import { defaultOAuthPath, GOOGLE_SCOPES } from '../src/auth/google-oauth.js';

test('createFirebase builds management and admin modules without making network requests', async () => {
  const firebase = await createFirebase({ oauth: { getAccessToken: async () => 'test-token' } });
  assert.ok(firebase instanceof FirebaseToolkit);
  assert.equal(typeof firebase.projects.listProjects, 'function');
  assert.equal(typeof firebase.projects.downloadAndroidConfig, 'function');
  assert.equal(typeof firebase.initializeAdmin, 'function');
});

test('OAuth scopes include cloud-platform and Firebase management', () => {
  assert.ok(GOOGLE_SCOPES.includes('https://www.googleapis.com/auth/cloud-platform'));
  assert.ok(GOOGLE_SCOPES.includes('https://www.googleapis.com/auth/firebase'));
});

test('default OAuth credential path is absolute', () => {
  assert.equal(defaultOAuthPath().startsWith('/'), true);
});
