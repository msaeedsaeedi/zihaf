# @zihaf/cli

Urdu taqti' (metrical scansion) in the terminal, for Node 22 or later and Bun.

```bash
npm install --global @zihaf/cli
```

```bash
echo "ہزاروں خواہشیں ایسی کہ ہر خواہش پہ دم نکلے" | zihaf scan
```

| Command              | What it does                                  |
| -------------------- | --------------------------------------------- |
| `zihaf scan [file]`  | finds the metre of each line, and of the poem |
| `zihaf islah [file]` | says what keeps a line out of its metre       |
| `zihaf metres [id]`  | lists the metres, or shows one                |
| `zihaf version`      | the versions of the engine and its data       |

One misra per line, from a file or standard input. `--format json` gives the engine's full result; the text output is for reading and may change. `zihaf --help` lists the options.

Everything runs on your computer. No text is sent anywhere.

## Licence

GPL-2.0-only. Zihaf is an independent rebuild of [Aruuz](https://github.com/sayedzeeshan/Aruuz) by Sayed Zeeshan Asghar. See `NOTICE`.
