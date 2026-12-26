"use client";

import React, { useState } from "react";
import Image from "next/image";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faWhatsapp } from "@fortawesome/free-brands-svg-icons";
import { faCopy, faDownload, faLink, faShareNodes } from "@fortawesome/free-solid-svg-icons";
import { Button } from "@/src/components/ui/Button";
import { Modal } from "@/src/components/ui/Modal";
import { SegmentedControl, type SegmentedOption } from "@/src/components/ui/SegmentedControl";
import { Textarea } from "@/src/components/ui/Textarea";
import { useToast } from "@/src/contexts/ToastContext";
import { getAffiliateLink, shareCaption, slugify, type CaptionStyle } from "@/src/lib/utils";
import type { ShareCoupon, ShowcaseProduct } from "@/src/types";

const CAPTION_OPTIONS: SegmentedOption<CaptionStyle>[] = [
  { value: "friendly", label: "Carinhosa" },
  { value: "direct", label: "Direta" },
  { value: "stories", label: "Stories" },
];

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: ShowcaseProduct | null;
  coupon: ShareCoupon;
}

async function fetchPhoto(product: ShowcaseProduct): Promise<File> {
  const res = await fetch(product.image_url ?? "");
  if (!res.ok) throw new Error(`Foto respondeu ${res.status}`);
  const blob = await res.blob();
  return new File([blob], `${slugify(product.name)}.${blob.type.split("/")[1] ?? "jpg"}`, { type: blob.type });
}

export function ShareModal({ isOpen, onClose, product, coupon }: ShareModalProps) {
  const { addToast } = useToast();
  const [style, setStyle] = useState<CaptionStyle>("friendly");
  const [busy, setBusy] = useState<"share" | "download" | null>(null);

  if (!product) return null;

  const link = getAffiliateLink(coupon.code, product.url);
  const caption = shareCaption(style, product, coupon);
  const canShareFiles = typeof navigator !== "undefined" && "canShare" in navigator;

  const copy = async (text: string, message: string) => {
    try {
      await navigator.clipboard.writeText(text);
      addToast({ message, type: "success" });
    } catch {
      addToast({ message: "Não foi possível copiar. Selecione o texto e copie.", type: "error" });
    }
  };

  const withPhoto = async (action: "share" | "download", run: (photo: File) => Promise<void> | void) => {
    setBusy(action);
    try {
      await run(await fetchPhoto(product));
    } catch (err) {
      // Fechar a janela de compartilhar do celular também cai aqui
      if (err instanceof Error && err.name === "AbortError") return;
      console.error(err);
      addToast({ message: "Não foi possível usar a foto agora. Tente de novo.", type: "error" });
    } finally {
      setBusy(null);
    }
  };

  const handleShare = () =>
    withPhoto("share", async (photo) => {
      const data = { files: [photo], text: caption };
      await navigator.share(navigator.canShare(data) ? data : { text: caption });
    });

  const handleDownload = () =>
    withPhoto("download", (photo) => {
      const url = URL.createObjectURL(photo);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = photo.name;
      anchor.click();
      URL.revokeObjectURL(url);
    });

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Divulgar produto" size="md" id="share-modal">
      <div className="flex flex-col gap-5">
        <div className="flex items-center gap-4">
          {product.image_url && (
            <Image src={product.image_url} alt="" width={96} height={96} unoptimized className="size-24 shrink-0 rounded-xl object-cover" />
          )}
          <div className="min-w-0">
            <p className="font-bold text-main">{product.name}</p>
            <p className="mt-1 text-sm text-muted">
              {style === "stories"
                ? "No Stories, cole o link na figurinha de link."
                : "O link abre direto no produto, já com o seu cupom."}
            </p>
          </div>
        </div>

        <SegmentedControl label="Jeito de falar" options={CAPTION_OPTIONS} value={style} onChange={setStyle} />
        <Textarea label="Legenda" value={caption} readOnly rows={7} />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Button type="button" onClick={() => copy(caption, "Legenda copiada!")}>
            <FontAwesomeIcon icon={faCopy} /> Copiar legenda
          </Button>
          <Button
            type="button"
            variant="success"
            onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(caption)}`, "_blank", "noopener")}
          >
            <FontAwesomeIcon icon={faWhatsapp} /> WhatsApp
          </Button>
          <Button type="button" outline onClick={() => copy(link, "Link copiado!")}>
            <FontAwesomeIcon icon={faLink} /> Copiar só o link
          </Button>
          {product.image_url && (
            <Button type="button" outline onClick={handleDownload} loading={busy === "download"} disabled={busy !== null}>
              <FontAwesomeIcon icon={faDownload} /> Baixar foto
            </Button>
          )}
          {product.image_url && canShareFiles && (
            <Button type="button" outline className="sm:col-span-2" onClick={handleShare} loading={busy === "share"} disabled={busy !== null}>
              <FontAwesomeIcon icon={faShareNodes} /> Compartilhar foto e legenda
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
