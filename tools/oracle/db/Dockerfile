# SPDX-License-Identifier: GPL-2.0-only
# MySQL 5.6 loaded with the Aruuz dump at the pinned commit (ADR-010).
# The dump is downloaded at build time and never committed: it also holds
# site data with personal information (architecture document §3).
FROM mysql:5.6@sha256:20575ecebe6216036d25dab5903808211f1e9ba63dc7825ac20cb975e34cfcae

ADD --checksum=sha256:fce73b822453c412ed79a3071486341ffb38e61d9a1d4bb689ede245d9f2d9f8 \
    https://raw.githubusercontent.com/sayedzeeshan/Aruuz/058fcd6/Aruuz.Website/DB/AruuzDB.sql \
    /docker-entrypoint-initdb.d/aruuz.sql
COPY empty.sql /docker-entrypoint-initdb.d/zz-empty.sql
RUN chmod 644 /docker-entrypoint-initdb.d/aruuz.sql /docker-entrypoint-initdb.d/zz-empty.sql

# utf8 with utf8_general_ci, the dump's default, because lookup folding
# depends on the collation (§3, "Data inventory"). Case-insensitive table
# names as on the original Windows server: the legacy code queries both
# `Plurals` and `plurals`.
CMD ["mysqld", "--character-set-server=utf8", "--collation-server=utf8_general_ci", "--lower-case-table-names=1", "--skip-name-resolve"]
