/**
 * 高仿真微信 WAGameSubContext 沙箱启动自测脚本
 * 复现微信开发者工具 2.02+ 的苛刻环境：
 * - platform === 'devtools'
 * - window / global / self / document 初始未定义
 * - GameGlobal.navigator 为只读 getter
 * 验证 web-adapter.js -> polyfills.bundle.js -> system.bundle.js 能否零报错走通。
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const wxDir = path.join(root, 'build', 'wechatgame');

const mockCanvas = {
  width: 390,
  height: 844,
  style: {},
  addEventListener() {},
  removeEventListener() {},
  getContext() { return {}; },
};

const gameGlobal = {};
Object.defineProperty(gameGlobal, 'navigator', {
  get() { return { userAgent: 'wechatdevtools' }; },
  configurable: false,
  enumerable: true,
});

const wxMock = {
  getSystemInfoSync() {
    return { platform: 'devtools', screenWidth: 390, screenHeight: 844, windowWidth: 390, windowHeight: 844, pixelRatio: 2, devicePixelRatio: 2, system: 'iOS 15.0', SDKVersion: '3.6.6', language: 'zh_CN' };
  },
  getPerformance() { return { now: () => Date.now() }; },
  createCanvas() { return { ...mockCanvas }; },
  createImage() { return { constructor: function Image() {} }; },
  onTouchStart() {},
  onTouchMove() {},
  onTouchEnd() {},
  onTouchCancel() {},
  onWindowResize() {},
  onShow() {},
  onHide() {},
  onError() {},
  onAudioInterruptionBegin() {},
  onAudioInterruptionEnd() {},
  getFileSystemManager() { return {}; },
  env: { USER_DATA_PATH: 'wxfile://usr' },
};

const sandbox = {
  GameGlobal: gameGlobal,
  wx: wxMock,
  canvas: mockCanvas,
  console,
  setTimeout,
  clearTimeout,
  setInterval,
  clearInterval,
  requestAnimationFrame: (fn) => setTimeout(fn, 16),
  cancelAnimationFrame: clearTimeout,
  require(id) {
    const resolved = id.startsWith('./') || id.startsWith('../')
      ? path.resolve(wxDir, id.endsWith('.js') ? id : `${id}.js`)
      : path.resolve(wxDir, id.endsWith('.js') ? id : `${id}.js`);
    const code = fs.readFileSync(resolved, 'utf8');
    const mod = { exports: {} };
    vm.runInContext(`(function(exports, require, module){ ${code}\n})`, ctx)(mod.exports, sandbox.require, mod);
    return mod.exports;
  },
};
sandbox.globalThis = sandbox;

const ctx = vm.createContext(sandbox);

// 按 game.js 真实顺序执行前 3 个核心启动脚本
console.log('1) Loading web-adapter.js in simulated WAGameSubContext...');
sandbox.require('./web-adapter');
if (!sandbox.window || !sandbox.window.fsUtils) {
  throw new Error('web-adapter failed to expose window.fsUtils!');
}
console.log('   OK: window.devicePixelRatio =', sandbox.window.devicePixelRatio, ', fsUtils =', typeof sandbox.window.fsUtils);

console.log('2) Loading src/polyfills.bundle.js...');
sandbox.require('src/polyfills.bundle.js');
console.log('   OK: polyfills loaded');

console.log('3) Loading src/system.bundle.js...');
sandbox.require('src/system.bundle.js');
if (!sandbox.System && !gameGlobal.System) {
  throw new Error('SystemJS was not attached to global!');
}
console.log('   OK: SystemJS loaded =', typeof (sandbox.System || gameGlobal.System));

console.log('4) Checking game.js devicePixelRatio guard...');
const gameJs = fs.readFileSync(path.join(wxDir, 'game.js'), 'utf8');
if (gameJs.includes('window.devicePixelRatio >= 2') && !gameJs.includes('const _dpr')) {
  throw new Error('game.js missing _dpr guard!');
}
console.log('[PASS] 微信 WAGameSubContext 沙箱启动全链路自测通过（零报错）！');
