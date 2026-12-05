/**
 * 榕平县影视地图 V8 路线配置。
 * 三条路线采用同一组起终点，并在榕江湾的同一座跨江桥上汇合；
 * 中段分别走西侧城区、中央快速路、东侧连接线，差异来自道路走廊而非简单平移。
 * 全部数据均为虚构影视设定，不用于真实驾驶。
 */
export const mapConfig = Object.freeze({
  appName: '榕平地图',
  origin: '房车营地',
  destination: '榕平县',
  regionLabel: '榕平县 · 区域道路图',
  disclaimer: '影视模拟路线 · 非真实道路导航'
});

// 坐标系与 AI 底图完全一致：1122 × 1402。
export const routeGeometry = Object.freeze({
  start: Object.freeze({ x: 420, y: 1270 }),
  destination: Object.freeze({ x: 940, y: 160 })
});

// 榕江湾主桥中心线：西岸 (690,678) → 东岸 (895,650)。
// 三条路线都在相同桥面汇合，避免任何一条路线漂到水面或桥侧。
export const seaBridgeSegment = 'C735 672 780 666 825 660 C855 656 878 653 895 650';

const sharedApproach = 'M420 1270 C442 1242 456 1210 458 1177';
const sharedBridgeExit = 'C920 635 930 610 932 580 C934 550 938 520 944 490 C950 460 954 430 956 400 C958 370 958 340 954 310 C950 280 946 250 943 220 C940 195 940 175 940 160';

// 中央主线：经过中部城区互通，沿横向快速路上桥，曲线随路网自然收放。
const recommendedPath = `${sharedApproach} C460 1145 450 1115 455 1082 C460 1049 480 1018 480 984 C480 950 462 918 465 885 C468 852 490 822 505 790 C520 758 535 728 560 700 C590 680 635 678 690 678 ${seaBridgeSegment} ${sharedBridgeExit}`;

// 西侧备选：绕开城区西侧几个互通，再回到同一桥头；不是整段大圆弧。
const westernRoutePath = `${sharedApproach} C430 1150 405 1120 395 1085 C385 1050 392 1015 410 980 C428 945 450 912 455 878 C460 844 447 810 455 778 C463 746 485 720 510 700 C545 680 610 678 690 678 ${seaBridgeSegment} ${sharedBridgeExit}`;

// 东侧备选：沿东侧快速连接线走一段，再通过匝道接回桥头；只做适度绕行。
const easternRoutePath = `${sharedApproach} C490 1160 525 1140 555 1110 C585 1080 605 1045 610 1008 C615 971 602 936 592 902 C582 868 585 835 602 804 C619 773 645 748 660 720 C675 700 680 688 690 678 ${seaBridgeSegment} ${sharedBridgeExit}`;

export const routes = Object.freeze([
  Object.freeze({
    id: 'recommended',
    label: '推荐',
    time: '3小时32分',
    distanceKm: 286,
    toll: '¥137',
    roadType: '全程高速',
    detail: 'S28 榕临高速 · 中部互通接线 · 经南湾跨海大桥',
    service: '沿途3个服务区，2个可加油',
    highway: 'S28',
    mapLabel: 'S28 榕临高速',
    path: recommendedPath,
    usesSeaBridge: true,
    steps: Object.freeze([
      { symbol: '↗', title: '驶入 S28 榕临高速', subtitle: '沿主线向北行驶，前方进入快速路互通', distance: '12 公里' },
      { symbol: '↑', title: '沿 S28 榕临高速直行', subtitle: '经过中部城区互通，保持主线行驶', distance: '214 公里' },
      { symbol: '↘', title: '经南湾跨海大桥驶入 G318 连接线', subtitle: '沿桥面主线通过榕江湾，接入榕平连接线', distance: '48 公里' },
      { symbol: '⌂', title: '沿榕安大道驶入榕平县', subtitle: '继续行驶，抵达榕平县区域', distance: '12 公里' }
    ])
  }),
  Object.freeze({
    id: 'national',
    label: '东侧备选',
    time: '3小时47分',
    distanceKm: 301,
    toll: '¥146',
    roadType: '东侧快速路 + 跨海大桥',
    detail: '经东侧快速连接线 · 适度绕行 · 汇入南湾跨海大桥',
    service: '沿途2个服务区，经过南湾跨海大桥',
    highway: 'S29',
    mapLabel: 'S29 东侧快速路',
    path: easternRoutePath,
    usesSeaBridge: true,
    steps: Object.freeze([
      { symbol: '↗', title: '驶入 S29 东侧快速连接线', subtitle: '沿东侧快速路行驶，经过南湾片区', distance: '22 公里' },
      { symbol: '↑', title: '沿东侧快速连接线继续行驶', subtitle: '经过南川市外围道路，保持主线方向', distance: '198 公里' },
      { symbol: '↙', title: '经南湾跨海大桥接入 G318', subtitle: '沿桥面主线通过榕江湾，转入榕平连接线', distance: '62 公里' },
      { symbol: '⌂', title: '到达榕平县', subtitle: '沿榕安大道驶入目的地', distance: '19 公里' }
    ])
  }),
  Object.freeze({
    id: 'balanced',
    label: '西侧备选',
    time: '4小时10分',
    distanceKm: 312,
    toll: '¥122',
    roadType: '西侧环线 + 跨海大桥',
    detail: '经西侧城区环线绕行 · 汇入同一跨海大桥 · 城区路段较多',
    service: '沿途4个停车点，2处加油站',
    highway: 'G318',
    mapLabel: 'G318 西侧环线',
    path: westernRoutePath,
    usesSeaBridge: true,
    steps: Object.freeze([
      { symbol: '↖', title: '驶入 G318 西侧环线', subtitle: '沿西侧城区快速路行驶，避开中部互通', distance: '20 公里' },
      { symbol: '↑', title: '沿 G318 西侧环线继续行驶', subtitle: '经过石桥镇、清源县外围道路', distance: '205 公里' },
      { symbol: '↗', title: '汇入南湾跨海大桥', subtitle: '沿桥面主线通过榕江湾，接入榕平连接线', distance: '62 公里' },
      { symbol: '⌂', title: '驶入榕平县区域道路', subtitle: '沿榕安大道抵达目的地', distance: '25 公里' }
    ])
  })

]);

export function getRouteSteps(routeId = 'recommended') {
  return routes.find((route) => route.id === routeId)?.steps ?? routes[0].steps;
}

export function getRoute(routeId = 'recommended') {
  return routes.find((route) => route.id === routeId) ?? routes[0];
}
