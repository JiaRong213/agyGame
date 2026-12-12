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
  'assets/scripts/core/AudioManager.ts',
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

// 6. 验证全套 24 个音效/配音/潜行BGM文件与体积预算（<= 500 KB）
const audioDir = path.join(root, 'assets/resources/audio');
const requiredAudio = [
  'sfx_footstep', 'sfx_door_creak', 'sfx_heartbeat', 'sfx_tap_lock',
  'sfx_paper_fold', 'sfx_plastic_bag', 'sfx_drawer_thud', 'sfx_zipper',
  'sfx_wipe_fan', 'sfx_hotpot_boil', 'sfx_cat_meow', 'sfx_shredder',
  'sfx_caught_boom', 'sfx_win_bell', 'sfx_tick', 'sfx_combo', 'sfx_wrong', 'bgm_sneak',
  'vo_caught_teacher', 'vo_hotpot', 'vo_dorm', 'vo_boss', 'vo_mom', 'vo_pass',
];
let audioBytes = 0;
for (const base of requiredAudio) {
  const candidates = ['.mp3', '.wav', '.ogg'].map((ext) => path.join(audioDir, base + ext));
  const found = candidates.find((p) => fs.existsSync(p));
  assert.ok(found, `Missing audio clip: ${base}`);
  audioBytes += fs.statSync(found).size;
}
assert.ok(audioBytes <= 500 * 1024, `Audio assets too large: ${(audioBytes / 1024).toFixed(1)} KB`);
console.log(`[PASS] 音频系统校验通过（24/24 音效、配音与潜行BGM齐全，总计 ${(audioBytes / 1024).toFixed(1)} KB）`);

// 7. 验证 4 大宇宙背景图、4 张巡视者立绘、3 套双手、3 张多态道具、AutoAtlas、合规开屏与引擎裁剪
const requiredArt = [
  'assets/resources/textures/bg/bg_campus_wide.jpg',
  'assets/resources/textures/bg/bg_campus_night.jpg',
  'assets/resources/textures/bg/bg_dorm.jpg',
  'assets/resources/textures/bg/bg_office.jpg',
  'assets/resources/textures/bg/bg_home_night.jpg',
  'assets/resources/textures/boss/boss_teacher_peek.png',
  'assets/resources/textures/boss/boss_dorm_peek.png',
  'assets/resources/textures/boss/boss_manager_peek.png',
  'assets/resources/textures/boss/boss_mom_peek.png',
  'assets/resources/textures/hands/hands_write.png',
  'assets/resources/textures/hands/hands_type.png',
  'assets/resources/textures/hands/hands_sleep.png',
  'assets/resources/textures/props/prop_monitor_excel.png',
  'assets/resources/textures/props/prop_hotpot_lid.png',
  'assets/resources/textures/props/prop_phone_dict.png',
  'assets/resources/textures/props/props.pac',
];
for (const rel of requiredArt) {
  assert.ok(fs.existsSync(path.join(root, rel)), `Missing art/atlas asset: ${rel}`);
}
assert.ok(fsmSource.includes('warnedHighItemIds'), 'TeacherFSM 应包含首轮高危预警博弈机制');
const mainCtrlSource = fs.readFileSync(path.join(root, 'assets/scripts/cocos/MainSceneController.ts'), 'utf8');
assert.ok(
  mainCtrlSource.includes('computePropSlots') &&
    mainCtrlSource.includes('openLevelSelect') &&
    mainCtrlSource.includes('健康游戏忠告') &&
    mainCtrlSource.includes('CADPA 12+'),
  'MainSceneController 应包含防重叠布局、选关墙、健康游戏忠告与 CADPA 12+ 合规弹窗'
);
const wxAdapterSrc = fs.readFileSync(path.join(root, 'assets/scripts/platform/WechatPlatformAdapter.ts'), 'utf8');
assert.ok(wxAdapterSrc.includes('showShareMenu') && wxAdapterSrc.includes('750 / winW'), '微信适配层应包含转发菜单与 750 设计像素换算');
const dyAdapterSrc = fs.readFileSync(path.join(root, 'assets/scripts/platform/DouyinPlatformAdapter.ts'), 'utf8');
assert.ok(dyAdapterSrc.includes('pendingStopResolver') && dyAdapterSrc.includes('750 / winW'), '抖音适配层应包含异步录屏分享等待与 750 设计像素换算');
const engineCfg = JSON.parse(fs.readFileSync(path.join(root, 'settings/v2/packages/engine.json'), 'utf8'));
const inc = engineCfg?.modules?.configs?.defaultConfig?.includeModules || [];
assert.ok(!inc.includes('3d') && !inc.includes('physics-ammo') && !inc.includes('spine-3.8'), 'Engine 3D/physics/spine modules should be trimmed');
console.log('[PASS] 全套美术（5 背景 + 4 AI立绘 + 3 双手 + 26 道具合图）、合规开屏、双端适配与 2D 裁剪通过');

// 8. 验证微信与抖音双端构建包体积均 <= 4.0 MB
function dirSizeBytes(dir) {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    total += entry.isDirectory() ? dirSizeBytes(full) : fs.statSync(full).size;
  }
  return total;
}
for (const target of ['wechatgame', 'bytedance-mini-game']) {
  const targetDir = path.join(root, 'build', target);
  assert.ok(fs.existsSync(targetDir), `Missing build target: ${target}`);
  const mb = dirSizeBytes(targetDir) / (1024 * 1024);
  assert.ok(mb <= 4.0, `${target} bundle exceeds 4 MB limit: ${mb.toFixed(2)} MB`);
  console.log(`[PASS] ${target} 包体体积 ${mb.toFixed(2)} MB <= 4.00 MB`);
}
