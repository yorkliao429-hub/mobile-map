import { mapConfig, routes, getRoute, getRouteSteps, routeGeometry } from './route-data.js';

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));

let selectedRouteId = routes[0].id;
let currentStep = 0;
let zoom = 1;
let reversed = false;
let originName = mapConfig.origin;
let destinationName = mapConfig.destination;
let searchTarget = 'destination';
let toastTimer = null;

const searchModal = $('#searchModal');
const routeModal = $('#routeModal');
const navigationView = $('#navigationView');
const searchInput = $('#placeSearch');
const suggestionList = $('#suggestionList');
const mapCanvas = $('#mapCanvas');
const mapStage = $('#mapStage');
const toast = $('#toast');

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('visible'), 2100);
}

function openModal(modal) {
  modal.hidden = false;
  document.body.style.overflow = 'hidden';
}

function closeModal(modal) {
  modal.hidden = true;
  if (searchModal.hidden && routeModal.hidden) document.body.style.overflow = '';
}

function reverseCubicPath(path) {
  const tokens = path.match(/[MC]|-?\d+(?:\.\d+)?/g) ?? [];
  if (tokens[0] !== 'M') return path;
  let index = 1;
  const start = { x: Number(tokens[index++]), y: Number(tokens[index++]) };
  let cursor = start;
  const segments = [];
  while (index < tokens.length) {
    if (tokens[index++] !== 'C') return path;
    const c1 = { x: Number(tokens[index++]), y: Number(tokens[index++]) };
    const c2 = { x: Number(tokens[index++]), y: Number(tokens[index++]) };
    const end = { x: Number(tokens[index++]), y: Number(tokens[index++]) };
    segments.push({ start: cursor, c1, c2, end });
    cursor = end;
  }
  let reversedPath = `M${cursor.x} ${cursor.y}`;
  for (const segment of [...segments].reverse()) {
    reversedPath += ` C${segment.c2.x} ${segment.c2.y} ${segment.c1.x} ${segment.c1.y} ${segment.start.x} ${segment.start.y}`;
  }
  return reversedPath;
}

function routePath(route) {
  return reversed ? reverseCubicPath(route.path) : route.path;
}

function currentRoute() {
  return getRoute(selectedRouteId);
}

function updateEndpoints() {
  $('#originText').textContent = originName;
  $('#destinationText').textContent = destinationName;
  $('#detailOriginName').textContent = originName;
  $('#routeTitle').textContent = `${originName} → ${destinationName}`;
  $('#routeDestination').textContent = destinationName;
  $('#guidanceDestination').textContent = destinationName;
  $('#originMapLabel').textContent = originName;
  $('#destinationMapLabel').textContent = destinationName;
}

function updateRouteGeometry() {
  const route = currentRoute();
  const d = routePath(route);
  for (const selector of ['#routeHalo', '#routeMain', '#routeCenterline', '#navRouteHalo', '#navRouteMain', '#routeNamePath']) {
    const element = $(selector);
    if (element) element.setAttribute('d', d);
  }
  const alternatives = routes.filter((item) => item.id !== selectedRouteId);
  const lightRoute = alternatives[0] ?? routes[1];
  const paleRoute = alternatives[1] ?? routes[2];
  const lightPath = reversed ? reverseCubicPath(lightRoute.path) : lightRoute.path;
  const palePath = reversed ? reverseCubicPath(paleRoute.path) : paleRoute.path;
  for (const selector of ['#alternateRouteBlueHalo', '#alternateRouteBlue']) {
    $(selector).setAttribute('d', lightPath);
  }
  for (const selector of ['#alternateRouteOrangeHalo', '#alternateRouteOrange']) {
    $(selector).setAttribute('d', palePath);
  }
  const start = reversed ? routeGeometry.destination : routeGeometry.start;
  const destination = reversed ? routeGeometry.start : routeGeometry.destination;
  $('#originMarker').setAttribute('transform', `translate(${start.x} ${start.y})`);
  $('#destinationMarker').setAttribute('transform', `translate(${destination.x} ${destination.y})`);
  $('#navDestinationMarker').setAttribute('transform', `translate(${destination.x} ${destination.y})`);
  const originLabelX = start.x > 800 ? start.x - 210 : start.x + 30;
  const destinationLabelX = destination.x > 800 ? destination.x - 190 : destination.x + 30;
  $('#originEndpointLabel').setAttribute('transform', `translate(${originLabelX} ${start.y - 55})`);
  $('#destinationEndpointLabel').setAttribute('transform', `translate(${destinationLabelX} ${destination.y - 48})`);
}

