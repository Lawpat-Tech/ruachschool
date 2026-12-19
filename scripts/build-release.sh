#!/usr/bin/env bash
# Builds a ready-to-run copy of the site on the `release` branch, for hosting without SSH or Node.js
# (e.g. Hostinger Business): hPanel's GIT deploys that branch, and the first visit opens the setup page.
#
#   scripts/build-release.sh          build and commit locally
#   scripts/build-release.sh --push   build, commit and push to GitHub
#
# The release contains: the .htaccess that routes everything to backend/public, the Laravel app with its
# libraries (vendor, no dev tools), and the website exported as plain files. No secrets, no tests, no demo data.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
STAGE="$ROOT/.tools/release-build"
cd "$ROOT"
[ -f .tools/env.sh ] && source .tools/env.sh
if command -v composer >/dev/null 2>&1; then COMPOSER=(composer); else COMPOSER=(php "$ROOT/.tools/composer.phar"); fi

if [ -n "$(git status --porcelain -- . ':!DEPLOY.md' ':!scripts')" ] && [ "${ALLOW_DIRTY:-}" != 1 ]; then
  echo "Commit your changes first: the release is built from the last commit." >&2; exit 1
fi
SHA="$(git rev-parse --short HEAD)"
RELEASE="$(date -u +%Y%m%d%H%M)-$SHA"

echo "› Exporting the website"
(cd frontend && rm -rf out && STATIC_EXPORT=1 NEXT_PUBLIC_API_URL=/api NEXT_TELEMETRY_DISABLED=1 npx next build >/dev/null)

echo "› Preparing the release branch"
git worktree remove --force "$STAGE" 2>/dev/null || true
rm -rf "$STAGE"
if git show-ref --quiet refs/heads/release; then
  git worktree add -q "$STAGE" release
elif git ls-remote --exit-code --heads origin release >/dev/null 2>&1; then
  git fetch -q origin release:release && git worktree add -q "$STAGE" release
else
  git worktree add -q --detach "$STAGE" && (cd "$STAGE" && git checkout -q --orphan release)
fi
(cd "$STAGE" && git rm -rq --cached . 2>/dev/null || true; find . -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +)

echo "› Copying the app"
cp .htaccess "$STAGE/.htaccess"
git ls-files backend | grep -vE '^backend/(tests/|phpunit\.xml|\.env\.example|\.env\.production\.example|database/seeders/DemoSeeder\.php)' \
  | while read -r f; do mkdir -p "$STAGE/$(dirname "$f")"; cp "$f" "$STAGE/$f"; done
echo "$RELEASE" > "$STAGE/backend/RELEASE"

echo "› Libraries (no dev tools)"
cp -R backend/vendor "$STAGE/backend/vendor"
(cd "$STAGE/backend" && "${COMPOSER[@]}" install --no-dev --optimize-autoloader --no-interaction --no-scripts -q && "${COMPOSER[@]}" dump-autoload --no-dev -o -q --no-scripts)
find "$STAGE/backend/vendor" -name .git -type d -prune -exec rm -rf {} +

echo "› Website files"
mkdir -p "$STAGE/backend/resources/site"
(cd frontend/out && find . -type f) | while read -r f; do
  f="${f#./}"
  case "$f" in
    *.html) dest="resources/site" ;;
    *.txt) if [ -f "frontend/out/${f%.txt}.html" ] || [ "$f" = "index.txt" ]; then dest="resources/site"; else dest="public"; fi ;;
    *) dest="public" ;;
  esac
  mkdir -p "$STAGE/backend/$dest/$(dirname "$f")"
  cp "frontend/out/$f" "$STAGE/backend/$dest/$f"
done

cat > "$STAGE/README.md" <<EOF
# Ruach School — ready-to-run release ($RELEASE)

Built automatically from \`main\` by \`scripts/build-release.sh\`. Do not edit this branch by hand.

**Install:** deploy this branch into an empty site folder (Hostinger: hPanel → Advanced → GIT, branch \`release\`),
choose PHP 8.3 or newer, create a MySQL database, then open the site: the setup page appears on the first visit.

**Update:** click Deploy again. The database is brought up to date automatically on the next visit.
EOF

echo "› Committing"
cd "$STAGE"
git add -A -f .
if git diff --cached --quiet; then echo "Nothing changed."; else
  git commit -q -m "Release $RELEASE (from main $SHA)"
fi
echo "Release $RELEASE: $(du -sh "$STAGE" --exclude=.git 2>/dev/null | cut -f1 || true)"
if [ "${1:-}" = "--push" ]; then git push -q origin release && echo "Pushed to origin/release"; fi
