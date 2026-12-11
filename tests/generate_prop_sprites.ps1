Add-Type -AssemblyName System.Drawing

$propsDir = "d:\小游戏-agy开发\assets\resources\textures\props"
$bossDir  = "d:\小游戏-agy开发\assets\resources\textures\boss"
New-Item -ItemType Directory -Force -Path $propsDir, $bossDir | Out-Null

# 1) Flood-fill white background knockout for AI-generated JPGs -> crisp transparent PNGs
function Convert-WhiteBgToTransparentPng([string]$srcPath, [string]$dstPath, [int]$outSize = 256, [int]$threshold = 236) {
    if (-not (Test-Path $srcPath)) { Write-Host "Skip missing: $srcPath"; return }
    $orig = New-Object System.Drawing.Bitmap($srcPath)
    $bmp = New-Object System.Drawing.Bitmap($orig.Width, $orig.Height, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.DrawImage($orig, 0, 0, $orig.Width, $orig.Height)
    $g.Dispose()
    $orig.Dispose()

    $w = $bmp.Width
    $h = $bmp.Height
    $visited = New-Object 'bool[]' ($w * $h)
    $q = New-Object 'System.Collections.Generic.Queue[int]'

    # Seed from all 4 border edges
    for ($x = 0; $x -lt $w; $x++) {
        $q.Enqueue($x); $visited[$x] = $true
        $idx2 = ($h - 1) * $w + $x
        $q.Enqueue($idx2); $visited[$idx2] = $true
    }
    for ($y = 1; $y -lt $h - 1; $y++) {
        $i1 = $y * $w; $q.Enqueue($i1); $visited[$i1] = $true
        $i2 = $y * $w + ($w - 1); $q.Enqueue($i2); $visited[$i2] = $true
    }

    while ($q.Count -gt 0) {
        $idx = $q.Dequeue()
        $px = $idx % $w
        $py = [int][Math]::Floor($idx / $w)
        $c = $bmp.GetPixel($px, $py)
        if ($c.R -ge $threshold -and $c.G -ge $threshold -and $c.B -ge $threshold) {
            $bmp.SetPixel($px, $py, [System.Drawing.Color]::FromArgb(0, 255, 255, 255))
            if ($px -gt 0) { $n = $idx - 1; if (-not $visited[$n]) { $visited[$n] = $true; $q.Enqueue($n) } }
            if ($px -lt $w - 1) { $n = $idx + 1; if (-not $visited[$n]) { $visited[$n] = $true; $q.Enqueue($n) } }
            if ($py -gt 0) { $n = $idx - $w; if (-not $visited[$n]) { $visited[$n] = $true; $q.Enqueue($n) } }
            if ($py -lt $h - 1) { $n = $idx + $w; if (-not $visited[$n]) { $visited[$n] = $true; $q.Enqueue($n) } }
        }
    }

    # Resize cleanly to $outSize x $outSize
    $out = New-Object System.Drawing.Bitmap($outSize, $outSize, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $og = [System.Drawing.Graphics]::FromImage($out)
    $og.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $og.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $og.Clear([System.Drawing.Color]::Transparent)
    $og.DrawImage($bmp, 0, 0, $outSize, $outSize)
    $og.Dispose()
    $bmp.Dispose()
    $out.Save($dstPath, [System.Drawing.Imaging.ImageFormat]::Png)
    $out.Dispose()
    Write-Host "[CUTOUT PNG] $dstPath"
}

Convert-WhiteBgToTransparentPng "$propsDir\prop_phone_on.jpg" "$propsDir\prop_phone_on.png" 256 232
Convert-WhiteBgToTransparentPng "$propsDir\prop_hotpot_open.jpg" "$propsDir\prop_hotpot_open.png" 256 232
Convert-WhiteBgToTransparentPng "$bossDir\boss_teacher_peek.jpg" "$bossDir\boss_teacher_peek.png" 320 235

# Helper to create a 256x256 cel-shaded cartoon PNG sprite
function New-Sprite([string]$filePath, [scriptblock]$drawFn) {
    $bmp = New-Object System.Drawing.Bitmap(256, 256, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.Clear([System.Drawing.Color]::Transparent)
    & $drawFn $g
    $g.Dispose()
    $bmp.Save($filePath, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
}

function Add-RoundRectPath([float]$x, [float]$y, [float]$w, [float]$h, [float]$r) {
    $p = New-Object System.Drawing.Drawing2D.GraphicsPath
    $d = $r * 2
    $p.AddArc($x, $y, $d, $d, 180, 90)
    $p.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
    $p.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
    $p.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
    $p.CloseFigure()
    return $p
}

$inkColor = [System.Drawing.Color]::FromArgb(255, 58, 38, 24)
$inkPen   = New-Object System.Drawing.Pen($inkColor, 8)
$inkPen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
$inkThin  = New-Object System.Drawing.Pen($inkColor, 5)
$inkThin.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
$shadowBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(55, 43, 33, 24))

# --- ZONE: Hanging Schoolbag (left side of desk) ---
New-Sprite "$propsDir\zone_bag.png" { param($g)
    # Metal hook + strap loop
    $hookPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 100, 116, 139), 10)
    $g.DrawArc($hookPen, 106, 14, 44, 44, 180, 220)
    $strapPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 30, 64, 175), 14)
    $g.DrawArc($strapPen, 88, 26, 80, 66, 180, 180)
    $g.DrawArc($inkThin, 82, 20, 92, 74, 180, 180)
    # Main backpack body
    $body = Add-RoundRectPath 44 64 168 172 34
    $g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 59, 130, 246))), $body)
    # Cel shade right half
    $shade = Add-RoundRectPath 148 68 60 164 26
    $g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(75, 30, 58, 138))), $shade)
    $g.DrawPath($inkPen, $body)
    # Front zipper pocket
    $pocket = Add-RoundRectPath 64 134 128 84 18
    $g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 96, 165, 250))), $pocket)
    $g.DrawPath($inkPen, $pocket)
    # Zipper line + yellow pull tab
    $g.DrawLine($inkThin, 74, 154, 182, 154)
    $g.FillEllipse((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 250, 204, 21))), 154, 146, 22, 22)
    $g.DrawEllipse($inkThin, 154, 146, 22, 22)
    # White badge patch
    $patch = Add-RoundRectPath 94 86 68 32 8
    $g.FillPath([System.Drawing.Brushes]::White, $patch)
    $g.DrawPath($inkThin, $patch)
}

