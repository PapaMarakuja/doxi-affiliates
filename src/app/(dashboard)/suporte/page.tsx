"use client";

import React, { useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faPaperPlane,
  faEnvelope,
  faCommentDots,
  faTag,
  faCircleCheck,
  faHourglassHalf,
  faMoneyBillTransfer,
  faLink,
} from "@fortawesome/free-solid-svg-icons";
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import { Card } from "@/src/components/ui/Card";
import { Input } from "@/src/components/ui/Input";
import { Textarea } from "@/src/components/ui/Textarea";
import { Select } from "@/src/components/ui/Select";
import { Button } from "@/src/components/ui/Button";
import { Alert } from "@/src/components/ui/Alert";
import { COMMISSION_HOLD_DAYS, SUPPORT_TOPICS, getErrorMessage } from "@/src/lib/utils";

const SUPPORT_EMAIL = "suporte@doxiwear.com";

const QUICK_ANSWERS: { icon: IconDefinition; title: string; text: string }[] = [
  {
    icon: faHourglassHalf,
    title: "Quando a comissão libera?",
    text: `${COMMISSION_HOLD_DAYS} dias depois da compra, que é o prazo de troca e devolução da loja.`,
  },
  {
    icon: faMoneyBillTransfer,
    title: "Como funciona o saque?",
    text: "A partir de R$ 10, um por semana, via PIX ou cupom com +5%. A gente paga em até 2 dias úteis.",
  },
  {
    icon: faLink,
    title: "Meu link aplica o cupom?",
    text: "Sim! Quem entra pelo seu link já chega na loja com o seu cupom aplicado.",
  },
];

export default function SuportePage() {
  const [topic, setTopic] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic) {
      setError("Escolha um assunto.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/suporte", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, email, message }),
      });
      const result: { error?: string } = await res.json();
      if (!res.ok) throw new Error(result.error ?? "Não foi possível enviar agora.");
      setSent(true);
    } catch (err) {
      setError(getErrorMessage(err, "Não foi possível enviar agora."));
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setTopic(null);
    setMessage("");
    setSent(false);
  };

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h2 className="page-title">Suporte</h2>
        <p className="page-subtitle">
          Ficou com alguma dúvida? Manda pra gente que a gente responde no seu e-mail.
        </p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <Card>
          {sent ? (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <FontAwesomeIcon icon={faCircleCheck} className="text-4xl text-success" />
              <h3 className="text-lg font-extrabold text-main">Mensagem enviada!</h3>
              <p className="max-w-sm text-sm text-muted">
                Recebemos a sua mensagem e vamos responder no <strong className="text-main">{email}</strong> assim que possível.
              </p>
              <Button variant="transparent" outline size="sm" className="mt-2" onClick={resetForm}>
                Enviar outra mensagem
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-2">
              <h3 className="section-title mb-4">
                <FontAwesomeIcon icon={faEnvelope} className="text-brand" />
                Envie uma mensagem
              </h3>

              {error && <Alert type="error" message={error} />}

              <Select
                label="Assunto"
                placeholder="Sobre o que você quer falar?"
                options={SUPPORT_TOPICS.map((t) => ({ value: t, label: t }))}
                value={topic}
                onChange={(v) => setTopic(typeof v === "string" ? v : null)}
                icon={<FontAwesomeIcon icon={faTag} />}
              />

              <Input
                label="E-mail para resposta"
                type="email"
                placeholder="seu@email.com"
                icon={<FontAwesomeIcon icon={faEnvelope} />}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={loading}
              />

              <Textarea
                label="Mensagem"
                placeholder="Conta pra gente o que aconteceu. Se for sobre um pedido, manda o número dele."
                icon={<FontAwesomeIcon icon={faCommentDots} />}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                minLength={10}
                maxLength={4000}
                required
                disabled={loading}
              />

              <Button type="submit" loading={loading} className="mt-2 self-end">
                <FontAwesomeIcon icon={faPaperPlane} />
                Enviar mensagem
              </Button>
            </form>
          )}
        </Card>

        <div className="flex flex-col gap-6">
          <Card>
            <h3 className="section-title mb-4">Respostas rápidas</h3>
            <ul className="m-0 flex list-none flex-col gap-4 p-0">
              {QUICK_ANSWERS.map((item) => (
                <li key={item.title} className="flex gap-3">
                  <div className="icon-tile icon-tile--sm">
                    <FontAwesomeIcon icon={item.icon} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-main">{item.title}</p>
                    <p className="text-sm text-muted">{item.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <h3 className="section-title mb-2">Prefere escrever direto?</h3>
            <p className="text-sm text-muted">
              Mande um e-mail para{" "}
              <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-brand hover:underline">
                {SUPPORT_EMAIL}
              </a>
              .
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
