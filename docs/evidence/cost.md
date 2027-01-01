# What Zihaf costs to run

QR-09: \$0 a month, and at most \$5 until a scaling trigger fires (docs ch. 9, "Scaling triggers"). The maintainer reads the bill and the plan in each account before launch and at each release, and adds a row. Write what the page says, not what is expected. No invoice, account number or address goes here.

| Service | Used for | Plan it is built for |
|---|---|---|
| Cloudflare Workers, D1, Turnstile | The site, reports, the bot check | Free: over a limit, requests are refused, not billed (ADR-003) |
| GitHub Actions | Checks, deploys, releases | Free for a public repository |
| npm | The three packages | Free for public packages |

## Readings

| Date | Read by | Cloudflare plan | Billed in the last month | Notes |
|---|---|---|---|---|
| 1 January 2027 | The maintainer | Free | Nothing: the account is on the Free plan | Read for the launch (docs ch. 9, #62) |