function updateRouteSummary() {
  const route = currentRoute();
  $('#mapDistance').textContent = `${route.distanceKm}公里`;
  $('#routeNameText').textContent = route.mapLabel;
  $('#mapDuration').textContent = `约${route.time}`;
  $('#briefLabel').textContent = `路线${routes.findIndex((item) => item.id === route.id) + 1}：`;
  $('#briefText').textContent = route.detail;
  $('#serviceInfo').textContent = route.service;
  $('#detailDistance').innerHTML = `${route.distanceKm}<span>公里</span>`;
  $('#detailDuration').textContent = route.time;
  $('#detailToll').textContent = route.toll;
  $('#navRemaining').textContent = route.distanceKm;
  $('#navFullRoute').textContent = `${route.distanceKm} 公里 · ${route.time}`;
  $('#routeCards').querySelectorAll('[data-route]').forEach((card) => {
    const active = card.dataset.route === route.id;
    card.classList.toggle('selected', active);
    card.setAttribute('aria-pressed', String(active));
  });
  updateRouteGeometry();
}

function setRoute(routeId) {
  if (!routes.some((route) => route.id === routeId)) return;
  selectedRouteId = routeId;
  updateRouteSummary();
  if (!navigationView.hidden) {
    currentStep = 0;
    renderStep();
  }
}

function renderSuggestions(query = '') {
  const places = [
    { name: '榕平县', note: '目的地 · 县域中心', icon: '终', kind: 'destination' },
    { name: '房车营地', note: '出发地 · 南湾片区', icon: '起', kind: 'origin' },
    { name: '石桥镇', note: '沿途城镇 · 榕平县方向', icon: '镇', kind: 'place' },
    { name: '青岚服务区', note: '高速服务区 · 可停车加油', icon: 'P', kind: 'place' },
    { name: 'S28 榕临高速', note: '高速公路 · 推荐路线', icon: 'S', kind: 'road' },
    { name: 'G318 榕平连接线', note: '连接道路 · 进入榕平县', icon: 'G', kind: 'road' }
  ];
  const normalized = query.trim().replace(/\s/g, '').toLowerCase();
  const matches = places.filter((place) => !normalized || place.name.replace(/\s/g, '').toLowerCase().includes(normalized));
  suggestionList.replaceChildren();
  if (!matches.length) {
    const empty = document.createElement('p');
    empty.className = 'modal-footnote';
    empty.textContent = '未找到匹配地点。试试“榕平县”“房车营地”或“S28”。';
    suggestionList.append(empty);
    return;
  }
  for (const place of matches) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'suggestion-item';
    const icon = document.createElement('span');
    icon.className = `suggestion-icon ${place.kind === 'origin' ? 'origin' : ''}`;
    icon.textContent = place.icon;
    const copy = document.createElement('span');
    copy.className = 'suggestion-copy';
    const strong = document.createElement('strong');
    strong.textContent = place.name;
    const small = document.createElement('small');
    small.textContent = place.note;
    copy.append(strong, small);
    const arrow = document.createElement('span');
    arrow.className = 'suggestion-arrow';
    arrow.textContent = '›';
    button.append(icon, copy, arrow);
    button.addEventListener('click', () => {
      if (place.kind === 'origin' && searchTarget === 'origin') {
        originName = place.name;
        updateEndpoints();
        showToast(`起点已设为${place.name}`);
      } else if (place.kind === 'destination' && searchTarget === 'destination') {
        destinationName = place.name;
        updateEndpoints();
        showToast(`目的地已设为${place.name}`);
      } else {
        showToast(`已添加途经点：${place.name}`);
      }
      closeModal(searchModal);
    });
    suggestionList.append(button);
  }
}

function openSearch(target = 'destination') {
  searchTarget = target;
  searchInput.value = target === 'origin' ? originName : destinationName;
  $('#searchTitle').textContent = target === 'waypoint' ? '搜索地点或添加途经点' : target === 'origin' ? '设置出发地' : '设置目的地';
  renderSuggestions(searchInput.value);
  openModal(searchModal);
  window.setTimeout(() => searchInput.focus(), 80);
}

function renderRouteDetails() {
  const container = $('#detailSteps');
  container.replaceChildren();
  for (const step of getRouteSteps(selectedRouteId)) {
    const item = document.createElement('div');
    item.className = 'detail-step';
    const symbol = document.createElement('span');
    symbol.className = 'detail-step-symbol';
    symbol.textContent = step.symbol;
    const copy = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = step.title;
    const note = document.createElement('small');
    note.textContent = `${step.distance} · ${step.subtitle}`;
    copy.append(title, note);
    item.append(symbol, copy);
    container.append(item);
  }
}

