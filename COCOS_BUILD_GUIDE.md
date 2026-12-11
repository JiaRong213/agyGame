# Cocos Creator 3.8.8 双端（抖音 + 微信）打开与打包指南

## 一、 用 Cocos Creator 3.8.8 打开本项目
1. 双击启动主程序：`D:\CocosCreator\CocosCreator-v3.8.8\CocosCreator.exe`。
2. 在启动界面选择 **「打开项目」**，选中目录：`d:\小游戏-agy开发`。
3. 打开后在「资源管理器」中可以看到：
   * `assets/scripts/config/`：4 大宇宙 6 关数据表（`LevelConfigs.ts`）与类型定义；
   * `assets/scripts/gameplay/`：老师状态机（`TeacherFSM.ts`）与关卡主控（`LevelController.ts`）；
   * `assets/scripts/platform/`：抖音（`tt.*`）、微信（`wx.*`）、Web 自动路由适配层；
   * `assets/scripts/cocos/`：可直接挂载到场景的 4 个组件（`MainSceneController`、`InteractablePropNode`、`RadarHudView`、`HandsPoseController`）；
   * `assets/resources/textures/`：已归档的 3 张核心正式图（后续按 `assets_guide.md` 补齐即可）。

---

## 二、 搭建主场景 `Main.scene`（5 分钟）
1. 在 `assets/scenes/` 右键 → 新建场景 `Main.scene`（工程已默认配置 `750×1334` 竖屏 `Fit Width`）。
2. 在 `Canvas` 下新建 4 个节点层：
   * `BgSprite`：拖入 `bg_campus_day.jpg`（铺满 750×1660 防全面屏露边）；
   * `DeskRoot`：放入 6 个道具节点，每个节点挂载 `InteractablePropNode`（填好 `itemId`、`gesture` 和对应的 `dropZoneNode`）；
   * `HandsRoot`：挂载 `HandsPoseController` 放在底部；
   * `HudRoot`：左上角放进度/倒计时 Label，右上角放 `RadarHudView`（自动避让抖音/微信胶囊）。
3. 将 `MainSceneController` 挂载到 `Canvas`，把上述节点拖进属性检查器对应槽位，点击顶部 **▶ 预览** 即可在浏览器运行。

---

## 三、 一套代码构建双平台小游戏

### 1. 导出「抖音小游戏」
1. 顶部菜单：**项目 → 构建发布 → 新建构建任务**；
2. 发布平台选择 **抖音小游戏（ByteDance Mini Game）**；
3. 勾选 **MD5 Cache**，勾选主包压缩，填入你在抖音开放平台申请的测试 `AppID`（**不要写进 TypeScript 源码**）；
4. 点击 **构建** → 用 **抖音开发者工具** 打开生成的 `build/bytedance-mini-game` 目录，手机扫码真机预览。

### 2. 导出「微信小游戏」
1. 同样的构建发布面板，**新建构建任务**，发布平台选择 **微信小游戏（WeChat Mini Game）**；
2. 填入微信公众平台申请的测试 `AppID`；
3. 点击 **构建** → 用 **微信开发者工具** 打开生成的 `build/wechatgame` 目录，手机扫码真机预览。

> **双端真机首测 4 项必检**：主包体积 ≤ 4 MB、右上角预警仪不被胶囊遮挡、切后台自动暂停静音、中低端安卓机帧率 ≥ 30fps（目标 60fps）。
