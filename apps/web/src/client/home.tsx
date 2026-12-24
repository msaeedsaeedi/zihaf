// SPDX-License-Identifier: GPL-2.0-only
import "../styles/index.css";
import { hydrateRoot } from "react-dom/client";
import { startOfflineUse } from "../offline/register.ts";
import { Home } from "../pages/Home.tsx";

const root = document.getElementById("root");
if (root) hydrateRoot(root, <Home />);
startOfflineUse();
