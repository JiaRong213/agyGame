/**
 * 微信开发者工具（2.02+ WAGameSubContext）兼容性后处理脚本
 * 每次 Cocos 构建 wechatgame 后自动执行：
 * 1. 修复 Cocos 3.8.8 web-adapter.js 在微信独立上下文下的 window / document / 只读属性报错
 * 2. 修复 system.bundle.js 在沙箱下缺少 global 的报错
 * 3. 加固 game.js 启动全局变量与 devicePixelRatio 读取
 * 4. 写入干净的 project.config.json（关闭二次编译、锁定小游戏模式与游客测试号）
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const wxDir = path.join(root, 'build', 'wechatgame');

// 1. Patch web-adapter.js
const adapterPath = path.join(wxDir, 'web-adapter.js');
let adapter = fs.readFileSync(adapterPath, 'utf8');
const adapterOrig =
  'if("undefined"==typeof __devtoolssubcontext&&"devtools"===o){for(var c in r){var l=Object.getOwnPropertyDescriptor(i,c);l&&!0!==l.configurable||Object.defineProperty(window,c,{value:r[c]})}for(var s in r.document){var f=Object.getOwnPropertyDescriptor(i.document,s);f&&!0!==f.configurable||Object.defineProperty(i.document,s,{value:r.document[s]})}window.parent=window}else{for(var d in r)i[d]=r[d];i.window=r,(window=i).top=window.parent=window}';
const adapterSafe =
  'if("undefined"==typeof __devtoolssubcontext&&"devtools"===o&&"undefined"!=typeof window&&window&&i.document){for(var c in r){try{var l=Object.getOwnPropertyDescriptor(i,c);l&&!0!==l.configurable||Object.defineProperty(window,c,{value:r[c]})}catch(_e){}}for(var s in r.document){try{var f=Object.getOwnPropertyDescriptor(i.document,s);f&&!0!==f.configurable||Object.defineProperty(i.document,s,{value:r.document[s]})}catch(_e){}}try{window.parent=window}catch(_e){}}else{for(var d in r){try{i[d]=r[d]}catch(_e){}try{globalThis[d]=r[d]}catch(_e){}}try{i.window=r}catch(_e){}try{globalThis.window=r}catch(_e){}try{r.top=r.parent=r}catch(_e){}}';
if (adapter.includes(adapterOrig)) {
  adapter = adapter.replace(adapterOrig, adapterSafe);
  fs.writeFileSync(adapterPath, adapter, 'utf8');
  console.log('[PATCH] web-adapter.js OK');
}

// 2. Patch system.bundle.js（全量替换所有 self:global，优先落到 globalThis 以兼容 WAGameSubContext）
const sysPath = path.join(wxDir, 'src', 'system.bundle.js');
let sys = fs.readFileSync(sysPath, 'utf8');
sys = sys.replaceAll(
  'o=r?self:global',
  'o=r?self:("undefined"!=typeof globalThis?globalThis:("undefined"!=typeof global?global:GameGlobal))'
);
sys = sys.replaceAll(
  '("undefined"!=typeof self?self:global)',
  '("undefined"!=typeof self?self:("undefined"!=typeof globalThis?globalThis:("undefined"!=typeof global?global:GameGlobal)))'
);
fs.writeFileSync(sysPath, sys, 'utf8');
console.log('[PATCH] system.bundle.js OK');

// 3. Patch game.js
const gamePath = path.join(wxDir, 'game.js');
let gameJs = fs.readFileSync(gamePath, 'utf8');
if (!gameJs.includes('globalThis.global = globalThis')) {
  gameJs = gameJs.replace(
    'function __initApp () {  // init app',
    'function __initApp () {  // init app\ntry { if (typeof globalThis.global === "undefined") globalThis.global = globalThis; } catch (_e) {}\ntry { if (typeof globalThis.self === "undefined") globalThis.self = globalThis; } catch (_e) {}'
  );
}
gameJs = gameJs.replace(
  'if (canvas && window.devicePixelRatio >= 2)',
  'const _dpr = (typeof window !== "undefined" && window && window.devicePixelRatio) || info.devicePixelRatio || 1;\nif (canvas && _dpr >= 2)'
);
fs.writeFileSync(gamePath, gameJs, 'utf8');
console.log('[PATCH] game.js OK');

// 4. Write clean project.config.json
const cfgPath = path.join(wxDir, 'project.config.json');
const cfg = {
  description: '项目配置文件。',
  setting: {
    urlCheck: false,
    es6: false,
    enhance: false,
    postcss: false,
    minified: false,
    newFeature: false,
    useIsolateContext: false,
    checkInvalidKey: false,
    ignoreDevUnusedFiles: false,
  },
  compileType: 'game',
  libVersion: '3.6.6',
  appid: 'touristappid',
  projectname: 'teacher-is-behind-me',
  condition: {
    search: { current: -1, list: [] },
    conversation: { current: -1, list: [] },
    game: { currentL: -1, list: [], current: -1 },
    miniprogram: { current: -1, list: [] },
  },
};
fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');
console.log('[PATCH] project.config.json OK');
