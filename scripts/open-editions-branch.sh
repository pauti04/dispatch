#!/usr/bin/env bash
# Checks out the `editions` branch in a worktree, starting it from the bundled editions if it is new.
set -euo pipefail
dir="$1"

if git ls-remote --exit-code --heads origin editions > /dev/null; then
  git fetch --depth 1 origin editions
  git worktree add -B editions "$dir" FETCH_HEAD
else
  git worktree add --orphan -b editions "$dir"
  cp -R client/public/editions/. "$dir/"
fi
