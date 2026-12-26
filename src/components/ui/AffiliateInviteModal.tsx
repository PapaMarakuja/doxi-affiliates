"use client";

import React, { useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faWhatsapp } from "@fortawesome/free-brands-svg-icons";
import { faAt, faCopy, faPhone, faTriangleExclamation } from "@fortawesome/free-solid-svg-icons";
import { Button } from "@/src/components/ui/Button";
import { Input } from "@/src/components/ui/Input";
import { Modal } from "@/src/components/ui/Modal";
import { Textarea } from "@/src/components/ui/Textarea";
import { useToast } from "@/src/contexts/ToastContext";
import { resolveAuthEmail } from "@/src/lib/auth/usernameResolver";
import { maskPhone } from "@/src/lib/masks";
import { generatePassword, getErrorMessage, inviteMessage, slugify } from "@/src/lib/utils";
import type { ProfileWithEmail } from "@/src/types";

export interface AffiliateAccess {
  username: string;
  password: string;
}

interface AffiliateInviteModalProps {
  isOpen: boolean;
  onClose: () => void;
  affiliateId: string;
  affiliateName: string;
  phone: string;
  /** Quem já tem acesso vai direto pra mensagem. */
  access: AffiliateAccess | null;
  onAccessCreated: (profile: ProfileWithEmail, access: AffiliateAccess) => void;
}

const LOCAL_HOST = /^(localhost|127\.|192\.168\.|10\.)/;

async function postJson<T>(url: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(json?.error ?? "Erro ao criar o acesso.");
  return json.data;
}

/** Monte com `key` do afiliado: os campos começam preenchidos com os dados dele. */
export function AffiliateInviteModal({
  isOpen, onClose, affiliateId, affiliateName, phone: savedPhone, access, onAccessCreated,
}: AffiliateInviteModalProps) {
  const { addToast } = useToast();
  const [username, setUsername] = useState(() => slugify(affiliateName).replace(/-/g, "."));
  const [phone, setPhone] = useState(savedPhone);
  const [saving, setSaving] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const user = username.trim().toLowerCase();
    if (!/^[a-z0-9._-]+$/.test(user)) {
      addToast({ message: "Use só letras sem acento, números, ponto e traço no usuário.", type: "error" });
      return;
    }

    setSaving(true);
    try {
      const password = generatePassword();
      const profile = await postJson<ProfileWithEmail>("/api/profiles", {
        name: affiliateName,
        email: resolveAuthEmail(user),
        password,
        createAffiliate: false,
      });
      try {
        await postJson("/api/profiles/link", { affiliate_id: affiliateId, profile_id: profile.id });
      } catch {
        throw new Error("O acesso foi criado, mas não ficou ligado ao afiliado. Use Vincular Perfil para ligar.");
      }
      onAccessCreated(profile, { username: user, password });
    } catch (err) {
      addToast({ message: getErrorMessage(err, "Erro ao criar o acesso."), type: "error" });
    } finally {
      setSaving(false);
    }
  };

  const message = access ? inviteMessage(affiliateName, access.username, access.password, window.location.origin) : "";
  const phoneDigits = phone.replace(/\D/g, "");

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(message);
      return true;
    } catch {
      addToast({ message: "Não foi possível copiar. Selecione o texto e copie.", type: "error" });
      return false;
    }
  };

  const handleCopy = async () => {
    if (await copyInvite()) addToast({ message: "Convite copiado!", type: "success" });
  };

  // A senha vai pela área de transferência, não no endereço do WhatsApp (ficaria no histórico do navegador)
  const handleWhatsApp = async () => {
    if (!(await copyInvite())) return;
    addToast({ message: "Convite copiado! É só colar na conversa.", type: "success" });
    window.open(`https://wa.me/55${phoneDigits}`, "_blank", "noopener");
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={access ? "Enviar convite" : "Criar acesso"} size="md" id="affiliate-invite-modal">
      {!access ? (
        <form onSubmit={handleCreate} className="flex flex-col gap-4">
          <p className="text-sm text-muted">
            Com o acesso, {affiliateName} vê as próprias vendas, pega o material de divulgação e pede saque.
          </p>
          <Input
            id="invite_username"
            label="Usuário"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            icon={<FontAwesomeIcon icon={faAt} />}
            disabled={saving}
            autoCapitalize="none"
          />
          <p className="text-xs text-muted">A senha é gerada sozinha e já vai na mensagem do convite.</p>
          <Button type="submit" loading={saving}>Criar acesso</Button>
        </form>
      ) : (
        <div className="flex flex-col gap-4">
          {LOCAL_HOST.test(window.location.hostname) && (
            <div className="callout callout--warning">
              <FontAwesomeIcon icon={faTriangleExclamation} />
              <span>Você está no portal do seu computador, então o link do convite só abre aqui. Para enviar, abra esta página no site publicado.</span>
            </div>
          )}
          <Textarea label="Mensagem" value={message} readOnly rows={11} />
          <Input
            id="invite_phone"
            label="WhatsApp do afiliado (opcional)"
            type="tel"
            placeholder="(47) 99999-9999"
            value={phone}
            onChange={(e) => setPhone(maskPhone(e.target.value))}
            icon={<FontAwesomeIcon icon={faPhone} />}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Button type="button" outline onClick={handleCopy}>
              <FontAwesomeIcon icon={faCopy} /> Copiar convite
            </Button>
            <Button type="button" variant="success" onClick={handleWhatsApp} disabled={phoneDigits.length < 10}>
              <FontAwesomeIcon icon={faWhatsapp} /> Copiar e abrir WhatsApp
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
