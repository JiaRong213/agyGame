# 《老师就在我后面》

一款基于 **Cocos Creator 3.8.8 + TypeScript** 开发的 **9:16 竖屏（750×1334）** 2D 校园潜行清理小游戏，支持 **Web 浏览器原型预览** 与 **抖音小游戏 / 微信小游戏** 一套代码双端发布。

<!-- 建议后续补充一张游戏实机截图或 GIF 动图 -->
<!-- ![游戏演示](assets/screenshot.png) -->

## ✨ 游戏特色

- **紧张刺激的停手博弈**：以第一人称视角坐在课桌前，趁安全期清理手机、漫画、耳机、自热火锅、纸条等摸鱼证据，在老师巡视前松手装乖。
- **双模预警提示**：右上角常驻预警仪（安全期 / 黄警期 / 红警 3 秒倒计时），兼顾视觉形状颜色动效与音频提示。
- **分级暴露判定**：区分强暴露态、弱暴露态与完美伪装态，平衡紧张感与容错体验。
- **一套代码多端适配**：内置平台自动路由适配层，同时支持 Web 浏览器、抖音小游戏与微信小游戏。

## 🕹️ 操作方式

游戏采用竖屏直觉手势操作：

| 手势 | 用途示例 |
|---|---|
| **点击（Tap）** | 关闭手机屏幕、合上盖子、翻开课本、塞入纸条 |
| **拖拽（Drag & Drop）** | 将漫画、耳机、零食等拖入桌洞或书包 |
| **长按（Hold）** | 扇散白烟、静音拉链、涂改草稿纸（红警倒计时结束前必须松手） |
| **滑动（Swipe）** | 划开书包拉链、推紧桌洞、抚平课本 |

## 🚀 快速开始

### 1. 克隆仓库

```bash
git clone https://github.com/JiaRong213/agyGame.git
cd agyGame
```

### 2. 运行 Web 原型

可直接用浏览器打开 `web-prototype/index.html` 体验基础玩法原型（如涉及本地资源加载，建议使用任意静态文件服务器启动预览）。

### 3. 使用 Cocos Creator 打开与构建

1. 安装并使用 **Cocos Creator 3.8.8** 打开本仓库根目录。
2. 打开 `assets/Main.scene`，点击编辑器顶部 **▶ 预览** 即可在浏览器运行调试。
3. 如需导出**抖音小游戏**或**微信小游戏**，请参考 [COCOS_BUILD_GUIDE.md](COCOS_BUILD_GUIDE.md)。

### 4. 运行校验脚本

```bash
npm test
```

（对应执行 `node tests/verify_slice.mjs`）

## 🛠️ 技术栈

- **游戏引擎**：Cocos Creator 3.8.8
- **开发语言**：TypeScript
- **目标平台**：Web 原型 / 抖音小游戏（`tt.*`）/ 微信小游戏（`wx.*`）

## 📁 目录结构

```text
├── assets/
│   ├── Main.scene / scene.scene   # 游戏主场景
│   ├── resources/textures/        # 美术贴图资源
│   └── scripts/
│       ├── config/                # 关卡配置与类型定义（LevelConfigs.ts 等）
│       ├── gameplay/              # 核心玩法（TeacherFSM.ts、LevelController.ts 等）
│       ├── platform/              # 抖音 / 微信 / Web 平台适配层
│       └── cocos/                 # 场景挂载组件（MainSceneController、RadarHudView 等）
├── web-prototype/                 # 浏览器可运行原型
├── tests/                         # 切片校验与构建辅助脚本
├── design.md                      # 详细游戏设计文档
├── COCOS_BUILD_GUIDE.md           # Cocos 打开与双端打包指南
├── assets_guide.md                # 美术资源规范与清单
└── package.json
```

## 📚 相关文档

- 游戏设计文档：[design.md](design.md)
- 双端打包指南：[COCOS_BUILD_GUIDE.md](COCOS_BUILD_GUIDE.md)
- 美术资源说明：[assets_guide.md](assets_guide.md)
