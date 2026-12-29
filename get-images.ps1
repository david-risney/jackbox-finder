<#
  Downloads game and party pack artwork from the Jackbox Games Wiki (jackboxgames.fandom.com)
  into .\img and updates games.json so the site uses them.
  Run from the jackbox-finder folder:   powershell -ExecutionPolicy Bypass -File .\get-images.ps1
  Safe to re-run: files already downloaded are skipped. Use -Force to re-download everything.
  Artwork belongs to Jackbox Games; keep it for personal use.
#>
param([switch]$Force)
$ErrorActionPreference = 'Stop'
$api = 'https://jackboxgames.fandom.com/api.php'
$ua  = 'JackboxFinder/1.0 (personal PWA)'
$root = $PSScriptRoot
$img = Join-Path $root 'img'
New-Item -ItemType Directory -Force -Path $img | Out-Null

function Get-WikiImageUrl([string]$title) {
  # 1) exact page title (redirects followed), 2) wiki search fallback
  $q = @{ action='query'; format='json'; prop='pageimages'; piprop='original'; redirects=1; titles=$title }
  $r = Invoke-RestMethod -Uri $api -Body $q -UserAgent $ua
  foreach ($p in $r.query.pages.PSObject.Properties.Value) { if ($p.original.source) { return $p.original.source } }
  $q = @{ action='query'; format='json'; prop='pageimages'; piprop='original'; generator='search'; gsrsearch=$title; gsrlimit=1; gsrnamespace=0 }
  $r = Invoke-RestMethod -Uri $api -Body $q -UserAgent $ua
  foreach ($p in $r.query.pages.PSObject.Properties.Value) { if ($p.original.source) { return $p.original.source } }
  return $null
}

function Save-Image([string]$title, [string]$slug) {
  $existing = Get-ChildItem $img -Filter "$slug.*" -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($existing -and -not $Force) { return "img/$($existing.Name)" }
  try {
    $url = Get-WikiImageUrl $title
    if (-not $url) { Write-Warning "No image found for '$title'"; return $null }
    $ext = [IO.Path]::GetExtension(([uri]$url).AbsolutePath.Split('/revision')[0])
    if (-not $ext) { $ext = '.png' }
    $file = Join-Path $img "$slug$ext"
    Invoke-WebRequest -Uri $url -OutFile $file -UserAgent $ua -UseBasicParsing
    Write-Host "OK   $title"
    Start-Sleep -Milliseconds 300   # be polite to the wiki
    return "img/$slug$ext"
  } catch { Write-Warning "Failed '$title': $($_.Exception.Message)"; return $null }
}

function Slug([string]$s) { ($s.ToLower() -replace "[^a-z0-9]+", '-').Trim('-') }

$jsonPath = Join-Path $root 'games.json'
$data = [IO.File]::ReadAllText($jsonPath, [Text.Encoding]::UTF8) | ConvertFrom-Json

foreach ($g in $data.games) {
  $title = if ($g.wiki) { $g.wiki } else { $g.name }
  $path = Save-Image $title (Slug $g.name)
  if ($path) { $g | Add-Member -NotePropertyName image -NotePropertyValue $path -Force }
}

$packTitles = [ordered]@{ '1'='The Jackbox Party Pack' }
2..12 | ForEach-Object { $packTitles["$_"] = "The Jackbox Party Pack $_" }
$packTitles['Naughty Pack'] = 'The Jackbox Naughty Pack'
$packTitles['Party Starter'] = 'The Jackbox Party Starter'
$packTitles['Party Essentials (Netflix)'] = 'The Jackbox Party Essentials'
$packImages = [ordered]@{}
foreach ($k in $packTitles.Keys) {
  $path = Save-Image $packTitles[$k] ('pack-' + (Slug $k))
  if ($path) { $packImages[$k] = $path }
}
$data | Add-Member -NotePropertyName packImages -NotePropertyValue ([pscustomobject]$packImages) -Force

$out = $data | ConvertTo-Json -Depth 10
[IO.File]::WriteAllText($jsonPath, $out, (New-Object Text.UTF8Encoding $false))
Write-Host "`nDone. games.json updated. Reload the site (hard refresh) to see the artwork."
