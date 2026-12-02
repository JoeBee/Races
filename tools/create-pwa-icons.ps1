$ErrorActionPreference = "Stop"

Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$srcPath = Join-Path $root "assets\burning-man-242-bib.jpg"
$iconsDir = Join-Path $root "icons"
$icoOutPath = Join-Path $root "favicon.ico"

if (!(Test-Path $srcPath)) {
  throw "Source image not found at $srcPath"
}

New-Item -ItemType Directory -Force -Path $iconsDir | Out-Null

$srcBitmap = [System.Drawing.Bitmap]::new($srcPath)

function New-SquareBibBitmap([System.Drawing.Bitmap]$bmp, [int]$size, [double]$paddingRatio) {
  $newBmp = New-Object System.Drawing.Bitmap($size, $size)
  $g = [System.Drawing.Graphics]::FromImage($newBmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality

  # Fill background with the app's navy theme color so maskable & rounded crops look seamless
  $bgBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 15, 23, 42))
  $g.FillRectangle($bgBrush, 0, 0, $size, $size)
  $bgBrush.Dispose()

  # Preserve natural bib aspect ratio inside the safe zone
  $avail = $size * (1.0 - 2.0 * $paddingRatio)
  $scale = [Math]::Min($avail / $bmp.Width, $avail / $bmp.Height)
  $drawW = [int][Math]::Round($bmp.Width * $scale)
  $drawH = [int][Math]::Round($bmp.Height * $scale)
  $drawX = [int][Math]::Round(($size - $drawW) / 2.0)
  $drawY = [int][Math]::Round(($size - $drawH) / 2.0)

  $g.DrawImage($bmp, $drawX, $drawY, $drawW, $drawH)
  $g.Dispose()
  return $newBmp
}

function Save-ResizedPng([System.Drawing.Bitmap]$bmp, [int]$size, [string]$outPath, [double]$paddingRatio = 0.08) {
  $sq = New-SquareBibBitmap $bmp $size $paddingRatio
  $sq.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $sq.Dispose()
}

function Save-MultiSizeIco([System.Drawing.Bitmap]$bmp, [int[]]$sizes, [string]$outPath) {
  $pngBlobs = @()
  foreach ($sz in $sizes) {
    $sq = New-SquareBibBitmap $bmp $sz 0.04
    $ms = New-Object System.IO.MemoryStream
    $sq.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    $pngBlobs += ,($ms.ToArray())
    $ms.Dispose()
    $sq.Dispose()
  }

  $fs = [System.IO.File]::Create($outPath)
  $bw = New-Object System.IO.BinaryWriter($fs)
  # ICONDIR header: reserved(0), type(1=ICO), count
  $bw.Write([UInt16]0)
  $bw.Write([UInt16]1)
  $bw.Write([UInt16]$sizes.Count)

  $offset = 6 + (16 * $sizes.Count)
  for ($i = 0; $i -lt $sizes.Count; $i++) {
    $sz = $sizes[$i]
    $blob = $pngBlobs[$i]
    $dimByte = if ($sz -ge 256) { [byte]0 } else { [byte]$sz }
    $bw.Write($dimByte)            # width
    $bw.Write($dimByte)            # height
    $bw.Write([byte]0)             # color palette
    $bw.Write([byte]0)             # reserved
    $bw.Write([UInt16]1)           # color planes
    $bw.Write([UInt16]32)          # bits per pixel
    $bw.Write([UInt32]$blob.Length)# image data size
    $bw.Write([UInt32]$offset)     # image data offset
    $offset += $blob.Length
  }

  foreach ($blob in $pngBlobs) {
    $bw.Write($blob)
  }
  $bw.Flush()
  $bw.Dispose()
  $fs.Dispose()
}

# PWA/Android recommended sizes (8% padding keeps the full bib inside maskable safe zones)
Save-ResizedPng $srcBitmap 192 (Join-Path $iconsDir "icon-192.png") 0.08
Save-ResizedPng $srcBitmap 512 (Join-Path $iconsDir "icon-512.png") 0.08

# iOS home screen icon (180x180)
Save-ResizedPng $srcBitmap 180 (Join-Path $iconsDir "apple-touch-icon.png") 0.07

# 256px fallback icon
Save-ResizedPng $srcBitmap 256 (Join-Path $iconsDir "icon-256.png") 0.08

# Browser tab favicon.ico (16, 32, 48, 64px PNG-encoded frames)
Save-MultiSizeIco $srcBitmap @(16, 32, 48, 64) $icoOutPath

$srcBitmap.Dispose()

Write-Host "Generated PWA icons in $iconsDir and updated $icoOutPath"
