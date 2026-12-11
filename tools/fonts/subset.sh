#!/usr/bin/env sh
# SPDX-License-Identifier: GPL-2.0-only
# Writes the site's self-hosted fonts (§10 "Typography", QR-06: Urdu fonts
# at most 350 KB brotli) into apps/web/src/fonts/: Noto Nastaliq Urdu for
# verse, Noto Naskh Arabic for syllable splits and tables, both under the
# SIL Open Font License. The sources are pinned to one commit of
# github.com/google/fonts and checked by SHA-256; each variable font is fixed
# at one weight and cut to the Urdu letters, punctuation and ASCII, keeping
# every OpenType layout feature (Nastaliq's joining depends on them). WOFF2
# is already brotli-compressed, so the files' sizes are the download sizes.
#
# Needs fonttools with brotli (`pip install fonttools==4.60.1 brotli`); CI
# does not run this. Run it again only to change the subset or the sources.
#
#   sh tools/fonts/subset.sh
set -eu
# fonttools stamps the head table with this time; fixed, so a rerun writes
# the same bytes.
export SOURCE_DATE_EPOCH=1765411200

commit=97b86ff6f36da243cc5de16185f9e82eebec2970
base="https://raw.githubusercontent.com/google/fonts/$commit/ofl"
root="$(cd "$(dirname "$0")/../.." && pwd)"
out="$root/apps/web/src/fonts"
# Basic Latin for mixed lines, Arabic and Arabic Supplement, joiners and
# direction marks, dashes and quotes, the dotted circle for lone marks.
unicodes="U+0020-007E,U+00A0,U+00AB,U+00BB,U+0600-06FF,U+0750-077F,U+200C-200F,U+2010-2014,U+2018-201D,U+2026,U+25CC,U+FDF2,U+FDFA,U+FDFD"

command -v pyftsubset >/dev/null || { echo "subset.sh: needs pyftsubset (pip install fonttools brotli)" >&2; exit 1; }
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

fetch() { # path sha256 file
  curl -fsSL -o "$tmp/$3" "$base/$1"
  echo "$2  $tmp/$3" | sha256sum -c - >/dev/null || { echo "subset.sh: checksum mismatch for $1" >&2; exit 1; }
}
fetch 'notonastaliqurdu/NotoNastaliqUrdu%5Bwght%5D.ttf' 98a4787f34eb6fde57fb9a1121a8f216301196ab0da98ea110cad581be8abbcd nastaliq.ttf
fetch 'notonaskharabic/NotoNaskhArabic%5Bwght%5D.ttf' 67b5a525a661b607971fbd3f96a81b89d3a768e74534fca84f18ac97e6fab72f naskh.ttf
curl -fsSL -o "$out/OFL-NotoNastaliqUrdu.txt" "$base/notonastaliqurdu/OFL.txt"
curl -fsSL -o "$out/OFL-NotoNaskhArabic.txt" "$base/notonaskharabic/OFL.txt"

cut() { # source weight name
  fonttools varLib.instancer "$tmp/$1" "wght=$2" -q -o "$tmp/$3.ttf"
  pyftsubset "$tmp/$3.ttf" --unicodes="$unicodes" --layout-features='*' --no-recalc-timestamp --flavor=woff2 --output-file="$out/$3.woff2"
}
cut nastaliq.ttf 400 NotoNastaliqUrdu-400
cut naskh.ttf 400 NotoNaskhArabic-400
cut naskh.ttf 700 NotoNaskhArabic-700
ls -l "$out"
