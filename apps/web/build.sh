#!/usr/bin/env sh
# SPDX-License-Identifier: GPL-2.0-only
# Placeholder site build (WP-OPS-01) until the Astro site (WP-WEB-01): the
# static pages in public/ and the data artefacts, with a manifest that names
# them (§7 "Versioning"). Run `bun run build` from the repository root, which
# builds the artefacts first. Output: apps/web/dist/.
set -eu

web="$(cd "$(dirname "$0")" && pwd)"
data="$web/../../packages/data/dist"
out="$web/dist"
[ -f "$data/version.json" ] || { echo "no $data/version.json: run bun run build" >&2; exit 1; }

rm -rf "$out"
mkdir -p "$out/artefacts"
cp -R "$web/public/." "$out/"
for key in lexicon catalogue; do
  file="$(jq -er ".$key.file" "$data/version.json")"
  cp "$data/$file" "$out/artefacts/$file"
done
# The site's manifest: the data manifest with paths relative to the site root.
jq '.lexicon.file = "artefacts/" + .lexicon.file | .catalogue.file = "artefacts/" + .catalogue.file' \
  "$data/version.json" > "$out/version.json"
echo "apps/web/dist: $(find "$out" -type f | wc -l | tr -d ' ') files"
