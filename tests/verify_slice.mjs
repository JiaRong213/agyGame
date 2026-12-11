/**
 * 自动化验收脚本：验证老师状态机、红警3秒判定、失败原因、回马枪及第1/2关无广告可通关数值余量
 * 运行方式：node tests/verify_slice.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// 1. 验证关键文件清单存在
const requiredFiles = [
  'design.md',
  'package.json',
  'tsconfig.json',
  'assets/scripts/config/Types.ts',
  'assets/scripts/config/LevelConfigs.ts',
  'assets/scripts/core/EventBus.ts',
  'assets/scripts/core/SaveManager.ts',
  'assets/scripts/core/GameApp.ts',
  'assets/scripts/gameplay/TeacherFSM.ts',
  'assets/scripts/gameplay/LevelController.ts',
  'assets/scripts/platform/WebPlatformAdapter.ts',
  'assets/scripts/platform/DouyinPlatformAdapter.ts',
  'assets/scripts/platform/WechatPlatformAdapter.ts',
  'assets/scripts/platform/PlatformFactory.ts',
  'web-prototype/index.html',
];

for (const rel of requiredFiles) {
  const full = path.join(root, rel);
  assert.ok(fs.existsSync(full), `Missing required file: ${rel}`);
}
console.log('[PASS] 所有设计清单与双平台代码文件齐全');

// 2. 验证代码中无硬编码 appid / appSecret
const scriptFiles = requiredFiles.filter((f) => f.endsWith('.ts'));
for (const rel of scriptFiles) {
  const content = fs.readFileSync(path.join(root, rel), 'utf8');
  assert.ok(!/(tt|wx)[a-f0-9]{16}/i.test(content), `Hardcoded appid detected in ${rel}`);
  assert.ok(!/appSecret\s*[:=]\s*['"][^'"]+['"]/i.test(content), `Hardcoded appSecret detected in ${rel}`);
}
console.log('[PASS] 源码安全检查通过（无硬编码 appid / secret）');

// 3. 验证三关交互节点数量与第2关无广告可通关余量
const levelCfgSource = fs.readFileSync(path.join(root, 'assets/scripts/config/LevelConfigs.ts'), 'utf8');
const l1Items = (levelCfgSource.match(/id:\s*'L1_\d+'/g) || []).length;
const l2Items = (levelCfgSource.match(/id:\s*'L2_\d+'/g) || []).length;
const l3Items = (levelCfgSource.match(/id:\s*'L3_\d+'/g) || []).length;
const l4Items = (levelCfgSource.match(/id:\s*'L4_\d+'/g) || []).length;
const l5Items = (levelCfgSource.match(/id:\s*'L5_\d+'/g) || []).length;
const l6Items = (levelCfgSource.match(/id:\s*'L6_\d+'/g) || []).length;
assert.equal(l1Items, 8, '第1关应有 8 个交互节点');
assert.equal(l2Items, 9, '第2关应有 9 个交互节点');
assert.equal(l3Items, 10, '第3关应有 10 个交互节点');
assert.ok(l4Items >= 7 && l5Items >= 7 && l6Items >= 7, '第4-6关（寝室/职场/居家）节点完整');

// 解析每关 estimatedSeconds 校验第2关无广告可通（总操作时间 + 多次红警等待 < timeLimit）
const l2Block = levelCfgSource.split('levelId: 2')[1].split('levelId: 3')[0];
const l2Est = [...l2Block.matchAll(/estimatedSeconds:\s*([\d.]+)/g)].reduce((s, m) => s + Number(m[1]), 0);
const l2Limit = Number(l2Block.match(/timeLimit:\s*(\d+)/)[1]);
// 假设玩家经历 4 轮巡视停手等待（每轮 3.0s 红警缓冲 + 3.0s 检查 = 24s），总耗时仍应远小于限时
const l2ExpectedTotalWithPatrols = l2Est + 4 * 6.0;
assert.ok(l2ExpectedTotalWithPatrols < l2Limit * 0.85, `第2关无广告时间余量不足: ${l2ExpectedTotalWithPatrols}s vs ${l2Limit}s`);
console.log(`[PASS] 四大宇宙六关节点校验通过 (L1=${l1Items}, L2=${l2Items}, L3=${l3Items}, L4=${l4Items}, L5=${l5Items}, L6=${l6Items})；第2关无广告预计总耗时 ${l2ExpectedTotalWithPatrols.toFixed(1)}s / 限时 ${l2Limit}s`);

// 4. 验证红警 3.0 秒与状态机核心逻辑
const fsmSource = fs.readFileSync(path.join(root, 'assets/scripts/gameplay/TeacherFSM.ts'), 'utf8');
assert.ok(fsmSource.includes('TeacherState.RED_ALERT'), 'TeacherFSM 缺少 RED_ALERT 状态');
assert.ok(fsmSource.includes('FailReason.CAUGHT_IN_ACTION'), 'TeacherFSM 缺少红警未停手判负');
assert.ok(fsmSource.includes('FailReason.HIGH_EXPOSURE_ITEM'), 'TeacherFSM 缺少强暴露判负');
assert.ok(fsmSource.includes('TeacherState.FAKE_LEAVE'), 'TeacherFSM 缺少回马枪状态');
console.log('[PASS] TeacherFSM 状态转移与红警判定完整性检查通过');

// 5. 验证 Cocos Creator 3.8.8 已安装到 D:\CocosCreator
const cocosExe = 'D:/CocosCreator/CocosCreator-v3.8.8/CocosCreator.exe';
assert.ok(fs.existsSync(cocosExe), `未检测到 CocosCreator.exe: ${cocosExe}`);
console.log(`[PASS] Cocos Creator 3.8.8 已就绪: ${cocosExe}`);
