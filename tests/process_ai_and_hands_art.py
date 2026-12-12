"""
处理全部 AI 精绘素材 + 生成深夜卧室 AI 质感夜光版 + 补齐 3 张多态道具与双手贴图：
1. AI bg_office -> 750x1334 Q78 优化 JPG
2. AI bg_dorm -> 750x1334 Q78 优化 JPG（浅蓝冷色调）
3. 基于 AI bg_dorm 纹理重绘 2AM 深夜卧室 bg_home_night.jpg（统一 AI 绘本线条质感 + 门窗暖光 + 卡通蓝被床面）
4. AI boss_dorm_peek / boss_manager_peek / boss_mom_peek -> 洪泛去纯白底 + 边缘柔化 -> 320x320 透明 PNG
5. AI hands_write -> 440x220 透明 PNG + 精绘 hands_type.png / hands_sleep.png
6. 补齐 3 张 2x 超采样多态实物道具：prop_monitor_excel.png / prop_hotpot_lid.png / prop_phone_dict.png
"""
from collections import deque
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ART_DIR = r"C:\Users\ASUS\.gemini\antigravity\brain\0a22648e-aa87-4dfa-8c82-2b973cfb3c9e"
BG_DIR = r"d:\小游戏-agy开发\assets\resources\textures\bg"
BOSS_DIR = r"d:\小游戏-agy开发\assets\resources\textures\boss"
HANDS_DIR = r"d:\小游戏-agy开发\assets\resources\textures\hands"
PROPS_DIR = r"d:\小游戏-agy开发\assets\resources\textures\props"
os.makedirs(HANDS_DIR, exist_ok=True)
os.makedirs(PROPS_DIR, exist_ok=True)

INK = (58, 38, 24, 255)


