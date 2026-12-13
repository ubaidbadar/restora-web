#!/usr/bin/env bash
# Run inside the isolated Playwright harness on hosted Ubuntu.
set -euo pipefail
npx --no-install playwright install --only-shell chromium
check_browser() {
  node -e "require('playwright').chromium.launch().then(browser => browser.close())"
}
# Most runner images already have the libraries. Verify before and after a fallback.
if ! check_browser; then
  npx --no-install playwright install-deps chromium
  check_browser
fi
