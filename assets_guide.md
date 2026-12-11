# 《老师就在我后面》新手美术 & 音频资产制作与替换指南

> **适用对象**：零美术经验的独立开发者 / 小团队  
> **目标平台**：抖音小游戏 + 微信小游戏（首包资源严格控制在 **≤ 4 MB**）  
> **核心原则**：画风统一、零版权风险、拿到素材按文件名直接放进 `assets/resources/` 即可在 Cocos Creator 3.8 中使用。

---

## 一、 新手零失误 4 步出图流水线

1. **锁定“全局风格后缀”**：无论用即梦、通义万相、可灵还是 Midjourney，**每张道具图都必须粘贴同一段风格词**，这是避免画风像“拼贴怪”的唯一秘诀。
2. **道具一律生成“纯白底孤立物体”**：方便用免费工具一键批量抠图去底（如 remove.bg / 稿定抠图 / 剪映智能抠图）。
3. **统一尺寸导出 PNG（2 倍清清晰度）**：
   * 桌面小道具：`256 × 256 px`（透明底 PNG，用 TinyPNG 压缩至 15–35 KB/张）
   * 角色探头立绘：`512 × 512 px`（透明底 PNG）
   * 场景背景图：`750 × 1660 px`（JPG 80% 质量，兼顾全面屏不露黑边，每张 120–200 KB）