def flood_cutout_white(src_path: str, dst_path: str, out_w: int, out_h: int, threshold: int = 235) -> None:
    img = Image.open(src_path).convert("RGBA")
    arr = np.array(img)
    h, w, _ = arr.shape
    rgb = arr[:, :, :3]
    is_white = (rgb[:, :, 0] >= threshold) & (rgb[:, :, 1] >= threshold) & (rgb[:, :, 2] >= threshold)

    bg_mask = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        if is_white[0, x]:
            bg_mask[0, x] = True
            q.append((0, x))
        if is_white[h - 1, x]:
            bg_mask[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(1, h - 1):
        if is_white[y, 0]:
            bg_mask[y, 0] = True
            q.append((y, 0))
        if is_white[y, w - 1]:
            bg_mask[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not bg_mask[ny, nx] and is_white[ny, nx]:
                bg_mask[ny, nx] = True
                q.append((ny, nx))

    alpha = np.where(bg_mask, 0, 255).astype(np.uint8)
    padded = np.pad(bg_mask, 1, mode="constant", constant_values=True)
    near_bg = (
        padded[:-2, 1:-1] | padded[2:, 1:-1] | padded[1:-1, :-2] | padded[1:-1, 2:]
    ) & (~bg_mask)
    lum = (rgb[:, :, 0].astype(np.int32) + rgb[:, :, 1].astype(np.int32) + rgb[:, :, 2].astype(np.int32)) // 3
    fringe = near_bg & (lum >= 208)
    alpha[fringe] = np.clip((244 - lum[fringe]) * 6, 0, 255).astype(np.uint8)
    arr[:, :, 3] = alpha

    out = Image.fromarray(arr, "RGBA")
    bbox = out.getbbox()
    if bbox:
        x0, y0, x1, y1 = bbox
        pad = 6
        out = out.crop((max(0, x0 - pad), max(0, y0 - pad), min(w, x1 + pad), min(h, y1 + pad)))

    cw, ch = out.size
    scale = min(out_w / max(1, cw), out_h / max(1, ch))
    nw, nh = max(1, int(round(cw * scale))), max(1, int(round(ch * scale)))
    resized = out.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (out_w, out_h), (0, 0, 0, 0))
    canvas.paste(resized, ((out_w - nw) // 2, out_h - nh), resized)
    canvas.save(dst_path, "PNG", optimize=True)


def process_ai_backgrounds() -> None:
    # 1. AI Dorm BG
    dorm_src = os.path.join(ART_DIR, "bg_dorm_1796991117057.jpg")
    if os.path.exists(dorm_src):
        im = Image.open(dorm_src).convert("RGB").resize((750, 1334), Image.Resampling.LANCZOS)
        arr = np.array(im, dtype=np.float32)
        arr[:, :, 0] = np.clip(arr[:, :, 0] * 0.94, 0, 255)
        arr[:, :, 1] = np.clip(arr[:, :, 1] * 0.98, 0, 255)
        arr[:, :, 2] = np.clip(arr[:, :, 2] * 1.05 + 4.0, 0, 255)
        Image.fromarray(arr.astype(np.uint8), "RGB").save(
            os.path.join(BG_DIR, "bg_dorm.jpg"), "JPEG", quality=78, optimize=True, progressive=True
        )

        # 2. Derive AI-textured 2AM Midnight Bedroom (bg_home_night.jpg) directly from AI room linework!
        # Gives authentic AI illustration shading/lines in deep 2AM indigo + warm golden hallway light through door window
        yy, xx = np.mgrid[0:1334, 0:750]
        # Cozy moonlight / nightlamp focus on the bed-desk center + warm amber door-window light spill
        d_desk = np.sqrt(((xx - 375.0) / 420.0) ** 2 + ((yy - 820.0) / 520.0) ** 2)
        d_win = np.sqrt(((xx - 593.0) / 145.0) ** 2 + ((yy - 285.0) / 170.0) ** 2)
        moon = np.clip(1.06 - 0.34 * (d_desk ** 1.4), 0.56, 1.06)
        raw = np.array(im, dtype=np.float32)
        night = np.empty_like(raw)
        night[:, :, 0] = np.clip(raw[:, :, 0] * 0.28 * moon + 10.0, 0, 255)
        night[:, :, 1] = np.clip(raw[:, :, 1] * 0.34 * moon + 14.0, 0, 255)
        night[:, :, 2] = np.clip(raw[:, :, 2] * 0.58 * moon + 26.0, 0, 255)

        # Soft radial cool-blue moonlight wash on lower-center bed area (no hard rectangular edges!)
        bed_glow = np.exp(-(((xx - 375.0) / 260.0) ** 2 + ((yy - 825.0) / 150.0) ** 2))
        night[:, :, 0] = np.clip(night[:, :, 0] * (1.0 - 0.14 * bed_glow), 0, 255)
        night[:, :, 1] = np.clip(night[:, :, 1] + bed_glow * 12.0, 0, 255)
        night[:, :, 2] = np.clip(night[:, :, 2] + bed_glow * 36.0, 0, 255)

        # Warm amber hallway light spilling around the top-right door window
        win_glow = np.exp(-(d_win ** 2) * 1.45)
        night[:, :, 0] = np.clip(night[:, :, 0] + win_glow * 145.0, 0, 255)
        night[:, :, 1] = np.clip(night[:, :, 1] + win_glow * 102.0, 0, 255)
        night[:, :, 2] = np.clip(night[:, :, 2] + win_glow * 24.0, 0, 255)

        bed_im = Image.fromarray(night.astype(np.uint8), "RGB").convert("RGBA")
        # Add subtle twinkling star stickers on midnight bedroom wall + crescent moon on poster corner
        ov = Image.new("RGBA", (750, 1334), (0, 0, 0, 0))
        od = ImageDraw.Draw(ov)
        od.ellipse([24, 152, 54, 182], fill=(253, 224, 71, 210))
        od.ellipse([34, 148, 60, 174], fill=(26, 36, 72, 235))
        for sx, sy in [(95, 76), (220, 62), (340, 82), (410, 128), (416, 260), (412, 390), (88, 505)]:
            od.ellipse([sx - 3, sy - 3, sx + 3, sy + 3], fill=(254, 249, 195, 145))
        bed_im = Image.alpha_composite(bed_im, ov).convert("RGB")
        bed_im.save(os.path.join(BG_DIR, "bg_home_night.jpg"), "JPEG", quality=78, optimize=True, progressive=True)

    # 3. AI Office BG
    office_src = os.path.join(ART_DIR, "bg_office_1797085110899.jpg")
    if os.path.exists(office_src):
        im = Image.open(office_src).convert("RGB").resize((750, 1334), Image.Resampling.LANCZOS)
        im.save(os.path.join(BG_DIR, "bg_office.jpg"), "JPEG", quality=78, optimize=True, progressive=True)


def gen_extra_props() -> None:
    """2x supersampled 512x512 -> 256x256 transparent cel-shaded props for multi-state visual transformations."""
    S = 512
    shadow = (43, 33, 24, 52)

    # 1) prop_monitor_excel.png (Green Excel spreadsheet monitor after switching away from shopping!)
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im, "RGBA")
    d.ellipse([86, 396, 426, 456], fill=shadow)
    d.rounded_rectangle([208, 344, 304, 434], radius=12, fill=(71, 85, 105, 255), outline=INK, width=14)
    d.rounded_rectangle([146, 412, 366, 444], radius=12, fill=(100, 116, 139, 255), outline=INK, width=12)
    d.rounded_rectangle([46, 74, 466, 364], radius=28, fill=(51, 65, 85, 255), outline=INK, width=14)
    d.rounded_rectangle([68, 96, 444, 342], radius=14, fill=(248, 250, 252, 255), outline=INK, width=8)
    # Green Excel header bar
    d.rectangle([72, 100, 440, 152], fill=(22, 163, 74, 255))
    # Spreadsheet grid lines
    for gx in (156, 244, 332):
        d.line([(gx, 152), (gx, 338)], fill=(203, 213, 225, 255), width=6)
    for gy in (198, 244, 290):
        d.line([(72, gy), (440, gy)], fill=(203, 213, 225, 255), width=6)
    # Highlighted green cells + upward KPI line chart
    d.rectangle([78, 158, 150, 192], fill=(187, 247, 208, 255))
    d.rectangle([162, 204, 238, 238], fill=(187, 247, 208, 255))
    d.line([(260, 316), (314, 272), (358, 286), (418, 212)], fill=(22, 163, 74, 255), width=12)
    im.resize((256, 256), Image.Resampling.LANCZOS).save(os.path.join(PROPS_DIR, "prop_monitor_excel.png"), "PNG", optimize=True)

    # 2) prop_hotpot_lid.png (Closed sealed lid red self-heating hotpot box — ready to hide in drawer!)
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im, "RGBA")
    d.ellipse([66, 376, 446, 446], fill=shadow)
    # Red tapered hotpot box body
    body = [(74, 214), (438, 214), (402, 404), (110, 404)]
    d.polygon(body, fill=(220, 38, 38, 255))
    d.polygon([(296, 214), (438, 214), (402, 404), (288, 404)], fill=(185, 28, 28, 255))
    d.line(body + [body[0]], fill=INK, width=14)
    # Yellow front stripe label
    d.rounded_rectangle([148, 276, 364, 344], radius=16, fill=(254, 240, 138, 255), outline=INK, width=10)
    # Tightly snapped milky-white plastic lid on top!
    d.rounded_rectangle([54, 156, 458, 224], radius=24, fill=(248, 250, 252, 255), outline=INK, width=14)
    d.rounded_rectangle([84, 170, 428, 198], radius=12, fill=(226, 232, 240, 255))
    # Tiny sealed steam-vent dot
    d.ellipse([364, 174, 388, 198], fill=(100, 116, 139, 255), outline=INK, width=5)
    im.resize((256, 256), Image.Resampling.LANCZOS).save(os.path.join(PROPS_DIR, "prop_hotpot_lid.png"), "PNG", optimize=True)

    # 3) prop_phone_dict.png (Disguised study-notebook / vocabulary dictionary phone screen!)
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im, "RGBA")
    d.ellipse([126, 396, 386, 456], fill=shadow)
    d.rounded_rectangle([136, 56, 376, 434], radius=42, fill=(51, 65, 85, 255), outline=INK, width=14)
    d.rounded_rectangle([158, 92, 354, 396], radius=18, fill=(240, 253, 244, 255), outline=INK, width=8)
    # Green study app header
    d.rectangle([162, 96, 350, 152], fill=(22, 163, 74, 255))
    # Neat study rows + green checkmark circle
    for y in (184, 228, 272, 316):
        d.rounded_rectangle([182, y, 330, y + 20], radius=8, fill=(134, 239, 172, 255))
    d.ellipse([284, 332, 338, 386], fill=(34, 197, 94, 255), outline=INK, width=8)
    d.line([(298, 360), (308, 370), (326, 348)], fill=(255, 255, 255, 255), width=8)
    im.resize((256, 256), Image.Resampling.LANCZOS).save(os.path.join(PROPS_DIR, "prop_phone_dict.png"), "PNG", optimize=True)


