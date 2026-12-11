"""
生成《老师就在我后面》4 大宇宙背景图 + 3 张新增巡视者透明底探头立绘，并压缩优化现有主背景：
- 背景图（assets/resources/textures/bg/，750x1334 优化 JPG Q78，每张 ~70-115 KB）：
  1. bg_campus_wide.jpg（保留原 AI 主背景并无损观感压缩，从 501 KB 降至 ~95 KB）
  2. bg_campus_night.jpg（基于原 AI 主背景重绘晚自习暖光与窗外深蓝星空夜色）
  3. bg_dorm.jpg（大学寝室：浅蓝白墙 + 软木布告栏 + 寝室门小窗 + 原木书桌）
  4. bg_office.jpg（职场格子间：灰白隔断 + 深色 KPI 看板 + 玻璃门 + 现代办公桌）
  5. bg_home_night.jpg（凌晨两点卧室：深蓝昏暗墙面 + 门缝暖光 + 卡通棉被床桌）
- 巡视者立绘（assets/resources/textures/boss/，320x320 透明底 PNG，2x 超采样抗锯齿）：
  1. boss_dorm_peek.png（宿管阿姨）
  2. boss_manager_peek.png（职场老板）
  3. boss_mom_peek.png（深夜查房老妈）
"""
import math
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

BG_DIR = r"d:\小游戏-agy开发\assets\resources\textures\bg"
BOSS_DIR = r"d:\小游戏-agy开发\assets\resources\textures\boss"
os.makedirs(BG_DIR, exist_ok=True)
os.makedirs(BOSS_DIR, exist_ok=True)

W, H = 750, 1334
S = 2  # 2x supersampling for crisp anti-aliased cartoon linework
SW, SH = W * S, H * S
INK = (58, 38, 24, 255)


def save_jpg(img: Image.Image, path: str, quality: int = 78) -> None:
    img.convert("RGB").resize((W, H), Image.Resampling.LANCZOS).save(
        path, "JPEG", quality=quality, optimize=True, progressive=True
    )


def optimize_campus_day_and_night() -> None:
    wide_path = os.path.join(BG_DIR, "bg_campus_wide.jpg")
    orig = Image.open(wide_path).convert("RGB").resize((W, H), Image.Resampling.LANCZOS)

    # 1. Generate bg_campus_night.jpg BEFORE compressing wide (from crisp source)
    arr = np.array(orig, dtype=np.float32)

    # Warm evening fluorescent grade: slightly cooler shadows, warm golden midtones
    yy, xx = np.mgrid[0:H, 0:W]
    # Soft lamp spotlight centered on the desk (x=375, y=720)
    dist_desk = np.sqrt(((xx - 375.0) / 420.0) ** 2 + ((yy - 680.0) / 620.0) ** 2)
    vignette = np.clip(1.02 - 0.24 * (dist_desk ** 1.6), 0.68, 1.04)

    night = np.empty_like(arr)
    night[:, :, 0] = np.clip(arr[:, :, 0] * 0.88 * vignette + 10.0, 0, 255)
    night[:, :, 1] = np.clip(arr[:, :, 1] * 0.81 * vignette + 4.0, 0, 255)
    night[:, :, 2] = np.clip(arr[:, :, 2] * 0.68 * vignette + 14.0, 0, 255)

    # Replace back-door glass pane with deep starry night sky
    # Glass window in bg_campus_wide.jpg sits around x=528..658, y=162..326
    wx0, wy0, wx1, wy1 = 528, 162, 658, 326
    night_img = Image.fromarray(night.astype(np.uint8), "RGB")
    draw = ImageDraw.Draw(night_img, "RGBA")
    for row in range(wy0, wy1):
        t = (row - wy0) / max(1, wy1 - wy0)
        r = int(16 + 18 * t)
        g = int(26 + 24 * t)
        b = int(66 + 38 * t)
        draw.line([(wx0, row), (wx1, row)], fill=(r, g, b, 255))
    # Crescent moon + twinkling stars outside window
    draw.ellipse([554, 186, 584, 216], fill=(254, 243, 199, 245))
    draw.ellipse([564, 182, 592, 210], fill=(20, 32, 76, 255))
    for sx, sy, sr in [(614, 194, 2), (636, 212, 3), (598, 232, 2), (550, 244, 2), (628, 258, 2), (576, 272, 2)]:
        draw.ellipse([sx - sr, sy - sr, sx + sr, sy + sr], fill=(254, 249, 195, 230))
    # Subtle window muntin + diagonal glass reflection
    draw.line([(wx0 + 18, wy1 - 10), (wx1 - 18, wy0 + 16)], fill=(255, 255, 255, 36), width=12)
    draw.line([(wx0 + 42, wy1 - 10), (wx1 - 4, wy0 + 36)], fill=(255, 255, 255, 24), width=6)
    draw.rectangle([wx0, wy0, wx1, wy1], outline=(82, 52, 32, 255), width=4)

    # Subtle fluorescent tube glow bar at top center
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([120, -90, 630, 170], fill=(255, 238, 175, 42))
    glow = glow.filter(ImageFilter.GaussianBlur(30))
    night_img = Image.alpha_composite(night_img.convert("RGBA"), glow).convert("RGB")

    save_jpg(night_img, os.path.join(BG_DIR, "bg_campus_night.jpg"), quality=78)
    # 2. Re-save optimized bg_campus_wide.jpg (~95 KB instead of 501 KB)
    save_jpg(orig, wide_path, quality=78)