# --- ZONE: Hanging Plastic Trash Bag (right side of desk) ---
New-Sprite "$propsDir\zone_trash.png" { param($g)
    # Two knotted handle loops hanging from hook
    $bagColor = [System.Drawing.Color]::FromArgb(255, 71, 85, 105)
    $bagLight = [System.Drawing.Color]::FromArgb(255, 100, 116, 139)
    $bagDark  = [System.Drawing.Color]::FromArgb(255, 51, 65, 85)
    $pts = @(
        (New-Object System.Drawing.PointF(108, 22)),
        (New-Object System.Drawing.PointF(148, 22)),
        (New-Object System.Drawing.PointF(156, 70)),
        (New-Object System.Drawing.PointF(204, 116)),
        (New-Object System.Drawing.PointF(198, 216)),
        (New-Object System.Drawing.PointF(146, 238)),
        (New-Object System.Drawing.PointF(88, 236)),
        (New-Object System.Drawing.PointF(54, 204)),
        (New-Object System.Drawing.PointF(62, 112)),
        (New-Object System.Drawing.PointF(100, 70))
    )
    $g.FillPolygon((New-Object System.Drawing.SolidBrush($bagColor)), $pts)
    # Highlights & creases
    $g.FillEllipse((New-Object System.Drawing.SolidBrush($bagLight)), 76, 110, 44, 96)
    $g.FillEllipse((New-Object System.Drawing.SolidBrush($bagDark)), 138, 124, 48, 92)
    $g.DrawPolygon($inkPen, $pts)
    # Knot tie + opening rim
    $g.FillEllipse((New-Object System.Drawing.SolidBrush($bagDark)), 94, 58, 68, 24)
    $g.DrawEllipse($inkThin, 94, 58, 68, 24)
    # Crinkle lines
    $g.DrawLine($inkThin, 92, 132, 110, 198)
    $g.DrawLine($inkThin, 152, 128, 146, 206)
}