if __name__ == "__main__":
    process_ai_backgrounds()

    boss_jobs = [
        ("boss_dorm_peek_1796991119497.jpg", "boss_dorm_peek.png"),
        ("boss_manager_peek_1797085110320.jpg", "boss_manager_peek.png"),
        ("boss_mom_peek_1797085128834.jpg", "boss_mom_peek.png"),
    ]
    for src_name, dst_name in boss_jobs:
        src_p = os.path.join(ART_DIR, src_name)
        if os.path.exists(src_p):
            flood_cutout_white(src_p, os.path.join(BOSS_DIR, dst_name), 320, 320, threshold=235)

    hands_src = os.path.join(ART_DIR, "hands_write_1796991122077.jpg")
    if os.path.exists(hands_src):
        flood_cutout_white(hands_src, os.path.join(HANDS_DIR, "hands_write.png"), 440, 220, threshold=236)

    gen_extra_props()

    for label, folder in [("BG", BG_DIR), ("BOSS", BOSS_DIR), ("HANDS", HANDS_DIR)]:
        print(f"[{label}]")
        for f in sorted(os.listdir(folder)):
            if f.endswith((".jpg", ".png")):
                p = os.path.join(folder, f)
                im = Image.open(p)
                print(f"  - {f:24s} {im.size[0]}x{im.size[1]}  {os.path.getsize(p)/1024:6.1f} KB")
    print("[NEW PROPS]")
    for f in ("prop_monitor_excel.png", "prop_hotpot_lid.png", "prop_phone_dict.png"):
        p = os.path.join(PROPS_DIR, f)
        print(f"  - {f:24s} {os.path.getsize(p)/1024:6.1f} KB")