function openRouteDetails() {
  updateEndpoints();
  renderRouteDetails();
  openModal(routeModal);
}

function startNavigation() {
  closeModal(routeModal);
  closeModal(searchModal);
  currentStep = 0;
  renderStep();
  navigationView.hidden = false;
  showToast('已进入模拟导航');
}

function renderStep() {
  const steps = getRouteSteps(selectedRouteId);
  const step = steps[currentStep];
  $('#turnSymbol').textContent = step.symbol;
  $('#guidanceText').textContent = step.title;
  $('#guidanceTextBottom').textContent = step.title;
  $('#guidanceSub').textContent = step.subtitle;
  $('#guidanceSubBottom').textContent = step.subtitle;
  $('#navDistance').textContent = `前方 ${step.distance}`;
  $('#stepCounter').textContent = `${currentStep + 1} / ${steps.length}`;
}

function endNavigation() {
  navigationView.hidden = true;
  showToast('已返回路线规划');
}

function setZoom(nextZoom) {
  zoom = Math.min(1.35, Math.max(.92, nextZoom));
  mapCanvas.style.transform = `scale(${zoom})`;
}

$('#openSearch').addEventListener('click', () => openSearch('waypoint'));
$('#editOrigin').addEventListener('click', () => openSearch('origin'));
$('#editDestination').addEventListener('click', () => openSearch('destination'));
$('#swapRoute').addEventListener('click', () => {
  reversed = !reversed;
  [originName, destinationName] = [destinationName, originName];
  updateEndpoints();
  updateRouteGeometry();
  showToast('已交换起点和终点');
});
$('#backToMap').addEventListener('click', () => showToast('当前已在路线规划页面'));
$('#showRoute').addEventListener('click', openRouteDetails);
$('#startNavigation').addEventListener('click', startNavigation);
$('#startFromDetails').addEventListener('click', startNavigation);
$('#exitNavigation').addEventListener('click', endNavigation);
$('#endNavigation').addEventListener('click', endNavigation);
$('#nextStep').addEventListener('click', () => {
  const steps = getRouteSteps(selectedRouteId);
  if (currentStep < steps.length - 1) {
    currentStep += 1;
    renderStep();
    showToast('导航提示已更新');
  } else {
    showToast(`已到达${destinationName}（剧情模拟）`);
  }
});

$('#routeCards').addEventListener('click', (event) => {
  const card = event.target.closest('[data-route]');
  if (card) setRoute(card.dataset.route);
});
searchInput.addEventListener('input', (event) => renderSuggestions(event.target.value));
$('#refreshMap').addEventListener('click', () => {
  setZoom(1);
  showToast('已显示完整路线');
});
$('#mapRecommend').addEventListener('click', () => {
  setRoute('recommended');
  showToast('已切换到推荐路线');
});
$('#voiceSearch').addEventListener('click', () => showToast('语音搜索为界面演示，未启用麦克风')); 
$$('.map-tool').forEach((button) => button.addEventListener('click', () => showToast(`${button.dataset.tool}图层为剧情模拟数据`)));
$$('.mode-tab').forEach((button) => button.addEventListener('click', () => {
  if (button.dataset.mode !== 'drive') {
    showToast('当前剧情版本仅提供驾车路线');
    return;
  }
  $$('.mode-tab').forEach((tab) => tab.classList.toggle('active', tab === button));
}));
$('#etaButton').addEventListener('click', () => showToast(`预计${currentRoute().time}到达榕平县`));
$('#parkingButton').addEventListener('click', () => showToast('榕平县终点停车场为剧情标注'));
$('#moreButton').addEventListener('click', () => showToast('更多路线服务已收录在离线演示中'));

$$('[data-close]').forEach((button) => button.addEventListener('click', () => closeModal(document.getElementById(button.dataset.close))));
[searchModal, routeModal].forEach((modal) => modal.addEventListener('click', (event) => {
  if (event.target === modal) closeModal(modal);
}));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    closeModal(searchModal);
    closeModal(routeModal);
    if (!navigationView.hidden) endNavigation();
  }
});

// 所有界面、地图和路线资源均随安装包本地提供；不请求网络、不读取 GPS。
updateEndpoints();
updateRouteSummary();
renderSuggestions(destinationName);