def draw_perspective_floor(draw: ImageDraw.ImageDraw, floor_y: int, base_col, line_col, tile_cols=6, tile_rows=6) -> None:
    draw.rectangle([0, floor_y, SW, SH], fill=base_col)
    # Perspective vertical tile lines converging softly toward center top
    vp_x, vp_y = SW * 0.5, floor_y - 680 * S
    for i in range(-3, tile_cols + 4):
        bx = (i / tile_cols) * SW
        # intersect ray from (vp_x, vp_y) through (bx, SH) at y = floor_y
        t = (floor_y - vp_y) / (SH - vp_y)
        tx = vp_x + (bx - vp_x) * t
        draw.line([(tx, floor_y), (bx, SH)], fill=line_col, width=3)
    # Horizontal tile lines with gentle perspective spacing
    for r in range(1, tile_rows + 1):
        frac = (r / tile_rows) ** 1.35
        y = int(floor_y + frac * (SH - floor_y))
        draw.line([(0, y), (SW, y)], fill=line_col, width=3)


def draw_centered_desk(
    draw: ImageDraw.ImageDraw,
    top_col,
    top_shade,
    front_col,
    drawer_col,
    leg_col,
    metal_col,
    is_bed: bool = False,
) -> None:
    """Draws the exact centered desk/bed-table matching bg_campus_wide.jpg coordinates."""
    # Ground shadow under desk
    draw.rounded_rectangle([140 * S, 1020 * S, 610 * S, 1150 * S], radius=36 * S, fill=(20, 18, 28, 45))

    if is_bed:
        # Cozy midnight bed/folding bed-desk surface with cartoon quilt fold
        top_poly = [(184 * S, 692 * S), (566 * S, 692 * S), (618 * S, 846 * S), (132 * S, 846 * S)]
        draw.polygon(top_poly, fill=top_col, outline=INK)
        draw.line(top_poly + [top_poly[0]], fill=INK, width=6)
        # Soft quilt highlight wave
        draw.polygon([(205 * S, 712 * S), (545 * S, 712 * S), (578 * S, 782 * S), (172 * S, 782 * S)], fill=top_shade)
        # Thick rounded front quilt lip
        draw.rounded_rectangle([132 * S, 834 * S, 618 * S, 868 * S], radius=12 * S, fill=front_col, outline=INK, width=6)
        # Under-pillow / under-bed hollow dark storage slot (aligned with ZONE_DRAWER at y=856..938)
        draw.rounded_rectangle([176 * S, 864 * S, 574 * S, 956 * S], radius=12 * S, fill=drawer_col, outline=INK, width=6)
        # Bed side posts
        draw.rounded_rectangle([156 * S, 864 * S, 186 * S, 1142 * S], radius=8 * S, fill=leg_col, outline=INK, width=5)
        draw.rounded_rectangle([564 * S, 864 * S, 594 * S, 1142 * S], radius=8 * S, fill=leg_col, outline=INK, width=5)
        # Quilt side drapes
        draw.line([(240 * S, 712 * S), (224 * S, 830 * S)], fill=(30, 58, 138, 120), width=5)
        draw.line([(510 * S, 712 * S), (526 * S, 830 * S)], fill=(30, 58, 138, 120), width=5)
        return

    # Back legs (subtle depth)
    draw.rectangle([208 * S, 940 * S, 232 * S, 1054 * S], fill=leg_col, outline=INK, width=4)
    draw.rectangle([518 * S, 940 * S, 542 * S, 1054 * S], fill=leg_col, outline=INK, width=4)
    # Crossbars
    draw.line([(178 * S, 1082 * S), (220 * S, 1020 * S)], fill=metal_col, width=14)
    draw.line([(178 * S, 1082 * S), (220 * S, 1020 * S)], fill=INK, width=4)
    draw.line([(572 * S, 1082 * S), (530 * S, 1020 * S)], fill=metal_col, width=14)
    draw.line([(572 * S, 1082 * S), (530 * S, 1020 * S)], fill=INK, width=4)

    # Drawer cavity box (exact match to ZONE_DRAWER y=856..938, x=192..558)
    draw.rounded_rectangle([176 * S, 854 * S, 574 * S, 948 * S], radius=10 * S, fill=front_col, outline=INK, width=6)
    draw.rounded_rectangle([194 * S, 862 * S, 556 * S, 938 * S], radius=8 * S, fill=drawer_col, outline=INK, width=5)
    # Inner drawer depth ceiling shadow
    draw.rectangle([198 * S, 865 * S, 552 * S, 886 * S], fill=(20, 15, 10, 75))

    # Front legs
    draw.rounded_rectangle([160 * S, 856 * S, 188 * S, 1146 * S], radius=6 * S, fill=leg_col, outline=INK, width=5)
    draw.rounded_rectangle([562 * S, 856 * S, 590 * S, 1146 * S], radius=6 * S, fill=leg_col, outline=INK, width=5)
    # Rubber leg feet
    draw.rectangle([158 * S, 1132 * S, 190 * S, 1152 * S], fill=(92, 76, 66, 255), outline=INK, width=4)
    draw.rectangle([560 * S, 1132 * S, 592 * S, 1152 * S], fill=(92, 76, 66, 255), outline=INK, width=4)

    # Trapezoidal tabletop
    top_poly = [(188 * S, 694 * S), (562 * S, 694 * S), (614 * S, 842 * S), (136 * S, 842 * S)]
    draw.polygon(top_poly, fill=top_col)
    # Subtle soft highlight on upper tabletop
    draw.polygon([(204 * S, 706 * S), (546 * S, 706 * S), (574 * S, 774 * S), (176 * S, 774 * S)], fill=top_shade)
    draw.line(top_poly + [top_poly[0]], fill=INK, width=6)
    # Front tabletop edge thickness
    draw.rounded_rectangle([136 * S, 832 * S, 614 * S, 862 * S], radius=10 * S, fill=front_col, outline=INK, width=6)


