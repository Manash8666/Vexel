<#
.SYNOPSIS
  Install and configure SelfDB (https://github.com/Selfdb-io/SelfDB.git) alongside VEXEL.
#>
param(
  [string]$TargetDir = ".selfdb",
  [switch]$StartContainers
)

$ErrorActionPreference = "Stop"

function New-RandomHex {
  param([int]$Bytes = 24)
  $buffer = New-Object byte[] $Bytes
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($buffer)
  return ($buffer | ForEach-Object { $_.ToString("x2") }) -join ""
}

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
  Write-Error "git is required to clone https://github.com/Selfdb-io/SelfDB.git"
}

if (-not (Test-Path $TargetDir)) {
  Write-Host "Cloning SelfDB into $TargetDir ..." -ForegroundColor Cyan
  git -c http.sslBackend=openssl clone https://github.com/Selfdb-io/SelfDB.git $TargetDir
} else {
  Write-Host "Using existing SelfDB directory at $TargetDir" -ForegroundColor Yellow
}

$envDevPath = Join-Path $TargetDir ".env.dev"
if (-not (Test-Path $envDevPath)) {
  $apiKey = "selfdb_" + (New-RandomHex -Bytes 20)
  $jwtSecret = New-RandomHex -Bytes 32
  $pgPassword = New-RandomHex -Bytes 16
  @"
SELFDB_API_KEY=$apiKey
JWT_SECRET=$jwtSecret
POSTGRES_USER=postgres
POSTGRES_PASSWORD=$pgPassword
POSTGRES_DB=selfdb
API_PORT=8000
"@ | Set-Content -Path $envDevPath -Encoding utf8
  Write-Host "Generated $envDevPath with fresh API_KEY, JWT_SECRET, and POSTGRES_PASSWORD." -ForegroundColor Green
} else {
  Write-Host "$envDevPath already exists; keeping existing credentials." -ForegroundColor Gray
}

$dockerCmd = Get-Command docker -ErrorAction SilentlyContinue
if (-not $dockerCmd) {
  Write-Host ""
  Write-Host "Docker CLI was not detected on this host." -ForegroundColor Yellow
  Write-Host "Next steps to boot SelfDB:"
  Write-Host "  1. Install Docker Desktop (Windows/macOS) or Docker Engine + Compose plugin (Linux)."
  Write-Host "  2. cd `"$TargetDir`" && docker compose --env-file .env.dev up -d"
  Write-Host "  3. Copy SELFDB_URL=http://localhost:8000 and SELFDB_API_KEY from $envDevPath into VEXEL /vexel/welcome."
  exit 0
}

if ($StartContainers) {
  Push-Location $TargetDir
  try {
    docker compose --env-file .env.dev up -d
  } finally {
    Pop-Location
  }
} else {
  Write-Host "Run 'cd `"$TargetDir`" && docker compose --env-file .env.dev up -d' to start SelfDB." -ForegroundColor Cyan
}
