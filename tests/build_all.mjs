/**
 * 一键构建全部三端发布包（微信小游戏 + 抖音小游戏 + Web 移动版）：
 * 1. 自动确保 assets/resources/textures/props/*.png 均以 sprite-frame 类型导入以便合入 AutoAtlas
 * 2. 依次调用本地 Cocos Creator 3.8.8 CLI 构建 wechatgame / bytedance-mini-game / web-mobile
 * 3. 自动执行微信 2.02+ WAGameSubContext 沙箱兼容补丁
 * 4. 统计三端最终包体并校验微信/抖音包体均 <= 4.00 MB
 * 运行方式：npm run build:all
 */
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cocosExe = 'D:/CocosCreator/CocosCreator-v3.8.8/CocosCreator.exe';
const startSceneUuid = '22bad7ad-1bc3-48a1-bf89-5a53fa1ec58f';

if (!fs.existsSync(cocosExe)) {
  throw new Error(`Cocos Creator 3.8.8 not found at: ${cocosExe}`);
}

// 1. Ensure every prop PNG has sprite-frame meta so Cocos AutoAtlas packs all props together
const propsDir = path.join(root, 'assets/resources/textures/props');
for (const file of fs.readdirSync(propsDir)) {
  if (!file.endsWith('.png')) continue;
  const metaPath = path.join(propsDir, `${file}.meta`);
  if (!fs.existsSync(metaPath)) {
    const meta = {
      ver: '1.0.27',
      importer: 'image',
      imported: false,
      uuid: crypto.randomUUID(),
      files: ['.json', '.png'],
      subMetas: {},
      userData: {
        type: 'sprite-frame',
        fixAlphaTransparencyArtifacts: false,
        hasAlpha: true,
      },
    };
    fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), 'utf8');
    console.log(`[META] Created sprite-frame meta for ${file}`);
  } else {
    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    if (meta?.userData?.type !== 'sprite-frame') {
      meta.userData = { ...(meta.userData || {}), type: 'sprite-frame' };
      delete meta.userData.redirect;
      meta.subMetas = {};
      meta.imported = false;
      fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), 'utf8');
      console.log(`[META] Switched ${file} to sprite-frame`);
    }
  }
}

function dirSizeBytes(dir) {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    total += entry.isDirectory() ? dirSizeBytes(full) : fs.statSync(full).size;
  }
  return total;
}

const cliTargets = process.argv.slice(2).filter(Boolean);
const targets = cliTargets.length > 0 ? cliTargets : ['wechatgame', 'bytedance-mini-game', 'web-mobile'];
const logDir = path.join(root, 'temp');
fs.mkdirSync(logDir, { recursive: true });

for (const platform of targets) {
  const outDir = path.join(root, 'build', platform);
  if (fs.existsSync(outDir)) {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
  const outLog = path.join(logDir, `cli-build-${platform}.out.log`);
  const errLog = path.join(logDir, `cli-build-${platform}.err.log`);
  console.log(`\n[BUILD] Building ${platform}...`);
  const t0 = Date.now();
  const buildArgs = `platform=${platform};debug=false;md5Cache=false;startScene=${startSceneUuid}`;
  const res = spawnSync(
    'powershell',
    [
      '-NoProfile',
      '-Command',
      `$p = Start-Process -FilePath '${cocosExe}' -ArgumentList '--project','${root}','--build','${buildArgs}' -RedirectStandardOutput '${outLog}' -RedirectStandardError '${errLog}' -Wait -PassThru -WindowStyle Hidden; exit $p.ExitCode`,
    ],
    { encoding: 'utf8' }
  );
  if (!fs.existsSync(outDir)) {
    const tail = fs.existsSync(errLog) ? fs.readFileSync(errLog, 'utf8').slice(-1500) : '';
    throw new Error(`Build failed for ${platform} (exit ${res.status}):\n${tail}`);
  }
  const sec = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`[OK] Built ${platform} in ${sec}s (Cocos exit ${res.status})`);
}

// 2. Patch WeChat DevTools 2.02+ WAGameSubContext compatibility
if (targets.includes('wechatgame')) {
  execFileSync(process.execPath, [path.join(root, 'tests/patch_wechat_devtools.mjs')], { stdio: 'inherit' });
}

// 3. Report & assert bundle sizes
console.log('\n[SUMMARY] Final bundle sizes:');
for (const platform of targets) {
  const mb = dirSizeBytes(path.join(root, 'build', platform)) / (1024 * 1024);
  console.log(`  - ${platform.padEnd(22)} ${mb.toFixed(2)} MB`);
  if (platform !== 'web-mobile' && mb > 4.0) {
    throw new Error(`${platform} exceeds 4.00 MB limit (${mb.toFixed(2)} MB)`);
  }
}
console.log('[PASS] All 3 builds completed & within mini-game limits!');
