// SPDX-License-Identifier: GPL-2.0-only
import "../styles/index.css";
import { createRoot, hydrateRoot } from "react-dom/client";
import { startOfflineUse } from "../offline/register.ts";
import { UpdateNotice } from "../offline/UpdateNotice.tsx";
import { PageHeader } from "../pages/frame.tsx";
import { Providers } from "../ui/Providers.tsx";
import { showBuilt } from "./built.ts";

const top = document.getElementById("top");
if (top)
  hydrateRoot(
    top,
    <Providers>
      <PageHeader />
    </Providers>,
  );
const notice = document.getElementById("notice");
if (notice)
  createRoot(notice).render(
    <Providers>
      <UpdateNotice />
    </Providers>,
  );
const built = document.querySelector<HTMLElement>("#built");
const link = built?.querySelector("a");
if (built && link)
  void showBuilt(built, link, async () =>
    (await fetch("/version.json", { cache: "no-store" })).json(),
  );
startOfflineUse();
