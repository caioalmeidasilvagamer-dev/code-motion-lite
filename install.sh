#!/usr/bin/env bash
set -euo pipefail

SKILL_NAME="code-motion-engine"
SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "Installing ${SKILL_NAME} from ${SRC_DIR}..."

install_target() {
  local base_dir="$1"
  local label="$2"
  local target="${base_dir}/${SKILL_NAME}"
  mkdir -p "${base_dir}"
  rm -rf "${target}"
  mkdir -p "${target}"
  cp -R "${SRC_DIR}/SKILL.md" "${SRC_DIR}/QUICKSTART.md" "${SRC_DIR}/TROUBLESHOOTING.md" "${SRC_DIR}/scripts" "${SRC_DIR}/styles" "${target}/"
  echo "  [OK] Installed for ${label}: ${target}"
}

INSTALLED=0
if [ -d "${HOME}/.agents" ] || command -v codex >/dev/null 2>&1; then
  install_target "${HOME}/.agents/skills" "Codex / Antigravity / OpenBot (agentskills.io)"
  INSTALLED=1
fi
if [ -d "${HOME}/.config/opencode" ] || command -v opencode >/dev/null 2>&1; then
  install_target "${HOME}/.config/opencode/skills" "OpenCode"
  INSTALLED=1
fi
if [ -d "${HOME}/.cursor" ]; then
  install_target "${HOME}/.cursor/skills" "Cursor"
  INSTALLED=1
fi
if [ -d "${HOME}/.claude" ] || command -v claude >/dev/null 2>&1; then
  install_target "${HOME}/.claude/skills" "Claude Code"
  INSTALLED=1
fi

if [ "${INSTALLED}" -eq 0 ]; then
  install_target "${HOME}/.agents/skills" "Codex / Antigravity / Open Agents (default)"
  install_target "${HOME}/.config/opencode/skills" "OpenCode (default)"
  install_target "${HOME}/.claude/skills" "Claude Code (default)"
fi

echo ""
echo "Running preflight doctor..."
node "${SRC_DIR}/scripts/doctor.mjs"
