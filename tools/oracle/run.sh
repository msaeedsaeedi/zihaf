#!/usr/bin/env sh
# SPDX-License-Identifier: GPL-2.0-only
# Runs the legacy oracle: lines on standard input, JSON lines on standard output.
#
#   tools/oracle/run.sh exact  < lines.txt > out.jsonl
#   tools/oracle/run.sh fuzzy  < lines.txt > out.jsonl
#   tools/oracle/run.sh poem   < ghazal.txt > out.json
#   tools/oracle/run.sh assign < readings.tsv > out.jsonl   # no database
#   tools/oracle/run.sh words  < words.txt > out.jsonl
#   tools/oracle/run.sh guess  < words.txt > out.jsonl     # empty lexicon
#   tools/oracle/run.sh crossword < readings.tsv > out.jsonl  # no database
#   tools/oracle/run.sh metre < readings.tsv > out.jsonl      # no database
#   tools/oracle/run.sh down   # stop and remove the database
set -eu
cd "$(dirname "$0")"
if [ "${1:-}" = down ]; then
  docker compose down -v
  exit 0
fi
if [ "${1:-}" = assign ] || [ "${1:-}" = crossword ] || [ "${1:-}" = metre ]; then
  docker compose build -q engine >&2
  exec docker compose run --rm --no-deps -T engine "$@"
fi
docker compose build -q >&2
docker compose up -d --wait db >&2
if [ "${1:-}" = guess ]; then
  # A database volume made before `guess` existed lacks the empty lexicon.
  docker compose exec -T db mysql -uroot -poracle < db/empty.sql 2>/dev/null >&2
fi
exec docker compose run --rm -T engine "$@"
