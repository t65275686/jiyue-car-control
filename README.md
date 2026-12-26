# 极越车控 · 社区开源版

一个用 Java、Android WebView 和原生 JavaScript 开发的非官方车控界面项目。基于自用版 0.43.1 整理，默认用模拟车辆演示交互，无需账号。

**本仓库不连接真实车辆。** 开关、解锁、预约和桌面按钮只修改本机模拟状态。请勿把演示界面当作真实车辆状态或操作回执。

<p align="center">
  <img src="docs/home.png" width="285" alt="模拟车辆首页">
  <img src="docs/editor.png" width="285" alt="卡片编辑">
</p>

## 可以试什么

- 点击首页车锁，再次点击切换锁车和解锁。用同样的方法体验备车、后备箱和充电口。
- 滚到首页底部，选择「编辑首页」。长按拖动调整顺序，用加减号管理卡片。拖动右下角手柄时预览框吸附到四种尺寸，松手后才改变布局。
- 在舒适座舱调整方向盘加热。打开预约出行，分别为四个座位设置加热或通风，试试单次、每周和取消预约。模拟预约只保存数据，不会在指定时刻执行。
- 在 Android 桌面添加小组件。点击车图回到首页，点击 SIMO 打开助手界面，点击续航切换为电量。小组件需先打开一次应用初始化。

## 构建 Android 应用

准备 JDK 17 和 Android SDK Platform 34。用 Android Studio 打开仓库根目录，等待 Gradle 同步后运行 app。也可使用命令行。

Windows PowerShell

~~~powershell
.\gradlew.bat assembleDebug
~~~

macOS / Linux

~~~sh
./gradlew assembleDebug
~~~

生成文件位于 app/build/outputs/apk/debug/app-debug.apk。包名为 com.jiyue.cloud.demo。运行演示版无需网络权限，首次构建需要下载 Gradle 和 Android 构建工具。

## 浏览器预览与测试

在仓库根目录运行以下命令，打开 [本机预览](http://127.0.0.1:8000/)。

~~~sh
python -m http.server 8000 --bind 127.0.0.1 --directory app/src/main/assets
~~~

浏览器模式不包含 Android 桌面小组件。安装 Node.js 后可以运行离线界面测试，覆盖模拟车况、编辑器缩放和预约。已有 Chrome 时可用环境变量 CHROME 指定可执行文件路径并跳过浏览器下载。

~~~sh
npm install
npx playwright-core install chromium
npm test
~~~

## 源码导览

| 文件 | 作用 |
| --- | --- |
| [demo.js](app/src/main/assets/demo.js) | 模拟数据、车控状态和本地预约 |
| [dashboard.js](app/src/main/assets/dashboard.js) · [journey.js](app/src/main/assets/journey.js) | 首页网格、磁吸缩放、快捷操作和拖动动画 |
| [cabin.js](app/src/main/assets/cabin.js) · [simo.js](app/src/main/assets/simo.js) | 预约流程、语音指令分派和对话界面 |
| [CarWidget.java](app/src/main/java/com/jiyue/cloud/CarWidget.java) | Android 小组件和动态快捷方式 |
| [MainActivity.java](app/src/main/java/com/jiyue/cloud/MainActivity.java) · [OfflineAdapters.java](app/src/main/java/com/jiyue/cloud/OfflineAdapters.java) | WebView 容器、业务代码和禁用的专有接口 |
| [scene.js](app/src/main/assets/viewer/scene.js) | 车模渲染和配色逻辑，离线演示未加载该模块 |

## 公开范围

保留自研界面和业务代码。运行时只注册 DemoNative，提供演示初始化和小组件状态读写。实车登录、车辆通信、数字钥匙、遥控泊车、视频、地图服务和在线 AI 均未接入。部分页面仅用于阅读源码和查看布局。

仓库不含厂商应用、官方车模与图标、字体、语音素材、模型权重、厂商签名实现、证书、个人配置和自用安装包。车图使用简化的 SVG 示意图，部分素材位留空。三维渲染模块依赖独立的 Three.js 加载器与匹配的模型，未随演示版提供。

请不要在 Issue、截图或提交中附带车架号、车位和位置、登录会话、密钥或真实车控数据。

## 许可

自研代码使用 [MIT](LICENSE) 许可。Gradle Wrapper 属于 Gradle 项目，详见 [第三方说明](NOTICE.md)。极越、SIMO 等名称归各自权利人所有。本项目由社区独立开发，与厂商没有隶属关系。
