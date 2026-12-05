import { copyFile, mkdir, readFile, writeFile, access, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const configPath = path.join(root, 'capacitor.config.json');
const legacyTsConfig = path.join(root, 'capacitor.config.ts');

function run(command, args) {
  const executable = process.platform === 'win32' && command === 'npx' ? 'npx.cmd' : command;
  const result = spawnSync(executable, args, {
    cwd: root,
    stdio: 'inherit',
    shell: process.platform === 'win32'
  });
  if (result.status !== 0) throw new Error(`${command} ${args.join(' ')} failed`);
}

await access(path.join(root, 'www', 'index.html')).catch(() => {
  throw new Error('www/index.html not found. Run npm run build first.');
});

// Keep Android builds independent from TypeScript: remove a stale legacy config
// that may remain in GitHub after an earlier manual upload.
await rm(legacyTsConfig, { force: true });

let config;
try {
  config = JSON.parse(await readFile(configPath, 'utf8'));
} catch (error) {
  if (error?.code !== 'ENOENT') {
    throw new Error(`capacitor.config.json is invalid JSON: ${error.message}`);
  }
  config = {
    appId: 'com.story.rongpingmap',
    appName: '榕平地图',
    webDir: 'www',
    android: { allowMixedContent: false }
  };
  await writeFile(configPath, JSON.stringify(config, null, 2) + '\n', 'utf8');
  console.log('capacitor.config.json was missing; generated the Android JSON config automatically.');
}
if (config.appId !== 'com.story.rongpingmap' || config.appName !== '榕平地图' || config.webDir !== 'www') {
  throw new Error('capacitor.config.json does not contain the expected 榕平地图 Android settings.');
}
console.log('Using capacitor.config.json; stale capacitor.config.ts removed if present.');

try {
  await access(path.join(root, 'android'));
  console.log('android/ already exists; syncing it.');
} catch {
  console.log('Adding Capacitor Android platform...');
  run('npx', ['cap', 'add', 'android']);
}
run('npx', ['cap', 'sync', 'android']);

const manifestPath = path.join(root, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
let xml = await readFile(manifestPath, 'utf8');
if (!xml.includes('xmlns:tools=')) {
  xml = xml.replace('<manifest ', '<manifest xmlns:tools="http://schemas.android.com/tools" ');
}
const removals = [
  '    <uses-permission android:name="android.permission.INTERNET" tools:node="remove" />',
  '    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" tools:node="remove" />'
];
for (const line of removals) {
  const permissionName = line.match(/android:name="([^"]+)"/)[1];
  if (!xml.includes(permissionName + '" tools:node="remove"')) {
    xml = xml.replace(/\n\s*<application\b/, `\n${line}\n    <application`);
  }
}
if (!xml.includes('android:usesCleartextTraffic=')) {
  xml = xml.replace('<application ', '<application android:usesCleartextTraffic="false" ');
}
await writeFile(manifestPath, xml, 'utf8');

for (const density of ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi']) {
  const sourceDir = path.join(root, 'resources', 'icons', 'android', `mipmap-${density}`);
  const targetDir = path.join(root, 'android', 'app', 'src', 'main', 'res', `mipmap-${density}`);
  await mkdir(targetDir, { recursive: true });
  await copyFile(path.join(sourceDir, 'ic_launcher.png'), path.join(targetDir, 'ic_launcher.png'));
  await copyFile(path.join(sourceDir, 'ic_launcher.png'), path.join(targetDir, 'ic_launcher_round.png'));
  await copyFile(path.join(sourceDir, 'ic_launcher_foreground.png'), path.join(targetDir, 'ic_launcher_foreground.png'));
}
const adaptiveSource = path.join(root, 'resources', 'icons', 'android', 'mipmap-anydpi-v26');
const adaptiveTarget = path.join(root, 'android', 'app', 'src', 'main', 'res', 'mipmap-anydpi-v26');
await mkdir(adaptiveTarget, { recursive: true });
await copyFile(path.join(adaptiveSource, 'ic_launcher.xml'), path.join(adaptiveTarget, 'ic_launcher.xml'));
await copyFile(path.join(adaptiveSource, 'ic_launcher_round.xml'), path.join(adaptiveTarget, 'ic_launcher_round.xml'));
const valuesTarget = path.join(root, 'android', 'app', 'src', 'main', 'res', 'values');
await mkdir(valuesTarget, { recursive: true });
await copyFile(path.join(root, 'resources', 'icons', 'android', 'values', 'ic_launcher_background.xml'), path.join(valuesTarget, 'rongping_icon_background.xml'));
console.log('Android prepared: JSON config loaded, stale TypeScript config removed, offline permissions removed, local launcher icons copied.');
