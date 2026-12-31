// SPDX-License-Identifier: GPL-2.0-only
import { T } from "../i18n/T.tsx";

export const NotFound = () => (
  <>
    <h1>
      <T k="notFound.title" />
    </h1>
    <p>
      <a href="/">
        <T k="notFound.back" />
      </a>
    </p>
  </>
);