# --- PROP: Locked Phone ---
New-Sprite "$propsDir\prop_phone_off.png" { param($g)
    $g.TranslateTransform(128, 128); $g.RotateTransform(-12); $g.TranslateTransform(-128, -128)
    $g.FillEllipse($shadowBrush, 68, 194, 124, 34)
    $body = Add-RoundRectPath 68 30 120 192 22
    $g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 51, 65, 85))), $body)
    $g.DrawPath($inkPen, $body)
    $scr = Add-RoundRectPath 80 48 96 152 10
    $g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 15, 23, 42))), $scr)
    # Diagonal glass reflection
    $g.DrawLine((New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(95, 255, 255, 255), 10)), 94, 102, 146, 56)
    $g.DrawLine((New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(65, 255, 255, 255), 6)), 104, 126, 158, 78)
}

# --- PROP: Overheated Phone ---
New-Sprite "$propsDir\prop_phone_hot.png" { param($g)
    $g.FillEllipse($shadowBrush, 68, 196, 124, 32)
    $body = Add-RoundRectPath 68 42 120 182 22
    $g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 220, 38, 38))), $body)
    $g.DrawPath($inkPen, $body)
    $scr = Add-RoundRectPath 80 58 96 144 10
    $g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 127, 29, 29))), $scr)
    $heatPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 251, 146, 60), 9)
    $heatPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round; $heatPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $g.DrawBezier($heatPen, 92, 42, 76, 26, 108, 16, 92, 4)
    $g.DrawBezier($heatPen, 128, 38, 112, 22, 144, 12, 128, 2)
    $g.DrawBezier($heatPen, 164, 42, 148, 26, 180, 16, 164, 4)
}

# --- PROP: Open Colorful Manga ---
New-Sprite "$propsDir\prop_manga.png" { param($g)
    $g.TranslateTransform(128, 128); $g.RotateTransform(8); $g.TranslateTransform(-128, -128)
    $g.FillEllipse($shadowBrush, 24, 184, 210, 40)
    $cover = Add-RoundRectPath 24 46 208 156 14
    $g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 239, 68, 68))), $cover)
    $g.DrawPath($inkPen, $cover)
    # Left & right open comic pages
    $pL = Add-RoundRectPath 36 56 88 134 6
    $pR = Add-RoundRectPath 132 56 88 134 6
    $g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 255, 251, 235))), $pL)
    $g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 255, 251, 235))), $pR)
    $g.DrawPath($inkThin, $pL); $g.DrawPath($inkThin, $pR)
    # Vibrant comic panels
    $g.FillRectangle((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 250, 204, 21))), 46, 68, 68, 52)
    $g.DrawRectangle($inkThin, 46, 68, 68, 52)
    $g.FillRectangle((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 56, 189, 248))), 46, 130, 68, 48)
    $g.DrawRectangle($inkThin, 46, 130, 68, 48)
    $g.FillRectangle((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 251, 146, 60))), 142, 68, 68, 110)
    $g.DrawRectangle($inkThin, 142, 68, 68, 110)
    # Action burst star on right page
    $star = @(
        (New-Object System.Drawing.PointF(176, 84)), (New-Object System.Drawing.PointF(186, 108)),
        (New-Object System.Drawing.PointF(204, 114)), (New-Object System.Drawing.PointF(188, 128)),
        (New-Object System.Drawing.PointF(194, 152)), (New-Object System.Drawing.PointF(176, 138)),
        (New-Object System.Drawing.PointF(158, 152)), (New-Object System.Drawing.PointF(164, 128)),
        (New-Object System.Drawing.PointF(148, 114)), (New-Object System.Drawing.PointF(166, 108))
    )
    $g.FillPolygon([System.Drawing.Brushes]::Yellow, $star)
    $g.DrawPolygon($inkThin, $star)
}

