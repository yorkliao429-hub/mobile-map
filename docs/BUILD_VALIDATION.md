# Android 构建与验证说明

- `npm run verify` 检查 Web 资源、路线逻辑、地图资源、离线引用与 Android 图标。
- `npm run android:prepare` 生成或同步 Capacitor Android 工程，并清理不需要的网络权限。
- Android Debug APK 由 `android/app/build/outputs/apk/debug/app-debug.apk` 输出。

**注意：** `npm run verify` 是静态资源与逻辑检查，不等同于 Gradle 原生 APK 编译成功。APK 必须在配置好 Android SDK、JDK 的环境中执行 `cd android && ./gradlew assembleDebug`，或通过 GitHub Actions 编译。
