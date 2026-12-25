// SPDX-License-Identifier: GPL-2.0-only
import "../styles/index.css";
import { hydrateRoot } from "react-dom/client";
import { engine } from "../engine/index.ts";
import { startOfflineUse } from "../offline/register.ts";
import { Home } from "../pages/Home.tsx";

// Before the page is drawn: the data is the longest wait of a first visit (#146).
engine.start();
const root = document.getElementById("root");
if (root) hydrateRoot(root, <Home />);
startOfflineUse();
