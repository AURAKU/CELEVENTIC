"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { Camera, ImagePlus, Loader2, Trash2, X } from "lucide-react";
import {
  MEMORY_VAULT_IMAGE_COMPRESSION,
  smartCompressImage,
} from "@/lib/image/smart-compress";
import { SERAPHINE_LAYOUT_SLUG } from "@/lib/experience/aurelia-editorial";
import { liveAlbumPaths, type LiveAlbumItem } from "@/lib/memory/live-album";
import { useLocale } from "@/components/i18n/locale-provider";
import styles from "./live-album-experience.module.css";

const IMAGE_ACCEPT = "image/*,.jpg,.jpeg,.png,.webp,.gif,.heic,.heif,.avif";

async function prepareFile(file: File): Promise<File> {
  if (!file.type.startsWith("image/") && !/\.(jpe?g|png|webp|gif|heic|heif|avif)$/i.test(file.name)) {
    return file;
  }
  try {
    const compressed = await smartCompressImage(file, MEMORY_VAULT_IMAGE_COMPRESSION);
    const ext = compressed.blob.type.includes("png")
      ? "png"
      : compressed.blob.type.includes("webp")
        ? "webp"
        : "jpg";
    const stem = file.name.replace(/\.[^.]+$/, "") || "memory";
    return new File([compressed.blob], `${stem}.${ext}`, { type: compressed.blob.type });
  } catch {
    return file;
  }
}