# --- PROP: Red Wired Earphones ---
New-Sprite "$propsDir\prop_earphone.png" { param($g)
    $g.FillEllipse($shadowBrush, 42, 188, 174, 34)
    # Coiled cable
    $cordPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 248, 250, 252), 11)
    $g.DrawBezier($inkPen, 68, 124, 24, 190, 120, 232, 146, 178)
    $g.DrawBezier($cordPen, 68, 124, 24, 190, 120, 232, 146, 178)
    $g.DrawBezier($inkPen, 188, 124, 224, 196, 136, 226, 146, 178)
    $g.DrawBezier($cordPen, 188, 124, 224, 196, 136, 226, 146, 178)
    # Headband arc
    $bandPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 244, 63, 94), 16)
    $g.DrawArc($inkPen, 54, 36, 148, 136, 180, 180)
    $g.DrawArc($bandPen, 54, 36, 148, 136, 180, 180)
    # Ear cups
    $cL = Add-RoundRectPath 34 94 44 68 18
    $cR = Add-RoundRectPath 178 94 44 68 18
    $g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 225, 29, 72))), $cL)
    $g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 225, 29, 72))), $cR)
    $g.DrawPath($inkPen, $cL); $g.DrawPath($inkPen, $cR)
}

# --- PROP: Spicy Snack Bag ---
New-Sprite "$propsDir\prop_snack.png" { param($g)
    $g.TranslateTransform(128, 128); $g.RotateTransform(-10); $g.TranslateTransform(-128, -128)
    $g.FillEllipse($shadowBrush, 46, 196, 168, 34)
    $bag = @(
        (New-Object System.Drawing.PointF(54, 42)), (New-Object System.Drawing.PointF(204, 42)),
        (New-Object System.Drawing.PointF(192, 206)), (New-Object System.Drawing.PointF(66, 206))
    )
    $g.FillPolygon((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 249, 115, 22))), $bag)
    $g.FillPolygon((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 234, 88, 12))), @(
        (New-Object System.Drawing.PointF(142, 42)), (New-Object System.Drawing.PointF(204, 42)),
        (New-Object System.Drawing.PointF(192, 206)), (New-Object System.Drawing.PointF(138, 206))
    ))
    $g.DrawPolygon($inkPen, $bag)
    # Red chili oval emblem
    $g.FillEllipse((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 220, 38, 38))), 76, 86, 104, 72)
    $g.DrawEllipse($inkThin, 76, 86, 104, 72)
    $g.FillEllipse((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 254, 240, 138))), 96, 106, 64, 32)
}

# --- PROP: Folded Paper Note ---
New-Sprite "$propsDir\prop_note.png" { param($g)
    $g.TranslateTransform(128, 128); $g.RotateTransform(-8); $g.TranslateTransform(-128, -128)
    $g.FillEllipse($shadowBrush, 42, 186, 174, 34)
    $pts = @(
        (New-Object System.Drawing.PointF(44, 46)), (New-Object System.Drawing.PointF(186, 46)),
        (New-Object System.Drawing.PointF(214, 78)), (New-Object System.Drawing.PointF(214, 202)),
        (New-Object System.Drawing.PointF(44, 202))
    )
    $g.FillPolygon((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 254, 249, 195))), $pts)
    $g.DrawPolygon($inkPen, $pts)
    # Folded corner
    $g.FillPolygon((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 253, 224, 71))), @(
        (New-Object System.Drawing.PointF(186, 46)), (New-Object System.Drawing.PointF(214, 78)), (New-Object System.Drawing.PointF(186, 78))
    ))
    $g.DrawPolygon($inkThin, @(
        (New-Object System.Drawing.PointF(186, 46)), (New-Object System.Drawing.PointF(214, 78)), (New-Object System.Drawing.PointF(186, 78))
    ))
    $linePen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 148, 163, 184), 5)
    $g.DrawLine($linePen, 66, 98, 184, 98)
    $g.DrawLine($linePen, 66, 128, 176, 128)
    $g.DrawLine((New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 220, 38, 38), 6)), 66, 160, 162, 160)
}

