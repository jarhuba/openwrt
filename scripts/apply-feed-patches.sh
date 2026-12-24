#!/usr/bin/env bash
# Apply local patches to OpenWrt feeds after `./scripts/feeds update -a`
# and before `./scripts/feeds install -a`.
#
# Patches live under patches/feeds/<feed-name>/*.patch and are applied
# idempotently: if a patch is already present (e.g. re-run or merged upstream),
# it is skipped cleanly.

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PATCH_ROOT="${ROOT_DIR}/patches/feeds"

if [ ! -d "${PATCH_ROOT}" ]; then
  exit 0
fi

shopt -s nullglob

for feed_dir in "${PATCH_ROOT}"/*; do
  [ -d "${feed_dir}" ] || continue
  feed_name="$(basename "${feed_dir}")"
  target_dir="${ROOT_DIR}/feeds/${feed_name}"

  if [ ! -d "${target_dir}" ]; then
    echo "Skipping feed '${feed_name}': ${target_dir} not found (run ./scripts/feeds update -a first)."
    continue
  fi

  for patch_file in "${feed_dir}"/*.patch; do
    patch_name="$(basename "${patch_file}")"
    if git -C "${target_dir}" apply --reverse --check "${patch_file}" >/dev/null 2>&1; then
      echo "Feed '${feed_name}': ${patch_name} already applied (or merged upstream), skipping."
    elif git -C "${target_dir}" apply --check "${patch_file}" >/dev/null 2>&1; then
      echo "Feed '${feed_name}': applying ${patch_name}..."
      git -C "${target_dir}" apply --whitespace=nowarn "${patch_file}"
    else
      echo "ERROR: Feed '${feed_name}': ${patch_name} failed to apply cleanly!" >&2
      git -C "${target_dir}" apply --check "${patch_file}" || true
      exit 1
    fi
  done
done
