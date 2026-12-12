"""
按 MainSceneController.ts 精确设计坐标（750x1334，中心原点 y 向上）合成 1 张 2x3 可视化验收拼图，
用于肉眼一次性核验：
1. 全部 5 个宇宙背景图 + 4 张巡视者立绘门窗对齐（含 AI 新生成的 bg_dorm / boss_dorm_peek）
2. 3 套第一人称双手贴图（含 AI 新生成的 hands_write）抠图边缘与位置
3. 第 1 关与第 3 关 8 槽位道具排布（确认零重叠）+ 左右书包/垃圾袋 + HUD/预警仪/怀疑条
"""
import os
from PIL import Image, ImageDraw

ROOT = r"d:\小游戏-agy开发\assets\resources\textures"
OUT_PATH = r"C:\Users\ASUS\.gemini\antigravity\brain\0a22648e-aa87-4dfa-8c82-2b973cfb3c9e\scratch\qa_contact_sheet.jpg"
os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)

W, H = 750, 1334

def cc_to_px(cx: float, cy: float, w: float, h: float):
    px = int(round(W * 0.5 + cx - w * 0.5))
    py = int(round(H * 0.5 - cy - h * 0.5))
    return px, py

def paste_rgba(base: Image.Image, path: str, cx: float, cy: float, w: int, h: int):
    if not os.path.exists(path):
        return
    im = Image.open(path).convert("RGBA").resize((w, h), Image.Resampling.LANCZOS)
    x, y = cc_to_px(cx, cy, w, h)
    base.alpha_composite(im, (x, y))

def render_scene(bg_file, boss_file, hands_file, prop_list, label, boss_x_off=0, boss_y_off=0, desk_y_off=0):
    bg = Image.open(os.path.join(ROOT, "bg", bg_file)).convert("RGBA").resize((W, H), Image.Resampling.LANCZOS)
    d = ImageDraw.Draw(bg, "RGBA")

    # Boss peeking in door window (218 + boss_x_off, 426 + boss_y_off), 142x156
    paste_rgba(bg, os.path.join(ROOT, "boss", boss_file), 218 + boss_x_off, 426 + boss_y_off, 142, 156)

    # Left hanging bag (-242, -276) & Right trash (242, -280) & Drawer (0, -234) shifted by desk_y_off
    paste_rgba(bg, os.path.join(ROOT, "props", "zone_bag.png"), -242, -276 + desk_y_off, 138, 156)
    paste_rgba(bg, os.path.join(ROOT, "props", "zone_trash.png"), 242, -280 + desk_y_off, 132, 154)
    dx, dy = cc_to_px(0, -234 + desk_y_off, 354, 78)
    d.rounded_rectangle([dx, dy, dx + 354, dy + 78], radius=10, fill=(35, 20, 10, 78))

    # Props at exact 8 DESK_SLOTS shifted by desk_y_off
    slots = [
        (-124, -46), (0, -46), (124, -46),
        (-148, -100), (0, -100), (148, -100),
        (-82, -142), (82, -142),
    ]
    for i, prop_png in enumerate(prop_list):
        sx, sy = slots[i % len(slots)]
        sy += desk_y_off
        paste_rgba(bg, os.path.join(ROOT, "props", prop_png), sx, sy + 6, 76, 76)
        px, py = cc_to_px(sx, sy - 32, 86, 20)
        d.rounded_rectangle([px, py, px + 86, py + 20], radius=8, fill=(220, 38, 38, 220) if i < 3 else (30, 41, 59, 200))

    # Bottom hands (0, -576), 420x210 + green caption bar (0, -636)
    paste_rgba(bg, os.path.join(ROOT, "hands", hands_file), 0, -576, 420, 210)
    cx, cy = cc_to_px(0, -636, 468, 40)
    d.rounded_rectangle([cx, cy, cx + 468, cy + 40], radius=14, fill=(21, 128, 61, 238), outline=(43, 33, 24, 255), width=4)

    # Top HUD + Level Select + Mute + Radar (y=594) + Suspicion Bar (y=530)
    for rx, ry, rw, rh, col in [
        (-155, 610, 400, 56, (255, 253, 247, 244)),
        (-242, 548, 222, 44, (253, 224, 71, 255)),
        (-60, 548, 124, 44, (255, 253, 247, 245)),
        (232, 594, 220, 86, (254, 226, 226, 248)),
        (232, 530, 220, 30, (251, 191, 36, 235)),
        (0, 118, 580, 48, (255, 253, 247, 240)),
    ]:
        x0, y0 = cc_to_px(rx, ry, rw, rh)
        d.rounded_rectangle([x0, y0, x0 + rw, y0 + rh], radius=12, fill=col, outline=(43, 33, 24, 255), width=4)

    # Small label banner at very top-left for QA identification
    d.rectangle([0, 0, 260, 32], fill=(15, 23, 42, 220))
    d.text((12, 8), label, fill=(254, 240, 138, 255))
    return bg.convert("RGB")

panels = [
    render_scene("bg_campus_wide.jpg", "boss_teacher_peek.png", "hands_write.png",
                 ["prop_phone_on.png", "prop_earphone.png", "prop_manga.png", "prop_snack.png", "prop_note.png"],
                 "L1 Campus Day (AI)"),
    render_scene("bg_campus_night.jpg", "boss_teacher_peek.png", "hands_write.png",
                 ["prop_hotpot_lid.png", "prop_phone_dict.png", "prop_console.png", "prop_earphone.png", "prop_oil.png", "prop_note.png", "prop_smoke.png"],
                 "L3 Night Hotpot (Lid+Dict)"),
    render_scene("bg_dorm.jpg", "boss_dorm_peek.png", "hands_write.png",
                 ["prop_hotpot_open.png", "prop_dryer.png", "prop_cat.png", "prop_console.png", "prop_snack.png"],
                 "L4 Dorm (AI)", boss_x_off=-2, boss_y_off=-66, desk_y_off=-28),
    render_scene("bg_office.jpg", "boss_manager_peek.png", "hands_type.png",
                 ["prop_monitor_excel.png", "prop_phone_on.png", "prop_coffee.png", "prop_note.png"],
                 "L5 Office (AI+Excel)", boss_x_off=-6, boss_y_off=-92, desk_y_off=-30),
    render_scene("bg_home_night.jpg", "boss_mom_peek.png", "hands_sleep.png",
                 ["prop_phone_hot.png", "prop_earphone.png", "prop_console.png", "prop_snack.png"],
                 "L6 Home 2AM (AI Mom)", boss_x_off=-2, boss_y_off=-66, desk_y_off=-28),
]

# Arrange 5 panels in 1 horizontal strip (5 * 300 x 534 = 1500 x 534)
pw, ph = 300, 534
sheet = Image.new("RGB", (pw * len(panels), ph), (15, 23, 42))
for idx, p in enumerate(panels):
    sheet.paste(p.resize((pw, ph), Image.Resampling.LANCZOS), (idx * pw, 0))
sheet.save(OUT_PATH, "JPEG", quality=88)
print("[PASS] Saved QA contact sheet:", OUT_PATH)