# --- PROP: Closed Green Textbook ---
New-Sprite "$propsDir\prop_book_closed.png" { param($g)
    $g.FillEllipse($shadowBrush, 42, 194, 176, 34)
    # Thick white page edge at bottom
    $pages = Add-RoundRectPath 52 178 156 32 8
    $g.FillPath([System.Drawing.Brushes]::White, $pages)
    $g.DrawPath($inkPen, $pages)
    # Green cover
    $cov = Add-RoundRectPath 46 34 162 156 14
    $g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 22, 163, 74))), $cov)
    $g.DrawPath($inkPen, $cov)
    # White title plate
    $lbl = Add-RoundRectPath 74 62 108 52 8
    $g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 255, 253, 247))), $lbl)
    $g.DrawPath($inkThin, $lbl)
    # Yellow swipe hint arrow on cover
    $arrPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 254, 240, 138), 8)
    $g.DrawLine($arrPen, 84, 150, 166, 150)
    $g.DrawLine($arrPen, 146, 134, 166, 150)
    $g.DrawLine($arrPen, 146, 166, 166, 150)
}

# --- PROP: Open Textbook ---
New-Sprite "$propsDir\prop_book_open.png" { param($g)
    $g.FillEllipse($shadowBrush, 20, 188, 216, 36)
    $l = Add-RoundRectPath 24 44 102 152 10
    $r = Add-RoundRectPath 130 44 102 152 10
    $g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 255, 253, 247))), $l)
    $g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 255, 253, 247))), $r)
    $g.DrawPath($inkPen, $l); $g.DrawPath($inkPen, $r)
    $hl = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 34, 197, 94), 8)
    $g.DrawLine($hl, 42, 80, 108, 80); $g.DrawLine($hl, 148, 80, 214, 80)
    $g.DrawLine($inkThin, 42, 114, 106, 114); $g.DrawLine($inkThin, 148, 114, 210, 114)
    $g.DrawLine($inkThin, 42, 148, 96, 148); $g.DrawLine($inkThin, 148, 148, 200, 148)
}

# --- PROP: 2L Water Bottle + Gel Pen ---
New-Sprite "$propsDir\prop_cup_2l.png" { param($g)
    $g.FillEllipse($shadowBrush, 54, 204, 144, 30)
    # Handle
    $g.DrawArc($inkPen, 156, 86, 44, 86, 270, 180)
    # Bottle body
    $b = Add-RoundRectPath 64 60 108 158 24
    $g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 56, 189, 248))), $b)
    $g.FillRectangle((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 14, 165, 233))), 72, 126, 92, 84)
    $g.DrawPath($inkPen, $b)
    # Cap
    $cap = Add-RoundRectPath 86 28 64 34 10
    $g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 2, 132, 199))), $cap)
    $g.DrawPath($inkPen, $cap)
    # Black pen leaning beside
    $g.DrawLine((New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 30, 41, 59), 12)), 204, 58, 186, 210)
}

