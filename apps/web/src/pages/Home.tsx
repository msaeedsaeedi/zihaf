// SPDX-License-Identifier: GPL-2.0-only
import { UpdateNotice } from "../offline/UpdateNotice.tsx";
import { Writing } from "../taqti/Writing.tsx";
import { Providers } from "../ui/Providers.tsx";
import { Footer, Skip } from "./frame.tsx";

export const Home = () => (
  <Providers>
    <Skip />
    <Writing />
    <Footer />
    <UpdateNotice />
  </Providers>
);
