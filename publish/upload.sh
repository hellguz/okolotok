# Usage: bash publish/upload.sh "<message>" - run export.sh first. Puts both copies on GitHub under hellguz/okolotok
set -euo pipefail
work=$(cd "$(dirname "$0")/../voykovsky/.work" && pwd)
url=https://github.com/hellguz/okolotok.git
save() {
  cd "$1"
  [ -d .git ] || git init -q -b "$2"
  git config user.name hellguz
  git config user.email 27074144+hellguz@users.noreply.github.com
  git config core.autocrlf false
  git remote get-url origin >/dev/null 2>&1 || git remote add origin $url
  git add -A
  git diff --cached --quiet || git commit -q -m "$3" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
  git log --format='%h %an <%ae> %s' -3
  git push -q -u origin "$2"
}
save "$work/okolotok" main "$1"
save "$work/okolotok-page" gh-pages "$1"