export function LiveAlbumExperience({
  invitationId,
  eventTitle,
  showLens = true,
  showGallery = true,
  compact = false,
}: {
  invitationId: string;
  eventTitle: string;
  showLens?: boolean;
  showGallery?: boolean;
  compact?: boolean;
}) {
  const { t } = useLocale();
  const { key, api } = liveAlbumPaths(invitationId);
  const [guestName, setGuestName] = useState("");
  const [items, setItems] = useState<LiveAlbumItem[]>([]);
  const [canModerate, setCanModerate] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadingGallery, setLoadingGallery] = useState(showGallery);
  const [openId, setOpenId] = useState<string | null>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const openItem = items.find((item) => item.id === openId) ?? null;

  const loadGallery = useCallback(async () => {
    if (!showGallery) return;
    setLoadingGallery(true);
    try {
      const res = await fetch(api, { cache: "no-store", credentials: "same-origin" });
      const json = (await res.json()) as {
        data?: { items?: LiveAlbumItem[]; canModerate?: boolean };
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || t("invite.album_open_failed"));
      setItems(json.data?.items ?? []);
      setCanModerate(Boolean(json.data?.canModerate));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("invite.album_open_failed"));
    } finally {
      setLoadingGallery(false);
    }
  }, [api, showGallery, t]);

  useEffect(() => {
    void loadGallery();
  }, [loadGallery]);

  useEffect(() => {
    if (!openItem) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenId(null);
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [openItem]);

  const onFiles = async (list: FileList | null) => {
    if (!list?.length) return;
    setError(null);
    setBusy(true);
    let uploaded = 0;
    try {
      for (const file of Array.from(list)) {
        setStatus(t("invite.album_saving", { name: file.name }));
        const prepared = await prepareFile(file);
        const form = new FormData();
        form.append("file", prepared);
        if (guestName.trim()) form.append("guestName", guestName.trim());
        const res = await fetch(api, { method: "POST", body: form });
        const json = (await res.json()) as { data?: LiveAlbumItem; error?: string };
        if (!res.ok || !json.data) throw new Error(json.error || t("invite.album_save_failed"));
        setItems((prev) => [json.data!, ...prev.filter((item) => item.id !== json.data!.id)]);
        uploaded += 1;
      }
      setStatus(uploaded === 1 ? t("invite.album_added_one") : t("invite.album_added_many", { count: uploaded }));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("invite.album_save_failed"));
      setStatus(null);
    } finally {
      setBusy(false);
      if (cameraRef.current) cameraRef.current.value = "";
    }
  };

  const removeItem = async (item: LiveAlbumItem) => {
    if (!canModerate) return;
    const confirmed = window.confirm(
      t("invite.album_confirm_remove")
    );
    if (!confirmed) return;
    setError(null);
    try {
      const res = await fetch(`${api}/${item.id}`, {
        method: "DELETE",
        credentials: "same-origin",
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || t("invite.album_remove_failed"));
      setItems((prev) => prev.filter((entry) => entry.id !== item.id));
      setOpenId((current) => (current === item.id ? null : current));
      setStatus(t("invite.album_removed"));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("invite.album_remove_failed"));
    }
  };

  return (
    <div className={`${styles.wrap} ${busy ? styles.busy : ""}`}>
      {showLens ? (
        <div className={styles.lens}>
          <label className={styles.nameField}>
            <span>{t("invite.album_name_optional")}</span>
            <input
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              maxLength={80}
              placeholder={t("invite.album_name_placeholder")}
              autoComplete="name"
            />
          </label>
          <div className={styles.fileRow}>
            <label className={`${styles.fileBtn} ${styles.fill}`}>
              <Camera size={14} aria-hidden />
              {t("invite.album_use_lens")}
              <input
                ref={cameraRef}
                type="file"
                accept={IMAGE_ACCEPT}
                capture="environment"
                onChange={(e) => void onFiles(e.target.files)}
              />
            </label>
            <label className={`${styles.fileBtn} ${styles.ghost}`}>
              <ImagePlus size={14} aria-hidden />
              {t("invite.album_choose_library")}
              <input
                type="file"
                accept={IMAGE_ACCEPT}
                multiple
                onChange={(e) => void onFiles(e.target.files)}
              />
            </label>
          </div>
          {status ? <p className={styles.status}>{status}</p> : null}
          {error ? <p className={`${styles.status} ${styles.statusError}`}>{error}</p> : null}
        </div>
      ) : null}

      {showGallery ? (
        loadingGallery && items.length === 0 ? (
          <p className={styles.empty}>
            <Loader2 size={16} className="inline animate-spin" aria-hidden /> {t("invite.album_opening")}
          </p>
        ) : items.length === 0 ? (
          <p className={styles.empty}>
            {compact
              ? t("invite.album_waiting")
              : t("invite.album_empty_event", { title: eventTitle })}
          </p>
        ) : (
          <div className={styles.grid} role="list">
            {items.map((item) => (
              <figure className={styles.tile} key={item.id} role="listitem">
                <button
                  type="button"
                  className={styles.tileOpen}
                  onClick={() => setOpenId(item.id)}
                  aria-label={
                    item.guestName
                      ? t("invite.album_open_from", { name: item.guestName })
                      : t("invite.album_open_photo")
                  }
                >
                  {item.mediaType === "video" ? (
                    <video src={item.url} muted playsInline preload="metadata" />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.url}
                      alt={item.guestName ? t("invite.album_memory_from", { name: item.guestName }) : t("invite.album_guest_memory")}
                    />
                  )}
                </button>
                {canModerate ? (
                  <button
                    type="button"
                    className={styles.remove}
                    aria-label={t("invite.album_remove_photo")}
                    onClick={(event) => {
                      event.stopPropagation();
                      void removeItem(item);
                    }}
                  >
                    <Trash2 size={14} aria-hidden />
                  </button>
                ) : null}
                {item.guestName ? <figcaption className={styles.caption}>{item.guestName}</figcaption> : null}
              </figure>
            ))}
          </div>
        )
      ) : null}

      {openItem ? (
        <div
          className={styles.stage}
          role="dialog"
          aria-modal="true"
          aria-label={t("invite.album_guest_photograph")}
          onClick={() => setOpenId(null)}
        >
          <button
            ref={closeRef}
            type="button"
            className={styles.stageClose}
            aria-label={t("invite.album_close_photo")}
            onClick={() => setOpenId(null)}
          >
            <X size={22} aria-hidden />
            {t("common.close")}
          </button>
          <div
            className={styles.stageFrame}
            onClick={(event) => event.stopPropagation()}
          >
            {openItem.mediaType === "video" ? (
              <video src={openItem.url} controls autoPlay playsInline />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={openItem.url}
                alt={openItem.guestName ? t("invite.album_memory_from", { name: openItem.guestName }) : t("invite.album_guest_memory")}
              />
            )}
            {openItem.guestName ? <p className={styles.stageCaption}>{openItem.guestName}</p> : null}
            {canModerate ? (
              <button
                type="button"
                className={styles.stageRemove}
                aria-label={t("invite.album_remove_photograph")}
                onClick={() => void removeItem(openItem)}
              >
                <Trash2 size={16} aria-hidden />
                {t("common.remove")}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function LiveAlbumPageShell({
  invitationId,
  eventTitle,
  openLens,
  identity,
  cssVars,
}: {
  invitationId: string;
  eventTitle: string;
  openLens: boolean;
  identity?: {
    title?: string | null;
    eyebrow?: string | null;
    subtitle?: string | null;
    lede?: string | null;
    logoUrl?: string | null;
    monogram?: string | null;
    layout?: string | null;
  } | null;
  cssVars?: CSSProperties;
}) {
  const { t } = useLocale();
  const title = identity?.title?.trim() || eventTitle;
  const eyebrow = identity?.eyebrow?.trim() || t("invite.album_shared");
  const lede =
    identity?.lede?.trim() ||
    (openLens ? t("invite.album_lede_lens") : t("invite.album_lede_view"));
  const isSeraphine = identity?.layout === SERAPHINE_LAYOUT_SLUG;

  return (
    <div
      className={`${styles.wrap} ${styles.page} ${isSeraphine ? styles.seraphine : ""}`}
      style={cssVars}
      data-album-layout={identity?.layout || undefined}
    >
      <div className={styles.pageInner}>
        {identity?.logoUrl ? (
          <div className={styles.brand}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={identity.logoUrl} alt={identity.monogram?.trim() || title} />
          </div>
        ) : identity?.monogram ? (
          <p className={styles.brandLetters}>{identity.monogram}</p>
        ) : null}
        <span className={styles.eyebrow}>{eyebrow}</span>
        <h1 className={styles.title}>{title}</h1>
        {identity?.subtitle ? <p className={styles.dateLine}>{identity.subtitle}</p> : null}
        <div className={styles.rule} aria-hidden />
        <p className={styles.lede}>{lede}</p>
        <LiveAlbumExperience
          invitationId={invitationId}
          eventTitle={title}
          showLens={openLens}
          showGallery
        />
      </div>
    </div>
  );
}
