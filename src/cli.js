#!/usr/bin/env node
import { Command } from 'commander';
import { spawnSync } from 'node:child_process';
import { GoogleOAuth, defaultOAuthPath } from './auth/google-oauth.js';
import { createFirebase } from './index.js';

const program = new Command();
program
  .name('fbx')
  .description('Firebase Arsenal — Google/Firebase account, project, app and Admin SDK toolkit')
  .version('1.0.0');

async function toolkit(options = {}) {
  return createFirebase(options);
}

const auth = program.command('auth').description('Google account authentication for management APIs');
auth.command('login')
  .description('Sign in with Google using a Desktop OAuth client')
  .option('--client-id <id>', 'Google OAuth Desktop client ID')
  .option('--client-secret <secret>', 'Google OAuth Desktop client secret')
  .action(async (options) => {
    const oauth = await GoogleOAuth.login({
      clientId: options.clientId,
      clientSecret: options.clientSecret,
      credentialsPath: defaultOAuthPath()
    });
    console.log(`Connected${await oauth.getEmail() ? ` as ${await oauth.getEmail()}` : ''}.`);
  });
auth.command('status').description('Show saved Google OAuth login status').action(async () => {
  const oauth = await GoogleOAuth.load();
  if (!oauth) {
    console.log('Not logged in. Run: fbx auth login');
    return;
  }
  console.log(`Logged in${(await oauth.getEmail()) ? ` as ${await oauth.getEmail()}` : ''}.`);
});
auth.command('logout').description('Remove locally saved Google OAuth tokens').action(async () => {
  const { unlink } = await import('node:fs/promises');
  try { await unlink(defaultOAuthPath()); console.log('Local OAuth credentials removed.'); }
  catch (error) { if (error.code === 'ENOENT') console.log('No saved OAuth credentials.'); else throw error; }
});

const projects = program.command('projects').description('Manage Firebase and Google Cloud projects');
projects.command('list').description('List Firebase projects accessible to this account').action(async () => {
  const client = await toolkit();
  const items = await client.projects.listProjects();
  if (!items.length) return console.log('No Firebase projects found.');
  console.table(items.map((item) => ({ projectId: item.projectId, displayName: item.displayName, projectNumber: item.projectNumber, state: item.state })));
});
projects.command('cloud-list').description('List Google Cloud projects visible to this identity').action(async () => {
  const client = await toolkit();
  const items = await client.projects.listCloudProjects();
  console.table(items.map((item) => ({ projectId: item.projectId, displayName: item.displayName, state: item.state, parent: item.parent })));
});
projects.command('available').description('List Google Cloud projects that can have Firebase added').action(async () => {
  const client = await toolkit();
  const items = await client.projects.listAvailableProjects();
  console.table(items.map((item) => ({ project: item.project, displayName: item.displayName, projectNumber: item.projectNumber })));
});
projects.command('create <projectId>')
  .description('Create a Google Cloud project and optionally add Firebase')
  .option('--name <displayName>', 'Project display name')
  .option('--add-firebase', 'Enable Firebase resources after project creation')
  .action(async (projectId, options) => {
    const client = await toolkit();
    const created = await client.projects.createCloudProject({ projectId, displayName: options.name ?? projectId });
    console.log('Google Cloud project created:', created.name ?? created.projectId ?? projectId);
    if (options.addFirebase) {
      const result = await client.projects.addFirebase(projectId);
      console.log('Firebase enabled:', result.projectId ?? projectId);
    }
  });
projects.command('add-firebase <projectId>').description('Add Firebase to an existing Google Cloud project').action(async (projectId) => {
  const client = await toolkit();
  console.log(await client.projects.addFirebase(projectId));
});
projects.command('delete <projectId>').description('Delete a Google Cloud project (destructive)').action(async (projectId) => {
  console.error('WARNING: this requests deletion of the entire Google Cloud project and its resources.');
  const readline = await import('node:readline/promises');
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer = await rl.question(`Type ${projectId} to confirm: `);
    if (answer !== projectId) return console.log('Cancelled.');
    const client = await toolkit();
    await client.projects.deleteCloudProject(projectId);
    console.log('Project deletion requested.');
  } finally { rl.close(); }
});

