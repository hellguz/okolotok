#!/usr/bin/env bash
# Usage: bash publish/find-addresses.sh <page folder> ... : fails when a page tells more about its houses than the model shows
# Signs and plates that are drawn in the model may stay.
set -euo pipefail
exec node "$(dirname "$0")/find-addresses.mjs" "$@"
