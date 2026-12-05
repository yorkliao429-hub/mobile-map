import test from 'node:test';
import assert from 'node:assert/strict';
import { mapConfig, routes, getRoute, getRouteSteps, routeGeometry, seaBridgeSegment } from '../src/route-data.js';

function sampleCubicPath(path, stepsPerCurve = 36) {
  const tokens = path.match(/[MC]|-?\d+(?:\.\d+)?/g) ?? [];
  assert.equal(tokens[0], 'M', 'route path must begin with a move command');
  let index = 1;
  let cursor = { x: Number(tokens[index++]), y: Number(tokens[index++]) };
  const points = [{ ...cursor }];
  let segmentCount = 0;
  while (index < tokens.length) {
    assert.equal(tokens[index++], 'C', 'route paths use cubic segments only for deterministic reversal');
    const c1 = { x: Number(tokens[index++]), y: Number(tokens[index++]) };
    const c2 = { x: Number(tokens[index++]), y: Number(tokens[index++]) };
    const end = { x: Number(tokens[index++]), y: Number(tokens[index++]) };
    segmentCount += 1;
    for (let step = 1; step <= stepsPerCurve; step += 1) {
      const t = step / stepsPerCurve;
      const u = 1 - t;
      points.push({
        x: u ** 3 * cursor.x + 3 * u ** 2 * t * c1.x + 3 * u * t ** 2 * c2.x + t ** 3 * end.x,
        y: u ** 3 * cursor.y + 3 * u ** 2 * t * c1.y + 3 * u * t ** 2 * c2.y + t ** 3 * end.y
      });
    }
    cursor = end;
  }
  return { points, segmentCount };
}

function directedHausdorff(a, b) {
  return Math.max(...a.map((point) => Math.min(...b.map((other) => Math.hypot(point.x - other.x, point.y - other.y)))));
}
function hausdorff(a, b) { return Math.max(directedHausdorff(a, b), directedHausdorff(b, a)); }

function meanNearestDistance(a, b) {
  const nearest = (source, target) => source.map((point) => Math.min(...target.map((other) => Math.hypot(point.x - other.x, point.y - other.y))));
  const values = [...nearest(a, b), ...nearest(b, a)];
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

test('screenplay route uses 榕平县 and keeps the long-distance story setting', () => {
  assert.equal(mapConfig.origin, '房车营地');
  assert.equal(mapConfig.destination, '榕平县');
  assert.equal(routes[0].distanceKm, 286);
  assert.ok(routes[0].distanceKm >= 200 && routes[0].distanceKm <= 350);
  assert.equal(routeGeometry.start.x, 420);
  assert.equal(routeGeometry.start.y, 1270);
  assert.equal(routeGeometry.destination.x, 940);
  assert.equal(routeGeometry.destination.y, 160);
  assert.ok(routeGeometry.start.y - routeGeometry.destination.y > 1000);
  assert.equal(getRouteSteps().length, 4);
  assert.match(getRouteSteps()[3].title, /榕平县/);
});

test('all route instruction segments add up to each displayed route distance', () => {
  for (const route of routes) {
    const segmentTotal = getRouteSteps(route.id).reduce((sum, step) => sum + Number.parseInt(step.distance, 10), 0);
    assert.equal(segmentTotal, route.distanceKm, `${route.id} route segment sum`);
  }
});

test('all three routes share the exact same origin and destination coordinates', () => {
  const expectedStart = `M${routeGeometry.start.x} ${routeGeometry.start.y}`;
  const expectedEnd = `${routeGeometry.destination.x} ${routeGeometry.destination.y}`;
  for (const route of routes) {
    const { points } = sampleCubicPath(route.path);
    assert.deepEqual(points[0], routeGeometry.start, `${route.id} origin`);
    assert.deepEqual(points.at(-1), routeGeometry.destination, `${route.id} destination`);
    assert.ok(route.path.startsWith(expectedStart), `${route.id} path start string`);
    assert.ok(route.path.endsWith(expectedEnd), `${route.id} path end string`);
  }
});

test('routes use separate but restrained urban corridors, not giant loops or parallel offsets', () => {
  const samples = routes.map((route) => sampleCubicPath(route.path).points);
  for (let i = 0; i < samples.length; i += 1) {
    for (let j = i + 1; j < samples.length; j += 1) {
      const maxSeparation = hausdorff(samples[i], samples[j]);
      const averageSeparation = meanNearestDistance(samples[i], samples[j]);
      assert.ok(maxSeparation > 35, `${routes[i].id} vs ${routes[j].id} should show a visible alternate corridor`);
      assert.ok(maxSeparation < 220, `${routes[i].id} vs ${routes[j].id} must not make a huge detour`);
      assert.ok(averageSeparation > 8, `${routes[i].id} vs ${routes[j].id} should not be identical`);
    }
  }
});

test('all three routes share the same bridge centerline and merge onto the same exit', () => {
  for (const route of routes) {
    assert.ok(route.path.includes(seaBridgeSegment), `${route.id} must use the exact bridge centerline`);
  }
  const bridgePoints = sampleCubicPath(`M690 678 ${seaBridgeSegment}`).points;
  assert.deepEqual(bridgePoints[0], { x: 690, y: 678 }, 'west bridge entrance');
  assert.deepEqual(bridgePoints.at(-1), { x: 895, y: 650 }, 'east bridge exit');
  assert.ok(routes.some((route) => route.usesSeaBridge), 'at least one route must identify the bridge option');
  assert.match(routes.find((route) => route.usesSeaBridge).detail, /跨海大桥/);
});

test('route curves have enough local bends to resemble road corridors', () => {
  for (const route of routes) {
    const { segmentCount } = sampleCubicPath(route.path);
    assert.ok(segmentCount >= 12, `${route.id} should be composed of multiple road-following curves`);
  }
});

test('all route geometry remains selectable and has a unique id', () => {
  assert.equal(routes.length, 3);
  assert.equal(new Set(routes.map((route) => route.id)).size, 3);
  assert.equal(getRoute('not-found').id, routes[0].id);
});

test('destination labels do not use the old county-seat wording', () => {
  const copy = `${mapConfig.destination}\n${routes.map((route) => route.steps.map((step) => step.title).join('\n')).join('\n')}`;
  assert.doesNotMatch(copy, /榕平县城/);
});