def draw_door_with_window(draw: ImageDraw.ImageDraw, door_col, trim_col, glass_top, glass_bot, frame_col=None) -> None:
    """Draws the right-side door & peek window aligned to BossWindowSprite (center x=593, y=249)."""
    fc = frame_col or trim_col
    # Outer door frame
    draw.rectangle([476 * S, 100 * S, 710 * S, 560 * S], fill=fc, outline=INK, width=6)
    # Inner door leaf
    draw.rectangle([494 * S, 116 * S, 692 * S, 558 * S], fill=door_col, outline=INK, width=5)
    # Glass peek window (x=525..661, y=166..328)
    wx0, wy0, wx1, wy1 = 525 * S, 166 * S, 661 * S, 328 * S
    draw.rectangle([wx0 - 8 * S, wy0 - 8 * S, wx1 + 8 * S, wy1 + 8 * S], fill=trim_col, outline=INK, width=5)
    for row in range(wy0, wy1, 2):
        t = (row - wy0) / max(1, wy1 - wy0)
        c = tuple(int(glass_top[i] + (glass_bot[i] - glass_top[i]) * t) for i in range(3)) + (255,)
        draw.line([(wx0, row), (wx1, row)], fill=c, width=2)
    # Glass sheen diagonal
    draw.polygon([(wx0 + 14 * S, wy1), (wx0 + 44 * S, wy1), (wx1, wy0 + 30 * S), (wx1, wy0 + 6 * S)], fill=(255, 255, 255, 65))
    draw.rectangle([wx0, wy0, wx1, wy1], outline=INK, width=5)
    # Door handle
    draw.rounded_rectangle([506 * S, 344 * S, 526 * S, 396 * S], radius=6 * S, fill=(210, 214, 220, 255), outline=INK, width=4)
    draw.ellipse([509 * S, 352 * S, 523 * S, 366 * S], fill=(245, 247, 250, 255), outline=INK, width=3)


