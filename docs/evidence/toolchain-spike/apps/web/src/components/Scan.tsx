import { signal } from "@preact/signals";
import { matchFast } from "@zihaf/engine";

const count = signal(0);

export function Scan() {
  const matches = matchFast([[{ weights: ["="], cost: 0 }]], ["=", "-"]);
  return (
    <div dir="rtl" lang="ur">
      <p>matches: {matches.join(",")}</p>
      <button type="button" onClick={() => count.value++}>
        {count}
      </button>
    </div>
  );
}
