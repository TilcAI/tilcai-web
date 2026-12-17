import type { Locale } from "./i18n";

/** The public canonical host. Deployment and preview URLs must not enter search metadata. */
export const siteUrl = "https://www.tilcai.com";

export const paths = {
  home: (lang: Locale) => `/${lang}`,
  docs: (lang: Locale) => `/${lang}/docs`,
  roadmap: (lang: Locale) => `/${lang}/roadmap`,
  demo: (lang: Locale) => (lang === "es" ? "/demo" : "/en/demo"),
  allies: (lang: Locale) => (lang === "es" ? "/aliados" : "/en/aliados"),
  links: (lang: Locale) => (lang === "es" ? "/links" : "/en/links"),
  monitor: (lang: Locale) => `/${lang}/monitor`,
  section: (lang: Locale, id: string) => `/${lang}#${id}`,
};

/** The team's public channels, shown in the footer. */
export const contact = {
  xUrl: "https://x.com/tilcai_ai",
  xHandle: "@tilcai_ai",
  instagramUrl: "https://www.instagram.com/tilcai",
  instagramHandle: "@tilcai",
  email: "contacto@tilcai.com",
  telegramUrl: "https://t.me/+CfbYnvPNXTo2OGMx",
  telegramName: "Telegram",
  githubUrl: "https://github.com/TilcAI",
} as const;

export const otherLocale = (lang: Locale): Locale => (lang === "en" ? "es" : "en");