def gen_dorm_bg() -> None:
    img = Image.new("RGBA", (SW, SH), (228, 240, 250, 255))
    d = ImageDraw.Draw(img, "RGBA")
    # Wall gradient & wainscoting
    d.rectangle([0, 0, SW, 560 * S], fill=(226, 240, 250, 255))
    d.rectangle([0, 365 * S, SW, 560 * S], fill=(208, 228, 244, 255))
    d.rectangle([0, 358 * S, SW, 376 * S], fill=(176, 206, 228, 255), outline=INK, width=4)
    d.rectangle([0, 540 * S, SW, 562 * S], fill=(166, 134, 102, 255), outline=INK, width=4)

    # Top-left dorm bulletin / memo board (dark teal-slate so white BoardTextHost text pops!)
    d.rounded_rectangle([-10 * S, 108 * S, 356 * S, 408 * S], radius=8 * S, fill=(196, 146, 94, 255), outline=INK, width=6)
    d.rectangle([0, 124 * S, 340 * S, 392 * S], fill=(52, 92, 118, 255), outline=INK, width=5)
    # Cute decorative magnets on corners
    d.ellipse([20 * S, 140 * S, 40 * S, 160 * S], fill=(251, 191, 36, 255), outline=INK, width=3)
    d.ellipse([306 * S, 140 * S, 326 * S, 160 * S], fill=(248, 113, 113, 255), outline=INK, width=3)

    # Top-right dorm door with hallway light window
    draw_door_with_window(
        d,
        door_col=(182, 208, 226, 255),
        trim_col=(142, 174, 198, 255),
        glass_top=(255, 248, 220, 255),
        glass_bot=(232, 214, 172, 255),
    )

    # Floor & light-birch dorm study desk
    draw_perspective_floor(d, 560 * S, (236, 241, 246, 255), (194, 206, 218, 255))
    draw_centered_desk(
        d,
        top_col=(224, 194, 152, 255),
        top_shade=(236, 210, 172, 255),
        front_col=(196, 162, 118, 255),
        drawer_col=(118, 92, 64, 255),
        leg_col=(190, 202, 214, 255),
        metal_col=(148, 163, 184, 255),
    )
    save_jpg(img, os.path.join(BG_DIR, "bg_dorm.jpg"), quality=78)


def gen_office_bg() -> None:
    img = Image.new("RGBA", (SW, SH), (235, 240, 245, 255))
    d = ImageDraw.Draw(img, "RGBA")
    # Modern office wall + glass cubicle band
    d.rectangle([0, 0, SW, 560 * S], fill=(236, 241, 246, 255))
    # Subtle vertical cubicle seams
    for x in (390 * S, 456 * S):
        d.line([(x, 0), (x, 558 * S)], fill=(208, 216, 224, 255), width=4)
    d.rectangle([0, 386 * S, SW, 560 * S], fill=(218, 226, 234, 255))
    d.rectangle([0, 380 * S, SW, 394 * S], fill=(166, 178, 192, 255), outline=INK, width=4)
    d.rectangle([0, 542 * S, SW, 562 * S], fill=(116, 128, 142, 255), outline=INK, width=4)

    # Top-left dark KPI / sprint board (great contrast for white level title!)
    d.rounded_rectangle([-10 * S, 108 * S, 356 * S, 408 * S], radius=8 * S, fill=(148, 163, 184, 255), outline=INK, width=6)
    d.rectangle([0, 122 * S, 342 * S, 394 * S], fill=(45, 62, 82, 255), outline=INK, width=5)
    # Tiny upward chart icon in bottom corner of board
    d.line([(26 * S, 370 * S), (58 * S, 352 * S), (82 * S, 360 * S), (112 * S, 336 * S)], fill=(74, 222, 128, 200), width=5)

    # Top-right modern aluminum frosted office door
    draw_door_with_window(
        d,
        door_col=(204, 214, 224, 255),
        trim_col=(136, 148, 164, 255),
        glass_top=(224, 242, 254, 255),
        glass_bot=(186, 220, 242, 255),
        frame_col=(110, 124, 140, 255),
    )

    # Office carpet tiles & modern sleek workstation desk
    draw_perspective_floor(d, 560 * S, (226, 232, 238, 255), (196, 205, 214, 255))
    draw_centered_desk(
        d,
        top_col=(236, 238, 240, 255),
        top_shade=(248, 250, 252, 255),
        front_col=(188, 198, 210, 255),
        drawer_col=(72, 84, 98, 255),
        leg_col=(100, 116, 139, 255),
        metal_col=(71, 85, 105, 255),
    )
    save_jpg(img, os.path.join(BG_DIR, "bg_office.jpg"), quality=78)


