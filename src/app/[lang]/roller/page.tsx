import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RollerPoster } from "@/components/roller/RollerPoster";
import { isLocale } from "@/lib/i18n";
import { qrPayload } from "@/lib/links/spec";
import { ROLLER_COPY, ROLLER_HOST, ROLLER_LINK_CODE } from "@/lib/roller/copy";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  const es = lang === "es";
  return {
    title: "Roller 100 × 200 cm · TilcAI",
    description: es
      ? "Diseño interactivo 3D y exportable a PDF (100 × 200 cm) del roller de TilcAI."
      : "Interactive 3D and PDF-exportable (100 × 200 cm) roller banner for TilcAI.",
    robots: { index: false, follow: false },
  };
}

export default async function RollerPage({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return (
    <RollerPoster
      copy={ROLLER_COPY[lang]}
      qrPayload={qrPayload(ROLLER_HOST, ROLLER_LINK_CODE)}
      domain={ROLLER_HOST}
    />
  );
}
