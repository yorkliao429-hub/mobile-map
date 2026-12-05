import { access, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const configJson = JSON.parse(await readFile(path.join(root, 'capacitor.config.json'), 'utf8'));
const platformPrep = await readFile(path.join(root, 'scripts/prepare-platform.mjs'), 'utf8');
if (!platformPrep.includes('patchAndroidWindowInsets') ||
    !platformPrep.includes('ViewCompat.setOnApplyWindowInsetsListener') ||
    !platformPrep.includes('WindowInsetsCompat.Type.systemBars()')) {
  throw new Error('Android preparation must apply native status/navigation bar insets to the WebView content.');
}
if (configJson.appId !== 'com.story.rongpingmap' || configJson.webDir !== 'www') {
  throw new Error('capacitor.config.json is missing the expected Android appId/webDir.');
}
try {
  await access(path.join(root, 'capacitor.config.ts'));
  throw new Error('Legacy capacitor.config.ts remains; Android-only project must use JSON config.');
} catch (error) {
  if (error?.code !== 'ENOENT') throw error;
}
const web = path.join(root, 'www');
const required = [
  'index.html', 'styles.css', 'app.js', 'route-data.js',
  'assets/rongping-map-ai.png', 'assets/app-icon.svg'
];
const requiredProjectAssets = [
  'resources/icons/android/mipmap-mdpi/ic_launcher.png',
  'resources/icons/android/mipmap-hdpi/ic_launcher.png',
  'resources/icons/android/mipmap-xhdpi/ic_launcher.png',
  'resources/icons/android/mipmap-xxhdpi/ic_launcher.png',
  'resources/icons/android/mipmap-xxxhdpi/ic_launcher.png',
  'resources/icons/android/mipmap-anydpi-v26/ic_launcher.xml',
  'resources/icons/android/mipmap-anydpi-v26/ic_launcher_round.xml'
];

for (const file of required) {
  await access(path.join(web, file));
  console.log(`OK  www/${file}`);
}
for (const file of requiredProjectAssets) {
  await access(path.join(root, file));
  console.log(`OK  ${file}`);
}

const html = await readFile(path.join(web, 'index.html'), 'utf8');
if (html.includes('class="statusbar"') || html.includes('class="system-gesture"')) {
  throw new Error('Android UI must not draw fake status/navigation bars; use the native Android system bars only.');
}
const localRefs = [...html.matchAll(/(?:src|href)=["']\.\/([^"']+)["']/g)].map((match) => match[1]);
for (const ref of localRefs) {
  await access(path.join(web, ref));
  console.log(`OK  local asset ${ref}`);
}
if (!html.includes("connect-src 'none'")) throw new Error('CSP must disable outbound connections (connect-src none).');
if (/<script[^>]+src=["']https?:\/\//i.test(html) || /<link[^>]+href=["']https?:\/\//i.test(html)) {
  throw new Error('External script or stylesheet detected.');
}

const appSource = await readFile(path.join(web, 'app.js'), 'utf8');
const routeSource = await readFile(path.join(web, 'route-data.js'), 'utf8');
const mapBase = await readFile(path.join(web, 'assets/rongping-map-ai.png'));
const mapMarkup = html;
const css = await readFile(path.join(web, 'styles.css'), 'utf8');
if (!/\.statusbar,\s*\.system-gesture/.test(css) || !css.includes('flex: 0 0 auto !important')) {
  throw new Error('Android full-screen layout must hide simulated system bars and size the route dock to content.');
}
const { routes, routeGeometry, seaBridgeSegment } = await import(pathToFileURL(path.join(root, 'src/route-data.js')).href);
const startPrefix = `M${routeGeometry.start.x} ${routeGeometry.start.y}`;
const endSuffix = `${routeGeometry.destination.x} ${routeGeometry.destination.y}`;
for (const route of routes) {
  if (!route.path.startsWith(startPrefix) || !route.path.endsWith(endSuffix)) {
    throw new Error(`Route ${route.id} does not share the common origin and destination coordinates.`);
  }
}
const bridgeRoute = routes.find((route) => route.usesSeaBridge);
if (!bridgeRoute || !bridgeRoute.path.includes(seaBridgeSegment)) {
  throw new Error('The sea-bridge route must contain the exact background bridge centerline segment.');
}
if (/(\bfetch\s*\(|XMLHttpRequest|WebSocket|navigator\.geolocation)/.test(`${appSource}\n${routeSource}`)) {
  throw new Error('Network or live-location API detected in local JavaScript.');
}
if (!routeSource.includes("destination: '榕平县'") || !routeSource.includes('distanceKm: 286')) {
  throw new Error('Route configuration must use 榕平县 and a 286 km recommended route.');
}
if (/榕平县城/.test(`${html}\n${appSource}\n${routeSource}`)) {
  throw new Error('Old destination label 榕平县城 must not remain in the shipped app.');
}
if (!appSource.includes('getRouteSteps(selectedRouteId)') || !appSource.includes('mapConfig.destination')) {
  throw new Error('App must render configured destination and route instructions.');
}
if (!html.includes('assets/rongping-map-ai.png') || mapBase.length < 500_000) {
  throw new Error('AI-generated local cartographic base map is missing or unexpectedly small.');
}
if (!mapMarkup.includes('榕平县') || !mapMarkup.includes('S28 榕临高速') || !mapMarkup.includes('viewBox="0 0 1122 1402"')) {
  throw new Error('Code-rendered map labels, route name and AI-map coordinate overlay are required.');
}
const mainMapSvg = html.slice(html.indexOf('<svg class="route-overlay"'), html.indexOf('</svg>', html.indexOf('<svg class="route-overlay"')));
const navigationMapSvg = html.slice(html.indexOf('<svg class="nav-route-overlay"'), html.indexOf('</svg>', html.indexOf('<svg class="nav-route-overlay"')));
const mainRouteIndex = mainMapSvg.indexOf('id="routeMain"');
for (const annotationClass of ['road-shields', 'poi-labels', 'traffic-markers', 'route-notes', 'map-labels-priority']) {
  const annotationMatch = new RegExp('class="[^"]*\\b' + annotationClass + '\\b[^"]*"').exec(mainMapSvg);
  if (!annotationMatch || annotationMatch.index < mainRouteIndex) {
    throw new Error(`Main map ${annotationClass} must be layered above selected and alternative route strokes.`);
  }
}
if (navigationMapSvg.indexOf('id="navRouteMain"') > navigationMapSvg.indexOf('map-labels-priority')) {
  throw new Error('Navigation map place labels must be layered above the route stroke.');
}
if (!css.includes('.map-labels-priority text') || !css.includes('stroke-width: 13px')) {
  throw new Error('Map place labels must have a crisp white knockout halo above route lines.');
}
if (!html.includes('x="245" y="960" class="county-label">新宁县') || !html.includes('x="650" y="1150" class="county-label">长乐县')) {
  throw new Error('Labels intersecting the route corridor must be offset to clear positions.');
}
if (html.includes('rongping-map.svg')) throw new Error('Old hand-drawn SVG map should not be referenced.');
if (!html.includes('data-route="recommended"') || !html.includes('data-route="balanced"') || !html.includes('data-route="national"')) {
  throw new Error('The route planner must expose all three selectable route options.');
}
if (!css.includes('.route-cards') || !css.includes('.map-tools') || !css.includes('.start-button')) {
  throw new Error('Reference-style route cards, map tools and start navigation UI are required.');
}
const htmlIds = [...html.matchAll(/\bid=["']([^"']+)["']/g)].map((match) => match[1]);
if (new Set(htmlIds).size !== htmlIds.length) throw new Error('Duplicate HTML id detected.');
for (const match of appSource.matchAll(/\$\('#([A-Za-z0-9_-]+)'\)/g)) {
  if (!htmlIds.includes(match[1])) throw new Error(`Missing HTML element for JS selector #${match[1]}.`);
}

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...await walk(full));
    else files.push(full);
  }
  return files;
}
for (const file of await walk(web)) {
  const content = await readFile(file, 'utf8');
  const suspicious = content.match(/https?:\/\/(?!www\.w3\.org\/2000\/svg)[^\s"')]+/g);
  if (suspicious?.length) throw new Error(`Possible remote URL in ${path.relative(web, file)}: ${suspicious[0]}`);
}
console.log('PASS  Android-only offline map assets, Chinese labels, 3 selectable routes, shared route endpoints, distinct corridors, exact sea-bridge segment, and 286 km story route');
