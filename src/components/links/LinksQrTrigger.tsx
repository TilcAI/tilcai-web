"use client";

import Image from "next/image";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { StyledQr } from "@/components/roller/StyledQr";
import styles from "@/app/[lang]/links/links.module.css";
import type { Locale } from "@/lib/i18n";

function QrIcon() {
  return (
    <svg viewBox="0 0 22 22" fill="none" aria-hidden="true">
      {/* Three rounded QR finder frames matching StyledQr */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M2 0h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V2a2 2 0 0 1 2-2Zm0 1.2a.8.8 0 0 0-.8.8v3a.8.8 0 0 0 .8.8h3a.8.8 0 0 0 .8-.8V2a.8.8 0 0 0-.8-.8H2ZM17 0h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2V2a2 2 0 0 1 2-2Zm0 1.2a.8.8 0 0 0-.8.8v3a.8.8 0 0 0 .8.8h3a.8.8 0 0 0 .8-.8V2a.8.8 0 0 0-.8-.8h-3ZM2 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2Zm0 1.2a.8.8 0 0 0-.8.8v3a.8.8 0 0 0 .8.8h3a.8.8 0 0 0 .8-.8v-3a.8.8 0 0 0-.8-.8H2Z"
        fill="#090618"
      />
      <rect x="2.2" y="2.2" width="2.6" height="2.6" rx="0.7" fill="#5D35E8" />
      <rect x="17.2" y="2.2" width="2.6" height="2.6" rx="0.7" fill="#5D35E8" />
      <rect x="2.2" y="17.2" width="2.6" height="2.6" rx="0.7" fill="#5D35E8" />

      {/* Crisp data modules */}
      <g fill="#191046">
        <rect x="9" y="0" width="2" height="2" rx="0.6" />
        <rect x="12" y="2" width="2" height="2" rx="0.6" />
        <rect x="9" y="4" width="2" height="2" rx="0.6" />
        <rect x="0" y="9" width="2" height="2" rx="0.6" />
        <rect x="4" y="9" width="2" height="2" rx="0.6" />
        <rect x="2" y="12" width="2" height="2" rx="0.6" />
        <rect x="16" y="9" width="2" height="2" rx="0.6" />
        <rect x="20" y="9" width="2" height="2" rx="0.6" />
        <rect x="18" y="12" width="2" height="2" rx="0.6" />
        <rect x="9" y="16" width="2" height="2" rx="0.6" />
        <rect x="12" y="18" width="2" height="2" rx="0.6" />
        <rect x="9" y="20" width="2" height="2" rx="0.6" />
        <rect x="15" y="15" width="2" height="2" rx="0.6" />
        <rect x="18" y="15" width="2" height="2" rx="0.6" />
        <rect x="15" y="18" width="2" height="2" rx="0.6" />
        <rect x="19" y="19" width="3" height="3" rx="0.9" fill="#5D35E8" />
      </g>

      {/* Center TilcAI miniature mark */}
      <rect x="8" y="8" width="6" height="6" rx="1.6" fill="#090618" />
      <path
        d="M9.2 9.4v2h1v1.2h2.2v-1.2h-.6v.6h-1V10.6h1V9.4l-.6.6h-1.4z"
        fill="#FFFFFF"
      />
      <circle cx="12.5" cy="10.2" r="0.45" fill="#55E5DE" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <path d="M6 6 18 18M18 6 6 18" />
    </svg>
  );
}

export function LinksQrTrigger({
  lang,
  label,
  tagline,
  qrValue,
}: {
  lang: Locale;
  label?: string;
  tagline?: string;
  qrValue: string;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const es = lang === "es";

  const badgeLabel = label || (es ? "Enlaces oficiales" : "Official links");
  const modalTagline = tagline ?? (es ? "Tu agente opera. Tú decides." : "Your agent transacts. You decide.");
  const copyText = {
    openLabel: es ? `${badgeLabel} · Ver código QR en pantalla completa` : `${badgeLabel} · Open full-screen QR code`,
    close: es ? "Cerrar" : "Close",
    scanHeading: es ? "Escanea para abrir los enlaces" : "Scan to open official links",
    scanHint: es
      ? "Apunta con la cámara de tu teléfono para abrir todos los canales oficiales de TilcAI."
      : "Point your phone camera here to open all official TilcAI channels.",
  };

  const closeModal = useCallback(() => {
    setOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  }, []);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeModal();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, closeModal]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={label ? styles.official : `${styles.official} ${styles.officialIconOnly}`}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={copyText.openLabel}
      >
        <span className={styles.officialQrIcon}>
          <QrIcon />
        </span>
        {label ? <span>{label}</span> : null}
      </button>

      {open &&
        createPortal(
          <div
            className={styles.qrModal}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            onClick={(e) => {
              if (e.target === e.currentTarget) closeModal();
            }}
          >
            <div className={styles.qrModalBar}>
              <div className={styles.qrBrandPill}>
                <Image src="/brand/tilcai-mark-white.png" width={24} height={24} alt="" />
                <span>TilcAI</span>
                <span className={styles.qrBrandTag}>{badgeLabel}</span>
              </div>
              <button
                ref={closeRef}
                type="button"
                className={styles.qrClose}
                onClick={closeModal}
                aria-label={copyText.close}
              >
                <CloseIcon />
                <span>{copyText.close}</span>
              </button>
            </div>

            <div className={styles.qrStage} onClick={(e) => { if (e.target === e.currentTarget) closeModal(); }}>
              <div className={styles.qrModalCard}>
                <div className={styles.qrFrame}>
                  <StyledQr payload={qrValue} className={styles.qrSvg} title={`TilcAI QR (${qrValue})`} />
                </div>

                <div className={styles.qrInfo}>
                  <div className={styles.qrInfoBrand}>
                    <div className={styles.qrAvatar}>
                      <Image src="/brand/tilcai-mark-white.png" width={40} height={40} alt="" />
                    </div>
                    <div>
                      <p className={styles.qrBrandName}>
                        TilcAI<span aria-hidden="true">.</span>
                      </p>
                      <p className={styles.qrTagline}>{modalTagline}</p>
                    </div>
                  </div>

                  <h2 id={titleId} className={styles.qrHeading}>
                    {copyText.scanHeading}
                  </h2>
                  <p className={styles.qrHint}>{copyText.scanHint}</p>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