const apps = program.command('apps').description('Manage registered Firebase apps');
apps.command('list')
  .requiredOption('--project <projectId>')
  .option('--platform <platform>', 'android, ios, web, or all', 'all')
  .action(async (options) => {
    const client = await toolkit();
    const items = await client.projects.listApps(options.project, options.platform);
    console.table(items.map((app) => ({ platform: app.platform, displayName: app.displayName, appId: app.appId, packageName: app.packageName, bundleId: app.bundleId })));
  });
apps.command('create-android')
  .requiredOption('--project <projectId>')
  .requiredOption('--package <packageName>')
  .option('--name <displayName>')
  .action(async (options) => {
    const client = await toolkit();
    console.log(await client.projects.createAndroidApp(options.project, { packageName: options.package, displayName: options.name }));
  });
apps.command('sha-list <appId>')
  .requiredOption('--project <projectId>')
  .action(async (appId, options) => {
    const client = await toolkit();
    console.table(await client.projects.listShaCertificates(options.project, appId));
  });
apps.command('sha-add <appId>')
  .requiredOption('--project <projectId>')
  .requiredOption('--hash <shaHash>')
  .requiredOption('--type <certType>', 'SHA_1 or SHA_256')
  .action(async (appId, options) => {
    const client = await toolkit();
    console.log(await client.projects.addShaCertificate(options.project, appId, { shaHash: options.hash, certType: options.type }));
  });
apps.command('sha-remove <appId>')
  .requiredOption('--project <projectId>')
  .requiredOption('--hash <shaHash>')
  .action(async (appId, options) => {
    const client = await toolkit();
    await client.projects.deleteShaCertificate(options.project, appId, options.hash);
    console.log('SHA certificate removed.');
  });

apps.command('android-config <appId>')
  .requiredOption('--project <projectId>')
  .option('--out <path>', 'Output filename', 'google-services.json')
  .action(async (appId, options) => {
    const client = await toolkit();
    const result = await client.projects.downloadAndroidConfig(options.project, appId, options.out);
    console.log(`Saved ${result.path}`);
  });
apps.command('ios-config <appId>')
  .requiredOption('--project <projectId>')
  .option('--out <path>', 'Output filename', 'GoogleService-Info.plist')
  .action(async (appId, options) => {
    const client = await toolkit();
    const result = await client.projects.downloadIOSConfig(options.project, appId, options.out);
    console.log(`Saved ${result.path}`);
  });
apps.command('web-config <appId>')
  .requiredOption('--project <projectId>')
  .option('--out <path>', 'Output filename', 'firebase-web-config.json')
  .action(async (appId, options) => {
    const client = await toolkit();
    const result = await client.projects.downloadWebConfig(options.project, appId, options.out);
    console.log(`Saved ${result.path}`);
  });

program.command('deploy <target...>')
  .description('Run Firebase CLI deploy, e.g. fbx deploy hosting or fbx deploy functions:api')
  .option('--project <projectId>')
  .option('--cwd <path>', 'Project directory', process.cwd())
  .action((target, options) => {
    const args = ['deploy', '--only', target.join(',')];
    if (options.project) args.push('--project', options.project);
    const result = spawnSync('firebase', args, { cwd: options.cwd, stdio: 'inherit' });
    if (result.error) throw new Error(`Could not run Firebase CLI. Install it with: npm install -g firebase-tools. ${result.error.message}`);
    if (result.status !== 0) process.exitCode = result.status ?? 1;
  });

program.command('doctor').description('Check Node.js, OAuth login, Firebase CLI and credential environment').action(async () => {
  console.log(`Node.js: ${process.version} ${Number(process.versions.node.split('.')[0]) >= 22 ? 'OK' : '(requires Node.js 22+)'}`);
  const oauth = await GoogleOAuth.load();
  console.log(`Google OAuth: ${oauth ? 'saved' : 'not configured'}`);
  console.log(`Service account: ${process.env.GOOGLE_APPLICATION_CREDENTIALS ? 'GOOGLE_APPLICATION_CREDENTIALS is set' : 'not configured (Admin SDK needs it)'}`);
  const firebaseCli = spawnSync('firebase', ['--version'], { encoding: 'utf8' });
  console.log(`Firebase CLI: ${firebaseCli.error ? 'not installed' : firebaseCli.stdout.trim()}`);
});

program.showHelpAfterError();
program.parseAsync(process.argv).catch((error) => {
  console.error(`\nError: ${error.message}`);
  if (error.status) console.error(`HTTP status: ${error.status}`);
  if (error.details?.error?.message) console.error(error.details.error.message);
  process.exitCode = 1;
});
