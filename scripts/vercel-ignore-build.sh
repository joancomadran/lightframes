#!/usr/bin/env bash
# Vercel Ignored Build Step. Exit 0 skips the build. Exit 1 runs it.
# A missing base, a shallow clone that cannot see VERCEL_GIT_PREVIOUS_SHA,
# or any git error also exits 1. Never skip by mistake.
#
# Compares HEAD to VERCEL_GIT_PREVIOUS_SHA when that value is a commit in
# this clone. If the variable is unset, compares HEAD to HEAD^.
# Run from the repo root (Vercel does). Requires bash and git.

set -u
set -o pipefail

build() {
  printf 'vercel-ignore: build (%s)\n' "$*" >&2
  exit 1
}

skip() {
  printf 'vercel-ignore: skip (%s)\n' "$*" >&2
  exit 0
}

# 0 when this path cannot change the deployed site.
path_is_outside_site() {
  local path="$1"
  local base="${path##*/}"

  # These always build, including inside an otherwise ignored directory.
  case "$base" in
    package.json | package-lock.json | npm-shrinkwrap.json | yarn.lock | pnpm-lock.yaml | bun.lock | bun.lockb | vercel.json)
      return 1
      ;;
  esac
  case "$path" in
    astro.config | astro.config.* | */astro.config | */astro.config.* \
      | src | src/* | public | public/* | api | api/* | integrations | integrations/*)
      return 1
      ;;
  esac

  case "$path" in
    docs | docs/* | .github | .github/* | .cursor | .cursor/* \
      | .vscode | .vscode/* | .idea | .idea/* | .zed | .zed/* \
      | .devcontainer | .devcontainer/* \
      | e2e | e2e/* | promo | promo/* | scripts | scripts/* \
      | packages | packages/*)
      return 0
      ;;
  esac

  # Unknown nested paths build. Root-only names are checked below.
  case "$path" in
    */*) return 1 ;;
  esac

  case "$path" in
    README | README.* | *.md | *.mdx | *.markdown \
      | LICENSE | LICENSE.* | COPYING | COPYING.* \
      | .editorconfig | .gitattributes | .gitignore | .mailmap \
      | .oxlintrc.json | .env.example \
      | playwright.config.ts | playwright.config.js | playwright.config.mjs \
      | *.code-workspace)
      return 0
      ;;
  esac

  return 1
}

if ! root=$(git rev-parse --show-toplevel 2>/dev/null); then
  build "not a git checkout"
fi
cd "$root" || build "cannot enter the repo root"

prev="${VERCEL_GIT_PREVIOUS_SHA:-}"
base=""
if [[ -n "$prev" ]]; then
  if [[ ! "$prev" =~ ^[0-9a-fA-F]{7,64}$ ]]; then
    build "VERCEL_GIT_PREVIOUS_SHA is not a commit SHA"
  fi
  if git rev-parse --verify --quiet "${prev}^{commit}" >/dev/null; then
    base="$prev"
  else
    # Set but not in this clone (typical of a shallow clone). HEAD^ would
    # hide every commit except the last one, so do not fall back.
    build "VERCEL_GIT_PREVIOUS_SHA is not reachable"
  fi
elif git rev-parse --verify --quiet 'HEAD^{commit}' >/dev/null \
  && git rev-parse --verify --quiet 'HEAD^' >/dev/null; then
  base='HEAD^'
else
  build "no previous commit to compare"
fi

work=$(mktemp -d 2>/dev/null) || build "could not create a temp directory"
trap 'rm -rf "$work"' EXIT

if ! git diff -z --name-status --find-renames "$base" HEAD >"$work/diff" 2>"$work/err"; then
  detail=$(head -c 300 "$work/err" 2>/dev/null || true)
  build "git diff failed${detail:+: $detail}"
fi

tokens=()
while IFS= read -r -d '' token || [[ -n "${token:-}" ]]; do
  tokens+=("$token")
done <"$work/diff"

site_count=0
file_count=0
first_site=""
i=0
n=${#tokens[@]}
while (( i < n )); do
  status=${tokens[i]}
  i=$((i + 1))
  if [[ -z "$status" ]]; then
    build "could not parse git diff"
  fi
  kind=${status:0:1}
  record=()
  if [[ "$kind" == "R" || "$kind" == "C" ]]; then
    if (( i + 1 >= n )); then
      build "could not parse a rename in git diff"
    fi
    record+=("${tokens[i]}" "${tokens[i + 1]}")
    i=$((i + 2))
  else
    if (( i >= n )); then
      build "could not parse git diff"
    fi
    record+=("${tokens[i]}")
    i=$((i + 1))
  fi

  for path in "${record[@]}"; do
    file_count=$((file_count + 1))
    if [[ -z "$path" ]] || ! path_is_outside_site "$path"; then
      site_count=$((site_count + 1))
      if [[ -z "$first_site" ]]; then
        first_site="$path"
      fi
    fi
  done
done

if (( site_count > 0 )); then
  build "${site_count} site file(s) since ${base}, including ${first_site}"
fi
if (( file_count == 0 )); then
  skip "no file changes since ${base}"
fi
skip "${file_count} file(s) outside the site since ${base}"
