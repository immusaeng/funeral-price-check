# 공유 그림 web/og.png (1200x630) 생성
Add-Type -AssemblyName System.Drawing
$b = New-Object System.Drawing.Bitmap 1200, 630
$g = [System.Drawing.Graphics]::FromImage($b)
$g.TextRenderingHint = 'AntiAliasGridFit'
$g.Clear([System.Drawing.ColorTranslator]::FromHtml('#f2f5f6'))
$ink = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml('#182a33'))
$pine = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml('#17604f'))
$big = New-Object System.Drawing.Font('Malgun Gothic', 64, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
$small = New-Object System.Drawing.Font('Malgun Gothic', 32, [System.Drawing.FontStyle]::Regular, [System.Drawing.GraphicsUnit]::Pixel)
$g.DrawString("AI가 말한 장례식장,`n빈소 값은 얼마일까", $big, $ink, 90, 140)
$g.FillRectangle($pine, 260, 430, 420, 18)
$g.DrawString('출처: GenRank.com · 보건복지부 공개 가격', $small, $pine, 90, 500)
$b.Save((Join-Path $PSScriptRoot 'og.png'), [System.Drawing.Imaging.ImageFormat]::Png)