def gen_home_night_bg() -> None:
    img = Image.new("RGBA", (SW, SH), (28, 38, 68, 255))
    d = ImageDraw.Draw(img, "RGBA")
    # Midnight dim indigo bedroom wall
    d.rectangle([0, 0, SW, 560 * S], fill=(32, 44, 78, 255))
    # Subtle star wallpaper pattern
    for sx, sy in [(80, 62), (190, 44), (310, 72), (420, 56), (426, 220), (412, 340), (70, 470), (220, 460), (360, 480)]:
        d.ellipse([(sx - 4) * S, (sy - 4) * S, (sx + 4) * S, (sy + 4) * S], fill=(96, 122, 178, 90))
    d.rectangle([0, 540 * S, SW, 562 * S], fill=(64, 52, 74, 255), outline=INK, width=4)

    # Top-left framed poster / night wallboard
    d.rounded_rectangle([-10 * S, 108 * S, 356 * S, 408 * S], radius=8 * S, fill=(92, 74, 114, 255), outline=INK, width=6)
    d.rectangle([0, 122 * S, 342 * S, 394 * S], fill=(22, 31, 58, 255), outline=INK, width=5)
    # Cute moon sticker in top-left corner of frame
    d.ellipse([22 * S, 138 * S, 52 * S, 168 * S], fill=(253, 224, 71, 210))
    d.ellipse([32 * S, 134 * S, 58 * S, 160 * S], fill=(22, 31, 58, 255))

    # Top-right bedroom door with bright warm amber hallway light peeking through!
    draw_door_with_window(
        d,
        door_col=(92, 68, 56, 255),
        trim_col=(70, 50, 42, 255),
        glass_top=(255, 226, 138, 255),
        glass_bot=(245, 184, 88, 255),
    )
    # Warm light spill halo around bedroom door window
    halo = Image.new("RGBA", (SW, SH), (0, 0, 0, 0))
    hd = ImageDraw.Draw(halo)
    hd.ellipse([485 * S, 130 * S, 705 * S, 365 * S], fill=(255, 210, 115, 55))
    halo = halo.filter(ImageFilter.GaussianBlur(28 * S))
    img = Image.alpha_composite(img, halo)
    d = ImageDraw.Draw(img, "RGBA")

    # Cozy dim floor & midnight cartoon bed-desk
    draw_perspective_floor(d, 560 * S, (42, 50, 82, 255), (30, 36, 62, 255))
    draw_centered_desk(
        d,
        top_col=(59, 98, 168, 255),
        top_shade=(78, 122, 198, 255),
        front_col=(42, 72, 132, 255),
        drawer_col=(22, 32, 62, 255),
        leg_col=(96, 72, 56, 255),
        metal_col=(71, 85, 105, 255),
        is_bed=True,
    )
    save_jpg(img, os.path.join(BG_DIR, "bg_home_night.jpg"), quality=78)


def draw_boss_base(d: ImageDraw.ImageDraw, skin=(248, 206, 174, 255), skin_shade=(230, 178, 144, 255), sill_col=(186, 142, 96, 255)) -> None:
    """Common head/ears/hands-gripping-ledge template matching boss_teacher_peek.png (640x640 canvas)."""
    # Ears
    d.ellipse([162, 272, 218, 356], fill=skin, outline=INK, width=10)
    d.ellipse([422, 272, 478, 356], fill=skin, outline=INK, width=10)
    # Head oval
    d.ellipse([186, 142, 454, 446], fill=skin, outline=INK, width=11)
    # Chin cel-shade
    d.arc([204, 344, 436, 436], start=18, end=162, fill=skin_shade, width=16)


