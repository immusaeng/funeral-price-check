# 빈 GitHub 저장소에 처음 올린다:  .\publish.ps1 https://github.com/<계정>/<저장소>
param([Parameter(Mandatory)][string]$Repo)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if ($Repo -notmatch '^https://github\.com/([^/]+)/([^/]+?)(\.git)?/?$') { throw '주소 형식: https://github.com/계정/저장소' }
$env:SITE_URL = "https://$($Matches[1].ToLower()).github.io/$($Matches[2])"
node web/build.mjs; if ($LASTEXITCODE) { throw '빌드 실패' }
if (-not (Test-Path .git)) { git init -b main | Out-Null; git remote add origin $Repo }
git add -A
if (git ls-files | Select-String -Pattern '(^|/)\.env($|\.(?!example$))|(^|/)data/|\.(csv|xlsx|zip|key|pem)$|STATUS|보고') { throw '올리면 안 되는 파일이 포함됐습니다' }
git commit -m '장례식장 빈소 가격 확인 페이지'; if ($LASTEXITCODE) { throw '커밋 실패' }
git push -u origin main; if ($LASTEXITCODE) { throw '올리기 실패' }
"배포 주소: $env:SITE_URL/"
"커밋 주소: $($Repo -replace '\.git/?$','')/commit/$(git rev-parse HEAD)"
