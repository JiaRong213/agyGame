# Cocos Creator 3.8.8 双端（抖音 + 微信）构建与提审指南

## 一、 一键构建与自动化验收（推荐）

本项目已配置纯 2D 引擎裁剪（[engine.json](settings/v2/packages/engine.json)）与道具自动图集（`assets/resources/textures/props/props.pac`），首包稳定控制在 **~3.0 MB（≤ 4 MB 红线）**。

```bash
# 一键重打微信小游戏 + 抖音小游戏 + Web 移动版，并自动执行微信 2.02+ 沙箱补丁
npm run build:all

# 执行全套三项自动验收（资产与包体断言 + 全 6 关玩法仿真 + 微信沙箱启动校验）
npm test
```

---

## 二、 在 Cocos Creator 3.8.8 中打开与正式发版

1. 启动 `D:\CocosCreator\CocosCreator-v3.8.8\CocosCreator.exe`，打开项目目录 `d:\小游戏-agy开发`。
2. 主场景为 [assets/Main.scene](assets/Main.scene)（已内置 `750×1334` 竖屏 `Fit Width` 与自建全套 UI 的 `MainSceneController`）。
3. **正式提审前填入真实 AppID（严禁硬编码写入 TypeScript 源码）**：
   * **微信小游戏**：在 Cocos「项目 → 构建发布 → 微信小游戏」面板填入微信公众平台申请的小游戏 `AppID`，勾选 `MD5 Cache` 构建后，运行 `node tests/patch_wechat_devtools.mjs`（若用高版本微信开发者工具本地调试）或直接用微信开发者工具上传审核。
   * **抖音小游戏**：在「构建发布 → 抖音小游戏」面板填入抖音开放平台小游戏 `AppID`，构建 `build/bytedance-mini-game` 后用抖音开发者工具扫码真机预览并提审。

---

## 三、 双端提审必检清单

- [x] **主包体积 ≤ 4 MB**：微信约 `3.0–3.2 MB`，抖音约 `3.0–3.2 MB`，零 Bullet/Spine WASM。
- [x] **合规开屏与适龄提示**：已内置 2 秒可跳过《健康游戏忠告》开屏 + 常驻可点击的 `CADPA 12+` 适龄提示与隐私说明弹窗。
- [x] **安全区与胶囊避让**：微信/抖音适配层已按 `750 / windowWidth` 换算设计像素，避免刘海屏与官方胶囊遮挡。
- [x] **切后台与来电静音**：已监听 `onHide`/`onShow` 及微信 `onAudioInterruptionBegin`/`End`，自动暂停游戏与静音。
- [x] **转发与录屏分享**：已启用微信右上角转发菜单与抖音异步 `GameRecorderManager` 录屏分享。
- [ ] **正式发布前人工事项**：完成微信/抖音小游戏 ICP 备案与软著/电子版权核验；在构建面板填入正式 AppID 与（可选）激励视频广告位 ID；手机真机实测 iOS + 安卓各 1 台后提审。