def draw_suspicious_face(d: ImageDraw.ImageDraw, glasses: bool = False, lipstick: bool = False) -> None:
    # Sharp squinting suspicious eyes
    for ex0, ex1, px in [(226, 300, 266), (340, 414, 374)]:
        d.rounded_rectangle([ex0, 286, ex1, 320], radius=14, fill=(255, 255, 255, 255), outline=INK, width=7)
        d.ellipse([px - 14, 290, px + 14, 318], fill=(38, 26, 18, 255))
        d.ellipse([px - 6, 294, px + 2, 302], fill=(255, 255, 255, 255))
        # Upper heavy eyelid line
        d.line([(ex0 - 6, 288), (ex1 + 6, 292)], fill=INK, width=9)

    # Furrowed stern eyebrows
    d.line([(216, 256), (302, 276)], fill=INK, width=14)
    d.line([(424, 256), (338, 276)], fill=INK, width=14)

    # Nose
    d.arc([304, 326, 336, 366], start=20, end=160, fill=INK, width=7)

    # Suspicious stern frown
    mouth_col = (196, 82, 82, 255) if lipstick else INK
    d.arc([276, 386, 364, 424], start=198, end=342, fill=mouth_col, width=9)

    if glasses:
        d.rounded_rectangle([208, 268, 312, 338], radius=16, fill=(255, 255, 255, 42), outline=(30, 34, 42, 255), width=10)
        d.rounded_rectangle([328, 268, 432, 338], radius=16, fill=(255, 255, 255, 42), outline=(30, 34, 42, 255), width=10)
        d.line([(312, 298), (328, 298)], fill=(30, 34, 42, 255), width=10)


def draw_ledge_and_hands(d: ImageDraw.ImageDraw, sill_col=(186, 142, 96, 255), skin=(248, 206, 174, 255)) -> None:
    # Wooden window ledge across bottom
    d.rectangle([28, 542, 612, 588], fill=sill_col, outline=INK, width=10)
    # Left & right gripping fingers
    for base_x in (92, 438):
        for i in range(4):
            fx = base_x + i * 28
            d.rounded_rectangle([fx, 502, fx + 28, 566], radius=12, fill=skin, outline=INK, width=7)


def save_boss_png(img: Image.Image, filename: str) -> None:
    out = img.resize((320, 320), Image.Resampling.LANCZOS)
    out.save(os.path.join(BOSS_DIR, filename), "PNG", optimize=True)