4. **合图与降 DrawCall**：全部道具 PNG 放进 `d:\小游戏\assets\resources\textures\props\`，在 Cocos Creator 3.8 中右键新建 **AutoAtlas（自动图集）**，最大尺寸设 `2048×2048`，即可保证中低端安卓机稳定 60fps。

---

## 二、 全局风格锁定词（每条 Prompt 必带）

* **英文风格锁（推荐，生图更稳）**：
  > `2D casual mobile game asset, bold dark brown outline, flat cel shading, warm playful Chinese cartoon style, clean crisp edges, high readability, isolated on pure white background, no text, no watermark`
* **中文风格锁（国产 AI 工具适用）**：
  > `2D休闲小游戏素材，粗深棕色手绘描边，明快卡通平涂赛璐璐风格，高对比度轮廓清晰，纯白背景孤立单个物体，无多余杂物，无水印`

---

## 三、 AI 美术提示词与文件命名映射表

### 3.1 四大宇宙背景图（`assets/resources/textures/bg/`，`750×1660` JPG）

| 文件名 | 场景 | 推荐 Prompt（中文可直接复制，建议 9:16 竖图） |
| :--- | :--- | :--- |
| `bg_campus_day.jpg` | 校园早自习/物理课 | 第一人称视角坐在高中教室课桌前，上方是绿色黑板和右侧带小玻璃窗的木质后门，下方是温暖原木色课桌台面，粗深棕色描边2D卡通小游戏背景，明亮晨光，构图留白给桌面道具，9:16竖屏，无人物，无真实校名 |
| `bg_campus_night.jpg` | 晚自习火锅局 | 同上第一人称教室课桌视角，夜晚晚自习氛围，暖黄色日光灯照亮桌面，后门玻璃窗外是深蓝夜色，2D粗描边卡通小游戏背景，9:16竖屏，无人物 |
| `bg_dorm.jpg` | 寝室宿管查寝 | 第一人称视角坐在大学寝室书桌前，浅蓝白墙面，右上角有带小窗的寝室门，下方是浅灰木纹书桌，2D粗描边卡通小游戏背景，9:16竖屏，无人物 |
| `bg_office.jpg` | 职场老板查岗 | 第一人称视角坐在现代格子间办公桌前，上方是磨砂玻璃工位隔断，下方是浅灰白办公桌面，2D粗描边卡通小游戏背景，9:16竖屏，无人物 |
| `bg_home_night.jpg` | 凌晨两点妈妈查房 | 第一人称视角躺在深夜卧室床上，上方深蓝昏暗墙面与微露门缝透光的卧室门，下方是深蓝色卡通棉被表面，2D粗描边卡通小游戏背景，9:16竖屏，无人物 |

---

### 3.2 四大巡视者半身立绘（`assets/resources/textures/boss/`，`512×512` 透明 PNG）
> 每个角色建议各生 2 张：`*_peek.png`（严肃探头眯眼盯人）与 `*_angry.png`（抓包瞪眼怒吼特写）。

| 文件名 | 角色 | 推荐 Prompt（追加全局风格锁） |
| :--- | :--- | :--- |
| `boss_teacher_peek.png` | 班主任/教导主任 | 中国高中严厉班主任半身像，戴反光黑框眼镜，眉头紧皱警惕探头观察，幽默夸张卡通表情 |
| `boss_dorm_peek.png` | 宿管阿姨 | 中国大学寝室宿管阿姨半身像，微卷短发，手持手电筒，锐利眼神检查寝室，幽默夸张卡通风 |
| `boss_manager_peek.png` | 职场老板 | 穿西装打领带的中年职场老板半身像，背着手探头偷看员工电脑屏幕，严肃又带点搞笑的卡通表情 |
| `boss_mom_peek.png` | 深夜查房老妈 | 穿居家睡衣的中国妈妈半身像，半夜推开门眯眼查看孩子睡没睡，搞笑生活感卡通表情 |

---

### 3.3 第一人称双手（`assets/resources/textures/hands/`，`512×256` 透明 PNG）

| 文件名 | 用途 | 推荐 Prompt（追加全局风格锁） |
| :--- | :--- | :--- |
| `hands_write.png` | 校园/寝室装乖 | 第一人称底部视角一双2D卡通手，穿蓝白校服袖口，右手握黑色中性笔认真写字姿态，纯白底 |
| `hands_type.png` | 职场装乖 | 第一人称底部视角一双2D卡通手，穿深灰衬衫袖口，双手放在键盘上认真打字姿态，纯白底 |
| `hands_sleep.png` | 居家装睡 | 第一人称底部视角一双2D卡通手，抓住浅蓝色被子边缘往上拉紧假装睡觉，纯白底 |

---

### 3.4 全套核心道具清单（`assets/resources/textures/props/`，`256×256` 透明 PNG）
> **合规红线**：所有包装均使用虚构图案，严禁生成真实手机品牌 Logo、人教版教材封面或真实零食商标。

| 文件名 | 道具 | 关键 Prompt 主体（后面统一接全局风格锁） |
| :--- | :--- | :--- |
| `prop_phone_on.png` | 亮屏开黑手机 | 一部竖屏智能手机，屏幕亮着彩色卡通游戏战斗界面，四周带红色震动波纹线 |
| `prop_phone_hot.png` | 发烫手机(45°) | 一部黑屏智能手机，机身泛红并冒出几缕卡通热气波浪线，表现手机发烫 |
| `prop_phone_off.png` | 锁屏手机 | 一部已息屏的深灰色智能手机，简洁反光 |
| `prop_phone_dict.png` | 伪装错题本手机 | 一部智能手机，屏幕显示简洁绿白配色的学习笔记本界面 |
| `prop_earphone.png` | 有线/发光耳机 | 一副红色头戴/入耳式卡通耳机，带一点微卷耳机线 |
| `prop_manga.png` | 热血漫画 | 一本摊开的彩色卡通漫画书，鲜红封面配夸张分镜格，无真实版权角色 |
| `prop_snack.png` | 虚构大辣片袋 | 一包撕开一角的橙红色充气辣条零食袋，无真实品牌商标 |
| `prop_oil.png` | 辣条红油渍 | 一滩半透明红橙色油渍污迹，卡通手绘风格 |
| `prop_note.png` | 小纸条 | 一张略微褶皱的淡黄色作业本撕页纸条，折起一角 |
| `prop_book_closed.png` | 合上的课本 | 一本绿色封面的高中课本，干净整洁，无真实出版社标志 |
| `prop_book_open.png` | 摊开的课本 | 一本端正摊开的双页课本，上面有整齐彩色荧光笔划线笔记 |
| `prop_cup_2l.png` | 2L 自律大水杯 | 一个装满透明清水的蓝色运动2L超大水壶，带手提带 |
| `prop_fan.png` | 迷你手持风扇 | 一个浅蓝色迷你USB手持小风扇，扇叶带旋转动感线 |
| `prop_hotpot_open.png` | 冒烟自热火锅 | 一个红色塑料盒装自热小火锅，敞开盖子露出红汤丸子并冒出浓浓白色卡通蒸汽 |
| `prop_hotpot_lid.png` | 封盖火锅盒 | 同款红色自热火锅盒，已紧紧扣上白色密封塑料盖 |
| `prop_smoke.png` | 残留浓白烟 | 一团蓬松的卡通白色蒸汽烟雾云朵 |
| `prop_jacket.png` | 校服外套 | 一件折叠略乱的蓝白配色中国中学校服外套 |
| `prop_console.png` | 复古掌机 | 一台紫色卡通便携游戏掌机，带十字键和彩色小屏幕，无真实品牌标志 |
| `prop_dryer.png` | 2000W吹风机 | 一个粉白色大功率电吹风，插头线微微盘起 |
| `prop_cat.png` | 寝室违禁橘猫 | 一只圆滚滚的卡通胖橘猫，瞪大无辜圆眼睛坐着，萌态可掬 |
| `prop_monitor_shop.png` | 购物车显示器 | 一台桌面电脑显示器，屏幕亮着橙色购物商城商品格界面 |
| `prop_monitor_excel.png` | Excel 报表显示器 | 同款桌面电脑显示器，屏幕显示绿白配色的数据表格与折线图 |
| `prop_coffee.png` | 霸王奶茶杯 | 一杯带封口膜和粗吸管的卡通冰奶茶杯，无真实品牌商标 |
| `prop_quilt.png` | 掀开的被子 | 一角被掀起的浅蓝色柔软卡通棉被 |

---

## 四、 免费可商用真实音效 & 字体替换表

### 4.1 推荐免费可商用音效库（务必保留授权页面截图备审）
1. **Kenney.nl Audio（100% CC0 免费商用，最省心）**：适合 UI 点击、拖放弹跳、通关叮咚声。
2. **Freesound.org（搜索时左侧勾选 `Creative Commons 0`）**：适合真实脚步声、翻书声、塑料袋、拉链、猫叫。
3. **Pixabay Sound Effects（Pixabay License 免费商用）**：中文搜关键词即可下载真实环境采样。

### 4.2 14 个核心音效清单（`assets/resources/audio/`，单声道 MP3 64kbps，总计 < 400KB）

| 文件名 | 用途 | Freesound / Pixabay 搜索关键词 | 建议时长 |
| :--- | :--- | :--- | :--- |
| `sfx_footstep.mp3` | 老师/老板逼近脚步声 | `high heels footstep hallway` / `shoe step wood` | 0.2s 单步循环 |
| `sfx_door_creak.mp3` | 后门/卧室门轻响 | `door creak subtle` / `sliding window` | 0.4s |
| `sfx_heartbeat.mp3` | 红警 3 秒心跳脉冲 | `heartbeat slow tense` | 0.6s |
| `sfx_tap_lock.mp3` | 手机锁屏/切 Excel | `phone lock click` / `keyboard tap` | 0.15s |
| `sfx_paper_fold.mp3` | 折纸条/翻课本 | `paper fold` / `page turn book` | 0.3s |
| `sfx_plastic_bag.mp3` | 抓辣条袋/扔垃圾 | `plastic bag crinkle` | 0.35s |
| `sfx_drawer_thud.mp3` | 物品塞进桌洞/床底 | `wooden drawer close thud` | 0.3s |
| `sfx_zipper.mp3` | 塞书包/文具袋拉链 | `bag zipper fast` | 0.35s |
| `sfx_wipe_fan.mp3` | 长按擦红油/扇浓烟 | `cloth wipe` / `whoosh fan air` | 0.4s 循环 |
| `sfx_hotpot_boil.mp3` | 自热火锅咕嘟声 | `soup boiling bubble` | 1.0s 循环 |
| `sfx_cat_meow.mp3` | 寝室橘猫喵一声 | `cute cat meow short` | 0.5s |
| `sfx_shredder.mp3` | 职场碎纸机 | `paper shredder short` | 0.5s |
| `sfx_caught_boom.mp3` | 社死定格抓包重音 | `dramatic vine boom` / `comic fail horn` | 0.8s |
| `sfx_win_bell.mp3` | 通关下课铃/胜利音 | `school bell chime` / `game level win` | 1.5s |

### 4.3 魔性配音零成本制作法（抖音传播核武器）
* **最推荐**：用手机在安静房间自己（或请朋友带一点地方口音）录 **6–8 句 1.5 秒短台词**，丢进剪映加一点喜剧混响/微调音调，导出 64kbps 单声道 MP3（每句仅 10–15 KB），**100% 原创无任何声音版权纠纷**！
* 必录 6 句金句：`vo_caught_teacher.mp3`（“交出来！叫家长！”）、`vo_hotpot.mp3`（“你在桌底下炼丹呢？！”）、`vo_dorm.mp3`（“谁屋里煮螺蛳粉呢？！”）、`vo_boss.mp3`（“小王，今晚留下加班！”）、`vo_mom.mp3`（“手机烫不烫手，拿过来！”）、`vo_pass.mp3`（“不错，这波不烧心！”）。

### 4.4 免费可商用字体（严禁使用微软雅黑/方正未授权字体）
* **正文字体**：**思源黑体（Source Han Sans）** — SIL OFL 开源协议，全平台免费商用。
* **大标题/印章字体**：**站酷快乐体 / 站酷酷黑体** — 官方明确免费商用，非常契合校园搞笑漫画风。
* **瘦身技巧**：Cocos Creator 构建前用 `fontmin` 或字体子集化工具，只打包本游戏用到的约 400 个常用汉字，字体包体可从 8MB 直接压到 **< 150 KB**！

---

## 五、 双平台上架前版权自查清单
- [ ] 所有 AI 生成图已检查：无真实学校校徽、无真实教材封面（人教版等）、无真实零食/饮品/手机品牌 Logo。
- [ ] 所有外部音效均为 CC0 或明确免费商用授权，已将下载来源链接与授权页截图归档至项目外备份文件夹。
- [ ] 所有字体已替换为思源黑体/站酷免费商用字体，未混入系统默认未授权字体。
- [ ] 总首包资源体积（贴图图集 + 压缩音效 + 子集化字体 + 引擎）实测 **≤ 4 MB**，满足抖音与微信双端首包限制。
