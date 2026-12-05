# 榕平地图 V8.2 · Android 专用版

本项目是根据剧本制作的离线影视地图 App，使用 AI 生成地图底图、HTML/CSS/JavaScript UI、SVG 路线与地名叠加，并通过 Capacitor 8 封装为 **Android 原生应用**。

> **重要边界：** 榕平县、房车营地和路线均为影视虚构设定。AI 图片不是测绘数据；路线、道路编号、地名和 POI 是代码绘制的剧情标注。286 公里等数据仅用于画面表现，不可用于真实驾驶或道路安全决策。

## 项目内容

- `src/assets/rongping-map-ai.png`：本地 AI 地图底图。
- `src/index.html`：地图 SVG 图层、中文地名、道路编号、服务区、收费站和起终点。
- `src/route-data.js`：三条路线几何、里程、时间、费用及导航分段。
- `src/app.js`：路线切换、搜索、起终点交换、路线详情和模拟导航交互。
- `src/styles.css`：手机 UI、地图控件和路线面板。
- `resources/icons/android/`：Android 各密度及自适应启动图标。
- `.github/workflows/android-debug.yml`：GitHub Actions 自动构建 Debug APK。

## 当前剧情设定

- 起点：**房车营地**
- 目的地：**榕平县**
- 推荐路线：286 公里，预计 3 小时 32 分，剧情通行费 ¥137。
- 备选路线：西侧环线 312 公里 / 4 小时 10 分 / ¥122；东侧快速路 301 公里 / 3 小时 47 分 / ¥146。

所有里程、时间、收费和道路名称均为虚构剧情数据。

## 环境要求

- Node.js 22.x、npm 10.x
- JDK 21
- Android Studio 与 Android SDK 36
- Capacitor 8 Android 工程支持 API 24+，具体构建工具以 Android Studio / SDK Manager 安装版本为准。

官方 Android 文档：
- https://capacitorjs.com/docs/v8/android
- https://capacitorjs.com/docs/v8/getting-started/environment-setup

## Capacitor 配置

项目使用 `capacitor.config.json`（纯 JSON），不需要额外安装 TypeScript。界面不再绘制模拟状态栏或模拟底部手势条。Android 准备脚本会修改 MainActivity，通过 WindowInsetsCompat 将真实状态栏、系统导航栏和屏幕缺口 Insets 应用到 WebView 容器，防止顶部路线输入栏侵入状态栏；底部系统手势条由 Android 原生显示，路线面板按内容自适应，地图占满剩余 WebView 高度。`npm run android:prepare` 会在调用 Capacitor CLI 前自动删除仓库中残留的旧 `capacitor.config.ts`，并验证 JSON 配置。

## 本地构建 Debug APK

```bash
npm install
npm run verify
npm run android:prepare
cd android
./gradlew assembleDebug
```

Windows PowerShell：

```powershell
npm install
npm run verify
npm run android:prepare
cd android
.\gradlew.bat assembleDebug
```

APK 输出路径：

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

安装到连接的 Android 手机：

```bash
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

## GitHub Actions 自动构建

1. 将本项目根目录内的所有文件上传到 GitHub 仓库根目录。
2. 确保仓库默认分支为 `main` 或 `master`，并在仓库设置中启用 Actions。
3. 工作流使用 `android-actions/setup-android@v4`，并显式设置 `packages: platform-tools`，避免请求已被 Google 移除的旧 `tools` SDK 包。
4. 推送到 `main` / `master`、提交 Pull Request，或在 Actions 页面手动运行 `Android Debug APK`。
5. 构建成功后，在 Workflow Run 的 Artifacts 下载 `rongping-map-debug-apk`，其中包含 `app-debug.apk`。

每次更新代码后：

```bash
git add .
git commit -m "Update Rongping map"
git push origin main
```

GitHub Actions 会自动触发 Android Debug APK 构建。

## 修改地图内容

| 内容 | 文件 |
|---|---|
| 底图图片 | `src/assets/rongping-map-ai.png` |
| 城市、县镇和区域名称 | `src/index.html` 的 `.map-labels` SVG 分组 |
| 道路编号 | `src/index.html` 的 `.road-shields` SVG 分组 |
| 服务区、收费站和停车 POI | `src/index.html` 的 `.poi-labels` SVG 分组 |
| 路线形状、距离、时间和费用 | `src/route-data.js` |
| 导航分段提示 | `src/route-data.js` 各路线的 `steps` |
| UI 颜色和布局 | `src/styles.css` |
| 路线切换与模拟导航 | `src/app.js` |

## 离线运行说明

地图图片、字体回退、图标、HTML/CSS/JS 全部使用本地资源；CSP 禁止外部连接。Android Manifest 由准备脚本添加移除规则，禁止应用声明 `INTERNET` 与 `ACCESS_NETWORK_STATE` 权限。

首次构建仍需联网下载 npm、Gradle 和 Android SDK 构建依赖；安装完成后，地图界面和模拟导航不依赖网站服务器、CDN 或 VPN。

## 离线验收

- [ ] 开启飞行模式后冷启动，确认地图、中文标注和路线卡片正常显示。
- [ ] 切换三条路线，确认高亮路径、里程、时间、费用和服务区信息同步变化。
- [ ] 交换起点和终点，确认输入栏与地图标签同步。
- [ ] 打开路线详情、启动模拟导航，逐段切换提示并退出。
- [ ] 测试地图工具、路线卡片横向滚动、不同手机尺寸和安全区。
- [ ] 检查 APK 最终 Manifest 不含 `INTERNET` / `ACCESS_NETWORK_STATE` 权限。

## 项目限制

- AI 地图底图是视觉素材，不是真实测绘底图，不包含真实坐标、道路拓扑或实时交通数据。
- 本项目是影视道具 / 离线交互演示，不读取 GPS，不进行实时路线规划。
- 如果要升级为真实导航，必须使用合规授权的地图数据和路由引擎，并补充真实坐标、定位权限与隐私合规设计。