def gen_boss_portraits() -> None:
    # 1. boss_dorm_peek.png (宿管阿姨)
    img = Image.new("RGBA", (640, 640), (0, 0, 0, 0))
    d = ImageDraw.Draw(img, "RGBA")
    # Back wavy bob hair
    d.ellipse([142, 112, 498, 412], fill=(66, 52, 48, 255), outline=INK, width=11)
    # Shoulders + teal cardigan + white shirt collar
    d.rounded_rectangle([72, 426, 568, 578], radius=96, fill=(44, 116, 134, 255), outline=INK, width=11)
    d.polygon([(242, 426), (320, 514), (398, 426)], fill=(248, 250, 252, 255), outline=INK)
    d.line([(242, 426), (320, 514), (398, 426)], fill=INK, width=8)
    draw_boss_base(d)
    # Wavy Auntie bangs
    for cx, cy, r in [(208, 176, 56), (284, 148, 62), (366, 150, 62), (434, 180, 54)]:
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(66, 52, 48, 255), outline=INK, width=9)
    # Hair highlight curl
    d.arc([238, 132, 344, 198], start=190, end=330, fill=(116, 98, 92, 255), width=8)
    draw_suspicious_face(d, glasses=False, lipstick=True)
    # Small yellow flashlight peeking on right shoulder
    d.rounded_rectangle([476, 424, 536, 512], radius=12, fill=(234, 179, 8, 255), outline=INK, width=8)
    d.ellipse([482, 404, 530, 434], fill=(254, 249, 195, 255), outline=INK, width=6)
    draw_ledge_and_hands(d, sill_col=(176, 142, 108, 255))
    save_boss_png(img, "boss_dorm_peek.png")

    # 2. boss_manager_peek.png (职场老板)
    img = Image.new("RGBA", (640, 640), (0, 0, 0, 0))
    d = ImageDraw.Draw(img, "RGBA")
    # Dark navy suit shoulders + white shirt + crimson tie
    d.rounded_rectangle([66, 426, 574, 578], radius=88, fill=(36, 52, 84, 255), outline=INK, width=11)
    d.polygon([(240, 426), (320, 544), (400, 426)], fill=(255, 255, 255, 255), outline=INK)
    d.line([(240, 426), (320, 544), (400, 426)], fill=INK, width=8)
    # Red tie
    d.polygon([(304, 446), (336, 446), (344, 548), (296, 548)], fill=(220, 38, 38, 255), outline=INK)
    d.line([(304, 446), (336, 446), (344, 548), (296, 548), (304, 446)], fill=INK, width=7)
    draw_boss_base(d)
    # Neat slicked executive hair with slight gray temples
    d.chord([176, 118, 464, 304], start=178, end=362, fill=(48, 44, 46, 255), outline=INK, width=10)
    d.polygon([(184, 212), (242, 224), (206, 286)], fill=(48, 44, 46, 255))
    d.polygon([(456, 212), (398, 224), (434, 286)], fill=(48, 44, 46, 255))
    d.line([(250, 148), (396, 162)], fill=(120, 126, 138, 255), width=8)
    draw_suspicious_face(d, glasses=True, lipstick=False)
    draw_ledge_and_hands(d, sill_col=(148, 163, 184, 255))
    save_boss_png(img, "boss_manager_peek.png")

    # 3. boss_mom_peek.png (深夜查房老妈)
    img = Image.new("RGBA", (640, 640), (0, 0, 0, 0))
    d = ImageDraw.Draw(img, "RGBA")
    # Casual top hair bun + side hair
    d.ellipse([256, 54, 384, 158], fill=(54, 38, 34, 255), outline=INK, width=10)
    d.rounded_rectangle([264, 116, 376, 142], radius=10, fill=(244, 114, 182, 255), outline=INK, width=6)
    d.ellipse([162, 124, 478, 412], fill=(54, 38, 34, 255), outline=INK, width=10)
    # Cozy pink patterned pajamas
    d.rounded_rectangle([76, 428, 564, 578], radius=96, fill=(244, 166, 192, 255), outline=INK, width=11)
    for px, py in [(144, 488), (206, 514), (434, 510), (496, 482), (242, 468), (396, 470)]:
        d.ellipse([px - 10, py - 10, px + 10, py + 10], fill=(255, 241, 246, 220))
    d.polygon([(256, 428), (320, 496), (384, 428)], fill=(255, 232, 240, 255), outline=INK)
    d.line([(256, 428), (320, 496), (384, 428)], fill=INK, width=8)
    draw_boss_base(d)
    # Soft side-swept bangs
    d.chord([182, 134, 458, 286], start=185, end=355, fill=(54, 38, 34, 255), outline=INK, width=10)
    d.polygon([(292, 184), (320, 246), (344, 184)], fill=(248, 206, 174, 255))
    draw_suspicious_face(d, glasses=False, lipstick=False)
    draw_ledge_and_hands(d, sill_col=(146, 108, 78, 255))
    save_boss_png(img, "boss_mom_peek.png")


if __name__ == "__main__":
    optimize_campus_day_and_night()
    gen_dorm_bg()
    gen_office_bg()
    gen_home_night_bg()
    gen_boss_portraits()

    print("[PASS] Universe backgrounds:")
    for f in sorted(os.listdir(BG_DIR)):
        if f.endswith(".jpg"):
            p = os.path.join(BG_DIR, f)
            im = Image.open(p)
            print(f"  - {f:22s} {im.size[0]}x{im.size[1]}  {os.path.getsize(p)/1024:6.1f} KB")
    print("[PASS] Boss peek portraits:")
    for f in sorted(os.listdir(BOSS_DIR)):
        if f.endswith(".png"):
            p = os.path.join(BOSS_DIR, f)
            im = Image.open(p)
            print(f"  - {f:22s} {im.size[0]}x{im.size[1]}  {os.path.getsize(p)/1024:6.1f} KB")
