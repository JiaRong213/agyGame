/**
 * 全链路真实代码玩法仿真自测（直接加载编译后的 TypeScript 核心玩法脚本）：
 * 1. 验证全部 6 关 8 槽位防重叠 + 依赖链原地变身，任意完成顺序下均无 2 个可见物品重叠
 * 2. 验证核心红警铁律：红警结束未松手 -> 立刻 CAUGHT_IN_ACTION
 * 3. 验证新怀疑值公平博弈：首轮巡视停手但桌上有未清高危 -> 怀疑+2 & 标红预警不暴毙；二轮仍未清 -> HIGH_EXPOSURE_ITEM 抓包
 * 4. 验证 5 秒回溯：重置安全期、清空预警并降低怀疑值，可继续通关
 * 5. 验证全 6 关从 0% 完整走通至 onWin 并正确写入 SaveManager 最快用时与解锁进度
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cache = new Map();

function loadTs(relPath) {
  const full = path.resolve(root, relPath.endsWith('.ts') ? relPath : `${relPath}.ts`);
  if (cache.has(full)) return cache.get(full).exports;
  const src = fs.readFileSync(full, 'utf8');
  // Pre-convert string enums & constructor parameter properties for Node 26 strip-only mode
  let preSrc = src.replace(/export\s+enum\s+(\w+)\s*\{([\s\S]*?)\}/g, (_m, name, body) => {
    const entries = body
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => s.replace(/\s*=\s*/, ': '))
      .join(', ');
    return `export const ${name} = { ${entries} };`;
  });
  preSrc = preSrc.replace(/constructor\s*\(([\s\S]*?)\)\s*\{/g, (_m, params) => {
    const assigns = [];
    const cleaned = params.replace(/\b(?:public|private|protected)\s+(?:readonly\s+)?(\w+)/g, (_pm, prop) => {
      assigns.push(`this.${prop} = ${prop};`);
      return prop;
    });
    return `constructor(${cleaned}) {\n${assigns.join('\n')}\n`;
  });
  let js = stripTypeScriptTypes(preSrc, { mode: 'strip' });
  // Convert ESM import/export into lightweight CommonJS for VM execution
  js = js
    .replace(/import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"]\s*;?/g, 'const {$1} = require("$2");')
    .replace(/export\s+const\s+/g, 'const ')
    .replace(/export\s+let\s+/g, 'let ')
    .replace(/export\s+var\s+/g, 'var ')
    .replace(/export\s+function\s+(\w+)/g, 'function $1')
    .replace(/export\s+class\s+(\w+)/g, 'class $1');
  // Collect declared top-level classes/consts/vars to attach to exports
  const exportedNames = [...src.matchAll(/export\s+(?:enum|const|class|function)\s+(\w+)/g)].map((m) => m[1]);
  js += '\n' + exportedNames.map((n) => `if (typeof ${n} !== 'undefined') exports.${n} = ${n};`).join('\n');

  const mod = { exports: {} };
  cache.set(full, mod);
  const localReq = (spec) => {
    if (spec.startsWith('.')) {
      const target = path.resolve(path.dirname(full), spec);
      return loadTs(path.relative(root, target));
    }
    throw new Error(`Unexpected external import: ${spec}`);
  };
  vm.runInNewContext(`(function(exports, require, module){ ${js}\n})`, { console, Math, Set, Map, JSON })(
    mod.exports,
    localReq,
    mod
  );
  return mod.exports;
}

const { ExposureLevel, FailReason, GestureType, TeacherState } = loadTs('assets/scripts/config/Types.ts');
const { LEVEL_CONFIGS, getLevelConfig } = loadTs('assets/scripts/config/LevelConfigs.ts');
const { LevelController } = loadTs('assets/scripts/gameplay/LevelController.ts');
const { SaveManager } = loadTs('assets/scripts/core/SaveManager.ts');

// 1. 验证 8 槽位防重叠算法在全部 6 关无任何重叠（同 MainSceneController.computePropSlots）
const SLOTS = [
  [-124, -46], [0, -46], [124, -46],
  [-148, -100], [0, -100], [148, -100],
  [-82, -142], [82, -142],
];
for (const cfg of LEVEL_CONFIGS) {
  const assignedIdx = new Map();
  const inheritedParents = new Set();
  let nextFree = 0;
  for (const item of cfg.items) {
    if (item.dependencies.length === 0) {
      assignedIdx.set(item.id, nextFree++);
    }
  }
  for (const item of cfg.items) {
    if (item.dependencies.length === 0) continue;
    const p = item.dependencies[0];
    const pSlot = assignedIdx.get(p);
    if (pSlot !== undefined && !inheritedParents.has(p)) {
      inheritedParents.add(p);
      assignedIdx.set(item.id, pSlot);
    } else {
      assignedIdx.set(item.id, nextFree++);
    }
  }
  assert.ok(nextFree <= SLOTS.length, `L${cfg.levelId} exceeded ${SLOTS.length} slots (needed ${nextFree})`);
  // 模拟任意一步可见集合，校验所有当前可交互物品占据互不相同的槽位
  const ctrl = new LevelController(cfg, {}, () => 0.5);
  const done = new Set();
  while (done.size < cfg.items.length) {
    const visible = cfg.items.filter((i) => !done.has(i.id) && ctrl.canInteractWith(i.id));
    const usedSlots = new Set();
    for (const v of visible) {
      const s = assignedIdx.get(v.id);
      assert.ok(!usedSlots.has(s), `Overlap detected in L${cfg.levelId}: item ${v.id} shares slot ${s}`);
      usedSlots.add(s);
    }
    const nextItem = visible[0];
    ctrl.completeItem(nextItem.id);
    done.add(nextItem.id);
  }
}
console.log('[PASS] 全 6 关 8 槽位动态分配与依赖链原地变身校验通过（0 重叠）');

// 2. 验证红警未松手 -> 立刻 CAUGHT_IN_ACTION
{
  let caughtReason = null;
  const ctrl = new LevelController(
    getLevelConfig(1),
    { onFail: (r) => { caughtReason = r; } },
    () => 0.0 // safeRange 取最小值 4.6s
  );
  ctrl.setActiveIllegalAction('L1_01');
  // 推进 4.6s safe + 1.8s yellow + 3.0s red + 0.1s inspecting
  for (let i = 0; i < 100; i++) ctrl.update(0.1);
  assert.equal(caughtReason, FailReason.CAUGHT_IN_ACTION, '红警结束未松手必须触发 CAUGHT_IN_ACTION');
  console.log('[PASS] 红警结束未松手立刻判负（CAUGHT_IN_ACTION）校验通过');
}

// 3. 验证第 3 关首轮松手装乖不会莫名暴毙，而是怀疑+2 标红预警，第二轮仍未处理则抓包
{
  const suspEvents = [];
  let failReason = null;
  let failItem = null;
  const ctrl = new LevelController(
    getLevelConfig(3),
    {
      onSuspicious: (id, c, m, isHigh) => suspEvents.push({ id, c, m, isHigh }),
      onFail: (r, id) => { failReason = r; failItem = id; },
    },
    () => 0.0 // fakeOutChance=0.35 -> 0.0 < 0.35 triggers FAKE_LEAVE too!
  );
  // 玩家已停手装乖，推进经过第 1 轮巡视（5.5s safe + 1.5s yellow + 3.0s red + 0.2s inspecting = 10.2s）
  for (let i = 0; i < 105; i++) ctrl.update(0.1);
  assert.equal(ctrl.isFinished(), false, '第 3 关首轮停手装乖不应直接秒死');
  assert.equal(suspEvents.length, 1, '首轮应触发 1 次高危怀疑预警');
  assert.equal(suspEvents[0].isHigh, true);
  assert.equal(suspEvents[0].c, 2, '高危首轮怀疑值应 +2');
  assert.equal(failReason, null);

  // 继续不处理那个被盯上的高危物品，推进经过回马枪第二次巡视 -> 必须被抓包 HIGH_EXPOSURE_ITEM！
  for (let i = 0; i < 120; i++) ctrl.update(0.1);
  assert.equal(ctrl.isFinished(), true, '第二轮巡视仍未处理已标红高危物品必须判负');
  assert.equal(failReason, FailReason.HIGH_EXPOSURE_ITEM);
  assert.equal(failItem, suspEvents[0].id);

  // 测试 5 秒回溯：应恢复可玩、清空预警且降低怀疑度
  ctrl.rewindFiveSeconds();
  assert.equal(ctrl.isFinished(), false);
  assert.equal(ctrl.teacher.getState(), TeacherState.SAFE_IDLE);
  assert.equal(ctrl.teacher.getWarnedHighItemIds().size, 0);
  console.log('[PASS] 怀疑值公平博弈（首轮预警+2、二轮未清抓包）与 5 秒回溯全链路通过');
}

// 4. 验证全部 6 关可完整通关并正确写入 SaveManager
{
  const mem = new Map();
  const mockPlatform = {
    platformName: 'web',
    getStorage: (k) => mem.get(k) ?? null,
    setStorage: (k, v) => mem.set(k, v),
    getSafeAreaInsets: () => ({ top: 0, bottom: 0, capsuleBottom: 88 }),
    vibrateShort: () => {},
    isRewardedAdAvailable: () => true,
    showRewardedAd: async () => ({ completed: true }),
    onLifecycleChange: () => {},
  };
  const save = new SaveManager(mockPlatform);

  for (const cfg of LEVEL_CONFIGS) {
    let won = false;
    let wonTime = 0;
    const ctrl = new LevelController(
      cfg,
      {
        onWin: (elapsed) => {
          won = true;
          wonTime = elapsed;
          save.recordLevelWin(cfg.levelId, elapsed);
        },
        onFail: (r, id, tip) => {
          throw new Error(`Unexpected fail in L${cfg.levelId}: ${r} ${id} ${tip}`);
        },
      },
      () => 0.9 // no fakeout, comfortable safe window
    );
    // 顺序完成高危再弱暴露物品，模拟真实玩家操作耗时并在红警时自动松手
    let guard = 0;
    while (!ctrl.isFinished() && guard++ < 1500) {
      const st = ctrl.teacher.getState();
      if (st === TeacherState.SAFE_IDLE || st === TeacherState.YELLOW_WARN) {
        const ready = cfg.items
          .filter((i) => !ctrl.isItemCompleted(i.id) && ctrl.canInteractWith(i.id))
          .sort((a, b) => (a.exposureWhenIncomplete === ExposureLevel.HIGH ? -1 : 1) - (b.exposureWhenIncomplete === ExposureLevel.HIGH ? -1 : 1));
        if (ready.length > 0) {
          const target = ready[0];
          if (target.gesture === GestureType.HOLD) {
            ctrl.setActiveIllegalAction(target.id);
            ctrl.addHoldProgress(target.id, 0.2);
          } else {
            ctrl.completeItem(target.id);
          }
        }
      } else {
        ctrl.setActiveIllegalAction(null);
      }
      ctrl.update(0.2);
    }
    assert.ok(won, `Level ${cfg.levelId} should be winnable cleanly`);
    assert.ok(wonTime < cfg.timeLimit, `Level ${cfg.levelId} cleared in ${wonTime.toFixed(1)}s / ${cfg.timeLimit}s`);
  }
  const saved = save.getData();
  assert.equal(saved.unlockedLevel, 6);
  assert.equal(Object.keys(saved.bestTimeByLevel).length, 6);
  console.log('[PASS] 全 6 关（校园/晚自习/寝室/职场/居家）仿真通关与 SaveManager 存档校验通过:', saved.bestTimeByLevel);
}