# --- PROP: Red Chili Oil Puddle ---
New-Sprite "$propsDir\prop_oil.png" { param($g)
    $b1 = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(215, 239, 68, 68))
    $b2 = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(225, 249, 115, 22))
    $g.FillEllipse($b1, 32, 88, 128, 96)
    $g.FillEllipse($b2, 102, 74, 118, 98)
    $g.FillEllipse($b1, 74, 124, 116, 72)
    $g.FillEllipse([System.Drawing.Brushes]::White, 76, 106, 26, 14)
    $g.FillEllipse([System.Drawing.Brushes]::White, 152, 98, 22, 12)
}

# --- PROP: White Smoke Clouds ---
New-Sprite "$propsDir\prop_smoke.png" { param($g)
    $c1 = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(235, 241, 245, 249))
    $c2 = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(245, 255, 255, 255))
    $g.FillEllipse($c1, 34, 96, 106, 92); $g.DrawEllipse($inkThin, 34, 96, 106, 92)
    $g.FillEllipse($c2, 86, 56, 118, 106); $g.DrawEllipse($inkThin, 86, 56, 118, 106)
    $g.FillEllipse($c1, 118, 106, 98, 84); $g.DrawEllipse($inkThin, 118, 106, 98, 84)
}

# --- PROP: Mini Electric Fan ---
New-Sprite "$propsDir\prop_fan.png" { param($g)
    $g.FillEllipse($shadowBrush, 72, 204, 112, 28)
    $h = Add-RoundRectPath 104 146 48 76 14
    $g.FillPath([System.Drawing.Brushes]::White, $h); $g.DrawPath($inkPen, $h)
    $g.FillEllipse((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 96, 165, 250))), 52, 28, 152, 140)
    $g.DrawEllipse($inkPen, 52, 28, 152, 140)
    $g.FillEllipse((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 254, 240, 138))), 106, 76, 44, 44)
    $g.DrawEllipse($inkThin, 106, 76, 44, 44)
}

# --- PROP: Orange Cat ---
New-Sprite "$propsDir\prop_cat.png" { param($g)
    $g.FillEllipse($shadowBrush, 44, 198, 168, 32)
    $catB = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 251, 146, 60))
    $g.FillPolygon($catB, @((New-Object System.Drawing.PointF(54, 98)), (New-Object System.Drawing.PointF(76, 30)), (New-Object System.Drawing.PointF(114, 78))))
    $g.DrawPolygon($inkPen, @((New-Object System.Drawing.PointF(54, 98)), (New-Object System.Drawing.PointF(76, 30)), (New-Object System.Drawing.PointF(114, 78))))
    $g.FillPolygon($catB, @((New-Object System.Drawing.PointF(202, 98)), (New-Object System.Drawing.PointF(180, 30)), (New-Object System.Drawing.PointF(142, 78))))
    $g.DrawPolygon($inkPen, @((New-Object System.Drawing.PointF(202, 98)), (New-Object System.Drawing.PointF(180, 30)), (New-Object System.Drawing.PointF(142, 78))))
    $g.FillEllipse($catB, 42, 68, 172, 146); $g.DrawEllipse($inkPen, 42, 68, 172, 146)
    $g.FillEllipse([System.Drawing.Brushes]::Black, 86, 120, 20, 22)
    $g.FillEllipse([System.Drawing.Brushes]::Black, 150, 120, 20, 22)
    $g.FillEllipse([System.Drawing.Brushes]::White, 90, 124, 7, 7)
    $g.FillEllipse([System.Drawing.Brushes]::White, 154, 124, 7, 7)
}

# --- PROP: Retro Handheld Console ---
New-Sprite "$propsDir\prop_console.png" { param($g)
    $g.FillEllipse($shadowBrush, 24, 186, 208, 34)
    $c = Add-RoundRectPath 24 68 208 124 30
    $g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 139, 92, 246))), $c)
    $g.DrawPath($inkPen, $c)
    $s = Add-RoundRectPath 76 86 104 86 10
    $g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 56, 189, 248))), $s)
    $g.DrawPath($inkThin, $s)
    $g.FillEllipse([System.Drawing.Brushes]::Yellow, 40, 118, 24, 24)
    $g.FillEllipse([System.Drawing.Brushes]::Red, 194, 108, 18, 18)
    $g.FillEllipse([System.Drawing.Brushes]::LimeGreen, 194, 134, 18, 18)
}

