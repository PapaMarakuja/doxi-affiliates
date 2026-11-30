'use client';

import React from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faImage,
  faMobileScreen,
  faCommentDots,
  faCheck,
  faXmark,
  faCircleCheck,
  faCircleXmark,
} from '@fortawesome/free-solid-svg-icons';
import { Checkbox } from '@/src/components/ui/Checkbox';

// ─── Shared sub-components ─────────────────────────────────────────────────

interface SubStepHeaderProps {
  iconEl: React.ReactNode;
  title: string;
  subtitle: string;
}

function SubStepHeader({ iconEl, title, subtitle }: SubStepHeaderProps) {
  return (
    <div className="cad-rules-header">
      <div className="cad-rules-header-icon">{iconEl}</div>
      <div>
        <div className="cad-rules-header-title">{title}</div>
        <div className="cad-rules-header-subtitle">{subtitle}</div>
      </div>
    </div>
  );
}

interface RuleItemProps {
  allowed: boolean;
  text: string;
}

function RuleItem({ allowed, text }: RuleItemProps) {
  return (
    <li className="cad-rules-item">
      <FontAwesomeIcon
        icon={allowed ? faCheck : faXmark}
        className={`cad-rules-item-icon ${allowed ? 'cad-rules-item-icon--ok' : 'cad-rules-item-icon--no'}`}
      />
      <span>{text}</span>
    </li>
  );
}

// ─── Sub-step 1: Uso da Marca ──────────────────────────────────────────────

export function StepRegrasMarca() {
  return (
    <div className="cad-rules-section">
      <SubStepHeader
        iconEl={<FontAwesomeIcon icon={faImage} />}
        title="Uso da marca Doxi"
        subtitle="Usar o logo é opcional"
      />

      <p className="cad-rules-intro">
        Você não precisa usar o logo da Doxi nas suas publicações. Se quiser usar, é só seguir estas dicas:
      </p>

      <div className="cad-rules-dual-grid">
        {/* O que fazer */}
        <div className="cad-rules-col">
          <div className="cad-rules-col-title cad-rules-col-title--ok">
            <FontAwesomeIcon icon={faCircleCheck} /> O que fazer
          </div>
          <ul className="cad-rules-list">
            <RuleItem allowed text="Use os logos oficiais que a gente te enviar." />
            <RuleItem allowed text="Marque a Doxi! A gente adora repostar, e os posts sem o cupom à mostra são os que dá pra compartilhar." />
            <RuleItem allowed text="Prefira divulgar com o seu link: ele aplica o cupom sozinho e deixa o post mais limpinho." />
          </ul>
        </div>

        {/* O que evitar */}
        <div className="cad-rules-col">
          <div className="cad-rules-col-title cad-rules-col-title--no">
            <FontAwesomeIcon icon={faCircleXmark} /> O que evitar
          </div>
          <ul className="cad-rules-list">
            <RuleItem allowed={false} text="Distorcer o logo, mudar as cores ou escrever por cima dele." />
            <RuleItem allowed={false} text="Fazer sorteios ou promoções em nome da Doxi sem combinar com a gente antes." />
          </ul>
        </div>
      </div>
    </div>
  );
}

// ─── Sub-step 2: Canais Permitidos ────────────────────────────────────────

const ALLOWED_CHANNELS = [
  'Instagram',
  'TikTok',
  'YouTube',
  'Pinterest',
  'Blog pessoal',
  'WhatsApp',
  'Anúncios pagos',
];

const FORBIDDEN_CHANNELS = [
  'Spam em grupos ou comentários',
  'Sites de cupons e cashback automáticos',
  'Disparo em massa de mensagens',
  'Perfis comprados ou automatizados',
];

export function StepRegrasCanais() {
  return (
    <div className="cad-rules-section">
      <SubStepHeader
        iconEl={<FontAwesomeIcon icon={faMobileScreen} />}
        title="Canais de Divulgação"
        subtitle="Onde divulgar a Doxi"
      />

      <p className="cad-rules-intro">
        Fique à vontade pra divulgar onde você conversa com o seu público, inclusive com anúncios pagos. Só pedimos que não seja de um jeito invasivo:
      </p>

      <div className="cad-rules-dual-grid">
        <div className="cad-rules-col">
          <div className="cad-rules-col-title cad-rules-col-title--ok">
            <FontAwesomeIcon icon={faCircleCheck} /> Canais permitidos
          </div>
          <div className="cad-channel-tags">
            {ALLOWED_CHANNELS.map((ch) => (
              <span key={ch} className="cad-channel-tag cad-channel-tag--allowed">{ch}</span>
            ))}
          </div>
        </div>

        <div className="cad-rules-col">
          <div className="cad-rules-col-title cad-rules-col-title--no">
            <FontAwesomeIcon icon={faCircleXmark} /> Não é permitido
          </div>
          <div className="cad-channel-tags">
            {FORBIDDEN_CHANNELS.map((ch) => (
              <span key={ch} className="cad-channel-tag cad-channel-tag--forbidden">{ch}</span>
            ))}
          </div>
        </div>
      </div>

      <div className="cad-rules-note">
        Ficou na dúvida sobre algum canal? É só chamar a gente antes de publicar.
      </div>
    </div>
  );
}

// ─── Sub-step 3: Linguagem + Checkbox ─────────────────────────────────────

interface StepRegrasLinguagemProps {
  agreed: boolean;
  onChange: (v: boolean) => void;
  error?: string;
}

export function StepRegrasLinguagem({ agreed, onChange, error }: StepRegrasLinguagemProps) {
  return (
    <div className="cad-rules-section">
      <SubStepHeader
        iconEl={<FontAwesomeIcon icon={faCommentDots} />}
        title="Tom de Comunicação"
        subtitle="Do seu jeitinho"
      />

      <p className="cad-rules-intro">
        A gente quer que você fale da Doxi com naturalidade, do seu jeito. É isso que aproxima a sua comunidade:
      </p>

      <div className="cad-rules-dual-grid">
        {/* Boas práticas */}
        <div className="cad-rules-col">
          <div className="cad-rules-col-title cad-rules-col-title--ok">
            <FontAwesomeIcon icon={faCircleCheck} /> Boas práticas
          </div>
          <ul className="cad-rules-list">
            <RuleItem allowed text="Mostre o seu salsicha usando as peças no dia a dia." />
            <RuleItem allowed text="Fale com leveza e alegria, sem exagerar nas promessas." />
            <RuleItem allowed text="Ainda não experimentou alguma peça? Tudo bem contar isso." />
          </ul>
        </div>

        {/* Evite */}
        <div className="cad-rules-col">
          <div className="cad-rules-col-title cad-rules-col-title--no">
            <FontAwesomeIcon icon={faCircleXmark} /> O que evitar
          </div>
          <ul className="cad-rules-list">
            <RuleItem allowed={false} text="Falar mal de outras marcas." />
            <RuleItem allowed={false} text="Criar urgência ('última chance') quando não tiver promoção rolando." />
            <RuleItem allowed={false} text="Passar preço, tamanho ou prazo diferentes dos que estão na loja." />
          </ul>
        </div>
      </div>

      <div className="cad-rules-agreement">
        <Checkbox
          label="Li e concordo com as regras do programa de afiliados DoxiClub"
          checked={agreed}
          onChange={onChange}
        />
        {error && (
          <span className="cad-field-error">{error}</span>
        )}
      </div>
    </div>
  );
}
