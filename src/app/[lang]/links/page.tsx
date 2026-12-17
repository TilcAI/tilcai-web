import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LinksBackdrop } from "@/components/links/LinksBackdrop";
import { LinksQrTrigger } from "@/components/links/LinksQrTrigger";
import { isLocale } from "@/lib/i18n";
import { qrPayload } from "@/lib/links/spec";
import { ROLLER_HOST, ROLLER_LINK_CODE } from "@/lib/roller/copy";
import { localizedPageMetadata } from "@/lib/metadata";
import { contact, paths } from "@/lib/site";
import styles from "./links.module.css";

type Props = { params: Promise<{ lang: string }> };
type IconName = "web" | "instagram" | "x" | "telegram" | "demo" | "mail" | "docs" | "github";
type HubLink = { title: string; description: string; href: string; icon: IconName; external?: boolean; featured?: boolean };

function HubIcon({ name }: { name: IconName }) {
  const shapes = {
    web: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18" /></>,
    instagram: <><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.4" cy="6.6" r="1" fill="currentColor" stroke="none" /></>,
    demo: <><rect x="3" y="4" width="18" height="16" rx="4" /><path d="m10 9 5 3-5 3z" /></>,
    telegram: <><path d="m21 4-4 16-6-5-4 3 1-6-5-2L21 4Z" /><path d="m8 12 9-5-6 8" /></>,
    x: <><path d="m4 3 12 18h4L8 3H4Z" /><path d="M20 3 4 21" /></>,
    mail: <><rect x="3" y="5" width="18" height="14" rx="3" /><path d="m4 7 8 6 8-6" /></>,
    docs: <><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" /><path d="M14 3v5h5M9 12h6M9 16h4" /></>,
    github: <><path d="M8 20c-4 1-4-2-5-3m13 4v-3.9c0-1 .1-1.5-.5-2.1 3-.4 6-1.5 6-6.5a5 5 0 0 0-1.3-3.4A4.7 4.7 0 0 0 20 2s-1.1-.3-3.6 1.3a12.5 12.5 0 0 0-6.8 0C7.1 1.7 6 2 6 2a4.7 4.7 0 0 0-.2 3.1 5 5 0 0 0-1.3 3.4c0 5 3 6.1 6 6.5-.5.5-.6 1.1-.5 2.1V21" /></>,
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shapes[name]}</svg>;
}

function Arrow({ external = false }: { external?: boolean }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{external ? <path d="M6 18 18 6M6 6h12v12" /> : <path d="M5 12h14m-6-6 6 6-6 6" />}</svg>;
}

export async function generateMetadata({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return localizedPageMetadata({
    lang,
    title: lang === "es" ? "Enlaces oficiales · TilcAI" : "Official links · TilcAI",
    description: lang === "es"
      ? "Encuentra la web, la comunidad, las redes y los recursos oficiales de TilcAI en un solo lugar."
      : "Find TilcAI's website, community, social channels and official resources in one place.",
    pathForLocale: paths.links,
  });
}

export default async function LinksPage({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const es = lang === "es";
  const copy = {
    intro: es ? "Conoce el proyecto, únete a la comunidad y construye con nosotros." : "Explore the project, join the community and build with us.",
    links: es ? "Conecta con TilcAI" : "Connect with TilcAI",
    resources: es ? "Para construir" : "Start building",
    newTab: es ? "abre en una pestaña nueva" : "opens in a new tab",
    roadmap: es ? "Qué estamos construyendo" : "What we're building",
  };
  const links: HubLink[] = [
    { title: es ? "Conoce TilcAI" : "Discover TilcAI", description: es ? "Comercio con control humano." : "Human-controlled agent commerce.", href: paths.home(lang), icon: "web", featured: true },
    { title: "Instagram", description: contact.instagramHandle, href: contact.instagramUrl, icon: "instagram", external: true },
    { title: "X / Twitter", description: contact.xHandle, href: contact.xUrl, icon: "x", external: true },
    { title: "Telegram", description: es ? "Únete a nuestra comunidad" : "Join our community", href: contact.telegramUrl, icon: "telegram", external: true },
    { title: es ? "Explora la demo" : "Explore the demo", description: es ? "Descubre cómo funciona TilcAI" : "See how TilcAI works", href: paths.demo(lang), icon: "demo" },
    { title: es ? "Hablemos" : "Let's talk", description: es ? "Ideas, proyectos y colaboraciones" : "Ideas, projects and collaborations", href: `mailto:${contact.email}`, icon: "mail" },
  ];
  const resources: HubLink[] = [
    { title: es ? "Documentación" : "Documentation", description: es ? "Empieza por aquí" : "Start here", href: paths.docs(lang), icon: "docs" },
    { title: "GitHub", description: es ? "Explora el código" : "Explore the code", href: contact.githubUrl, icon: "github", external: true },
  ];

  const renderLink = (item: HubLink, compact = false) => (
    <li key={item.icon}>
      <Link
        href={item.href}
        prefetch={false}
        target={item.external ? "_blank" : undefined}
        rel={item.external ? "noopener noreferrer" : undefined}
        className={`${styles.card} ${item.featured ? styles.featured : ""} ${compact ? styles.compact : ""}`}
      >
        <span className={styles.cardIcon} data-icon={item.icon}><HubIcon name={item.icon} /></span>
        <span className={styles.cardCopy}><strong>{item.title}</strong><span>{item.description}</span></span>
        <span className={styles.arrow}><Arrow external={item.external} /></span>
        {item.external && <span className="sr-only"> ({copy.newTab})</span>}
      </Link>
    </li>
  );

  return (
    <div className={styles.page}>
      <LinksBackdrop className={styles.backdrop} />
      <a className="skip" href="#main">{es ? "Ir a los enlaces" : "Skip to links"}</a>
      <div className={styles.shell}>
        <div className={styles.topbar}>
          <LinksQrTrigger
            lang={lang}
            qrValue={qrPayload(ROLLER_HOST, ROLLER_LINK_CODE)}
          />
          <nav className={styles.languages} aria-label={es ? "Idioma" : "Language"}>
            {(["es", "en"] as const).map((locale) => <Link key={locale} href={paths.links(locale)} hrefLang={locale} lang={locale} aria-label={locale === "es" ? "Español" : "English"} aria-current={locale === lang ? "page" : undefined}>{locale.toUpperCase()}</Link>)}
          </nav>
        </div>

        <main id="main" tabIndex={-1}>
          <header className={styles.profile}>
            <div className={styles.avatar}><Image src="/brand/tilcai-mark-white.png" width={68} height={68} alt="" priority /></div>
            <h1>TilcAI<span aria-hidden="true">.</span></h1>
            <p className={styles.intro}>{copy.intro}</p>
          </header>

          <nav aria-label={copy.links}>
            <ul className={styles.linkList} role="list">{links.map((item) => renderLink(item))}</ul>
          </nav>

          <section className={styles.resources} aria-labelledby="resources-title">
            <h2 id="resources-title">{copy.resources}</h2>
            <ul role="list">{resources.map((item) => renderLink(item, true))}</ul>
          </section>
        </main>

        <footer className={styles.footer}>
          <Link href={paths.roadmap(lang)}>{copy.roadmap}<Arrow /></Link>
          <Link className={styles.signature} href={paths.home(lang)}>tilcai.com</Link>
        </footer>
      </div>
    </div>
  );
}
