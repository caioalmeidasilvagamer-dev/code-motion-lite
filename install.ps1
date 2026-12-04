$ErrorActionPreference = 'Stop'

$SkillName = 'code-motion-engine'
$SrcDir = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "Installing $SkillName from $SrcDir..."

function Install-SkillTarget {
  param([string]$BaseDir, [string]$Label)
  $Target = Join-Path $BaseDir $SkillName
  New-Item -ItemType Directory -Force -Path $BaseDir | Out-Null
  if (Test-Path $Target) { Remove-Item -Recurse -Force $Target }
  New-Item -ItemType Directory -Force -Path $Target | Out-Null
  foreach ($item in @('SKILL.md','QUICKSTART.md','TROUBLESHOOTING.md','scripts','styles')) {
    $src = Join-Path $SrcDir $item
    if (Test-Path $src) {
      Copy-Item -Recurse -Force $src (Join-Path $Target $item)
    }
  }
  Write-Host "  [OK] Installed for ${Label}: $Target"
}

$installed = $false
if (Test-Path (Join-Path $HOME '.agents')) {
  Install-SkillTarget (Join-Path $HOME '.agents\skills') 'Codex / Antigravity / OpenBot (agentskills.io)'
  $installed = $true
}
if (Test-Path (Join-Path $HOME '.config\opencode')) {
  Install-SkillTarget (Join-Path $HOME '.config\opencode\skills') 'OpenCode'
  $installed = $true
}
if (Test-Path (Join-Path $HOME '.cursor')) {
  Install-SkillTarget (Join-Path $HOME '.cursor\skills') 'Cursor'
  $installed = $true
}
if (Test-Path (Join-Path $HOME '.claude')) {
  Install-SkillTarget (Join-Path $HOME '.claude\skills') 'Claude Code'
  $installed = $true
}

if (-not $installed) {
  Install-SkillTarget (Join-Path $HOME '.agents\skills') 'Codex / Antigravity / Open Agents (default)'
  Install-SkillTarget (Join-Path $HOME '.config\opencode\skills') 'OpenCode (default)'
  Install-SkillTarget (Join-Path $HOME '.claude\skills') 'Claude Code (default)'
}

Write-Host ""
Write-Host "Running preflight doctor..."
node (Join-Path $SrcDir 'scripts\doctor.mjs')
