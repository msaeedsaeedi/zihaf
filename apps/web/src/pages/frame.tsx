// SPDX-License-Identifier: GPL-2.0-only
// What every page has: the header, the footer and the update notice.
import { Moon, Sun, Translate } from "@phosphor-icons/react";
import { memo, type ReactNode } from "react";
import { T } from "../i18n/T.tsx";
import { setLanguage, setTheme, theme, useTexts } from "../prefs.ts";
import { useStore } from "../store.ts";
import { IconBtn } from "../ui/controls.tsx";

export const Skip = () => (
  <a className="skip" href="#main">
    <T k="nav.skip" />
  </a>
);

/** Drawn again only for new props: the writing page is drawn at every key (#144). */
export const Header = memo(function Header(p: {
  readonly modes: ReactNode;
  readonly icons?: ReactNode;
  readonly onHome?: () => void;
}) {
  const { t, lang } = useTexts();
  const dark = useStore(theme, "light") === "dark";
  return (
    <header className="top">
      <a
        className="brand"
        href="/"
        onClick={(e) => {
          if (!p.onHome || e.ctrlKey || e.metaKey || e.shiftKey) return;
          e.preventDefault();
          p.onHome();
        }}
      >
        <T k="site.name" />
      </a>
      {p.modes ? (
        <nav className="modes" aria-label={t("nav.modes")}>
          {p.modes}
        </nav>
      ) : (
        <span />
      )}
      <div className="icons">
        {p.icons}
        <IconBtn
          icon={<Translate />}
          className="lang-switch"
          label={t("lang.switch")}
          onClick={() => setLanguage(lang === "ur" ? "en" : "ur")}
        />
        <IconBtn
          icon={dark ? <Sun /> : <Moon />}
          label={t(dark ? "theme.light" : "theme.dark")}
          onClick={() => setTheme(dark ? "light" : "dark")}
        />
      </div>
    </header>
  );
});

/** The header of a page of its own: the modes are links to the writing page. */
export const PageHeader = () => (
  <Header
    modes={
      <>
        <a href="/?mode=live">
          <T k="mode.live" />
        </a>
        <a href="/?mode=check">
          <T k="mode.check" />
        </a>
      </>
    }
  />
);

export const Footer = () => (
  <footer className="foot">
    <a href="https://github.com/msaeedsaeedi/zihaf">
      <T k="footer.source" />
    </a>
    <a href="/version.json">
      <T k="footer.version" />
    </a>
    <a href="/privacy/">
      <T k="footer.privacy" />
    </a>
    <a href="/credits/">
      <T k="footer.credits" />
    </a>
  </footer>
);
