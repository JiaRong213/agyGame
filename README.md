# 《老师就在我后面》

一款基于 **Cocos Creator 3.8.8 + TypeScript** 开发的 **9:16 竖屏（750×1334）** 2D 喜剧潜行清理小游戏，支持 **微信小游戏 / 抖音小游戏 / Web 移动版** 一套代码全端发布，首包严格控制在 **≤ 4 MB**（实测约 **3.0 MB**）。

## ✨ 核心特色

- **4 大共鸣宇宙 · 6 个高能现场**：校园早自习 / 物理课 / 晚自习火锅局 + 寝室宿管查橘猫电锅 + 职场老板背后秒切 Excel + 居家凌晨两点吹凉发烫手机塞枕下。
- **红警 3 秒极限停手 + 怀疑值博弈**：红警结束前必须松手装乖，刀尖舔血极限停手额外加分；首轮巡视未清高危将飙升怀疑值并标红预警、二轮未清必抓包，配合回马枪心理战与连招得分。
- **全桌实物无卡片交互 + 多态变身**：8 槽位防重叠布局与依赖链原地变身（亮屏→息屏、火锅盖→封盖盒、购物车→Excel 大屏、开黑→错题词典），拖拽防拇指遮挡上移 + 入区绿框吸附。
- **全套音频与喜剧演出**：24 个原生音效/配音/潜行循环 BGM，配合巡视者门窗探头滑出、镜头震屏、居中 3-2-1 脉冲倒计时、社死定格盖章与通关彩带。
- **双端提审合规就绪**：内置《健康游戏忠告》开屏、CADPA 12+ 适龄提示弹窗、全机型安全区与胶囊避让、切后台自动静音暂停，零强制弹窗广告。

## 🚀 快速开始

### 1. 一键构建三端发布包（需本机安装 Cocos Creator 3.8.8）

```bash
npm run build:all
```

自动完成道具 `sprite-frame` 合图检查、构建 `build/wechatgame`、`build/bytedance-mini-game`、`build/web-mobile`、打微信 2.02+ `WAGameSubContext` 沙箱兼容补丁并校验包体 ≤ 4 MB。

### 2. 运行全链路自动化验收

```bash
npm test
```

依次执行：
1. `tests/verify_slice.mjs`：源码安全（无硬编码 AppID/Secret）、24 音频、全宇宙美术、AutoAtlas、合规弹窗、2D 引擎裁剪与双端 ≤ 4 MB 包体断言；
2. `tests/test_gameplay_sim.mjs`：直接加载真实 TypeScript 核心逻辑仿真全 6 关防重叠、红警秒抓、怀疑值博弈、5 秒回溯与全通关存档；
3. `tests/verify_wechat_boot.mjs`：高仿真微信 2.02+ `WAGameSubContext` 沙箱启动零报错验证。

### 3. 双端开发者工具真机预览

- **微信开发者工具**：直接导入 `build/wechatgame`（详见 [COCOS_BUILD_GUIDE.md](COCOS_BUILD_GUIDE.md)）
- **抖音开发者工具**：直接导入 `build/bytedance-mini-game`
- **Web 浏览器预览**：对 `build/web-mobile` 启动任意静态服务（如 `python -m http.server 8788`）即可在手机竖屏视口试玩

## 📁 核心目录结构

```text
├── assets/
│   ├── Main.scene                     # 零配置自建主场景（挂 MainSceneController）
│   ├── resources/
│   │   ├── audio/                     # 24 个音效、中文配音与潜行 BGM（~455 KB）
│   │   └── textures/                  # 5 背景 + 4 AI 巡视者 + 3 双手 + 26 道具 + props.pac 合图
│   └── scripts/
│       ├── config/                    # Types.ts / LevelConfigs.ts（4 宇宙 6 关）
│       ├── core/                      # GameApp.ts / SaveManager.ts / AudioManager.ts / EventBus.ts
│       ├── gameplay/                  # TeacherFSM.ts / LevelController.ts
│       ├── platform/                  # Wechat / Douyin / Web 适配层与 PlatformFactory
│       └── cocos/                     # MainSceneController.ts 及辅助组件
├── settings/v2/packages/engine.json   # 纯 2D 引擎模块裁剪配置（无 3D/Bullet/Spine）
├── tests/                             # 一键构建、微信补丁、美术/音频生成、玩法仿真与验收脚本
├── design.md                          # 游戏设计文档
├── assets_guide.md                    # 美术与音频规范
└── COCOS_BUILD_GUIDE.md               # Cocos 3.8.8 双端打包与提审指南
```
