#!/usr/bin/env bash
# Decides whether a push to main or dev can skip the tests: it can when the commit is the merge of a
# PR whose own CI (on the PR's head) already passed, and that PR was up to date with the base, so
# what was tested is what got in. Otherwise (a direct push, a stale PR, no CI) the tests run again.
# Writes `verified=true|false` to $GITHUB_OUTPUT (stdout when unset).
#
# Usage: GH_TOKEN=… REPO=owner/name SHA=… BRANCH=main|dev ci-gate.sh
set -euo pipefail

: "${REPO:?}" "${SHA:?}" "${BRANCH:?}"
OUT="${GITHUB_OUTPUT:-/dev/stdout}"

verdict() {
  echo "::notice::$2"
  echo "verified=$1" >> "$OUT"
  exit 0
}

# Changes to these paths never need tests (same list as `paths-ignore` in ci.yml).
only_untested_paths() {
  local file
  while IFS= read -r file; do
    case "$file" in
      docs/* | .agent/* | *.md) ;;
      *) return 1 ;;
    esac
  done
  return 0
}

pr="$(gh api "repos/$REPO/commits/$SHA/pulls" \
  --jq "[.[] | select(.merged_at != null and .base.ref == \"$BRANCH\")] | first // empty")"
[ -n "$pr" ] || verdict false "El commit no viene de un PR mergeado a $BRANCH: se corren los tests."

number="$(jq -r .number <<<"$pr")"
head_sha="$(jq -r .head.sha <<<"$pr")"

files="$(gh api --paginate "repos/$REPO/pulls/$number/files" --jq '.[].filename')"
if only_untested_paths <<<"$files"; then
  verdict true "El PR #$number solo toca docs o .agent: no hay nada que probar."
fi

# The PR must contain the commit it was merged onto, or the merge was never tested as it landed.
parent="$(gh api "repos/$REPO/commits/$SHA" --jq '.parents[0].sha')"
status="$(gh api "repos/$REPO/compare/$parent...$head_sha" --jq .status)"
case "$status" in
  ahead | identical) ;;
  *) verdict false "El PR #$number no estaba al día con $BRANCH ($status): se corren los tests." ;;
esac

passed="$(gh api --paginate "repos/$REPO/commits/$head_sha/check-runs" \
  --jq '.check_runs[] | select(.conclusion == "success") | .name')"
has() { grep -Fxq "$1" <<<"$passed"; }

# main needs the full e2e (release); dev takes the smoke one or better.
has "check" || verdict false "El PR #$number no tiene el job check en verde: se corren los tests."
if [ "$BRANCH" = "main" ]; then
  has "e2e (full)" || verdict false "El PR #$number no tiene el e2e completo en verde: se corren los tests."
else
  has "e2e (smoke)" || has "e2e (full)" ||
    verdict false "El PR #$number no tiene el e2e en verde: se corren los tests."
fi
verdict true "El PR #$number ya pasó el CI sobre su última versión y estaba al día: no se repiten los tests."