# --- PROP: 2000W Hairdryer ---
New-Sprite "$propsDir\prop_dryer.png" { param($g)
    $h = Add-RoundRectPath 116 124 44 96 14
    $g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 251, 207, 232))), $h)
    $g.DrawPath($inkPen, $h)
    $nozzle = @(
        (New-Object System.Drawing.PointF(36, 62)), (New-Object System.Drawing.PointF(196, 48)),
        (New-Object System.Drawing.PointF(196, 136)), (New-Object System.Drawing.PointF(36, 122))
    )
    $g.FillPolygon((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 236, 72, 153))), $nozzle)
    $g.DrawPolygon($inkPen, $nozzle)
}

# --- PROP: Milk Tea Cup ---
New-Sprite "$propsDir\prop_coffee.png" { param($g)
    $g.FillEllipse($shadowBrush, 66, 204, 124, 28)
    $g.DrawLine((New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 30, 41, 59), 12)), 148, 24, 136, 86)
    $cup = @(
        (New-Object System.Drawing.PointF(66, 76)), (New-Object System.Drawing.PointF(190, 76)),
        (New-Object System.Drawing.PointF(172, 214)), (New-Object System.Drawing.PointF(84, 214))
    )
    $g.FillPolygon((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 254, 243, 199))), $cup)
    $g.DrawPolygon($inkPen, $cup)
    $lid = Add-RoundRectPath 56 58 144 26 10
    $g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 180, 83, 9))), $lid)
    $g.DrawPath($inkPen, $lid)
}

# --- PROP: Office Shopping Monitor ---
New-Sprite "$propsDir\prop_monitor_shop.png" { param($g)
    $stand = Add-RoundRectPath 104 176 48 44 6
    $g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 71, 85, 105))), $stand)
    $g.DrawPath($inkPen, $stand)
    $mon = Add-RoundRectPath 24 38 208 144 16
    $g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 249, 115, 22))), $mon)
    $g.DrawPath($inkPen, $mon)
    $g.FillRectangle([System.Drawing.Brushes]::White, 42, 60, 74, 52)
    $g.FillRectangle([System.Drawing.Brushes]::White, 132, 60, 80, 52)
    $g.FillRectangle((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 254, 240, 138))), 42, 126, 170, 36)
}

# --- PROP: School Uniform Jacket ---
New-Sprite "$propsDir\prop_jacket.png" { param($g)
    $pts = @(
        (New-Object System.Drawing.PointF(68, 42)), (New-Object System.Drawing.PointF(188, 42)),
        (New-Object System.Drawing.PointF(228, 108)), (New-Object System.Drawing.PointF(186, 134)),
        (New-Object System.Drawing.PointF(186, 214)), (New-Object System.Drawing.PointF(70, 214)),
        (New-Object System.Drawing.PointF(70, 134)), (New-Object System.Drawing.PointF(28, 108))
    )
    $g.FillPolygon((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 29, 78, 216))), $pts)
    $g.DrawPolygon($inkPen, $pts)
    $g.DrawLine((New-Object System.Drawing.Pen([System.Drawing.Color]::White, 10)), 128, 46, 128, 210)
}

# --- PROP: Folded Quilt ---
New-Sprite "$propsDir\prop_quilt.png" { param($g)
    $q = Add-RoundRectPath 26 56 204 148 28
    $g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 96, 165, 250))), $q)
    $g.DrawPath($inkPen, $q)
    $g.DrawLine($inkThin, 34, 130, 222, 130)
}

Write-Host "[ALL SPRITES READY]"
Get-ChildItem $propsDir -Filter "*.png" | Measure-Object | ForEach-Object { Write-Host "Total transparent prop PNGs:" $_.Count }
