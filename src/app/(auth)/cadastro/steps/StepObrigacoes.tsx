'use client';

import React from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faCalendarXmark,
  faHandshake,
  faHeartCrack,
} from '@fortawesome/free-solid-svg-icons';
import { Checkbox } from '@/src/components/ui/Checkbox';

interface StepObrigacoesProps {
  agreed: boolean;
  onChange: (v: boolean) => void;
  error?: string;
}

export function StepObrigacoes({ agreed, onChange, error }: StepObrigacoesProps) {
  return (
    <div className="cad-obligations">
      <p className="cad-section-intro">
        Aqui não tem meta nem cobrança. A gente acredita em parcerias leves, com conversa aberta e carinho dos dois lados:
      </p>

      <div className="cad-obligation-items">
        <div className="cad-obligation-item">
          <div className="cad-obligation-item-icon">
            <FontAwesomeIcon icon={faCalendarXmark} />
          </div>
          <strong className="cad-obligation-item-title">
            Sem frequência obrigatória
          </strong>
          <p className="cad-obligation-item-text">
            Você publica no seu ritmo, quando fizer sentido pra você.
          </p>
        </div>

        <div className="cad-obligation-item">
          <div className="cad-obligation-item-icon">
            <FontAwesomeIcon icon={faHandshake} />
          </div>
          <strong className="cad-obligation-item-title">
            Mão dupla e boa fé
          </strong>
          <p className="cad-obligation-item-text">
            A gente te apoia com suporte, vales e comissão. Em troca, só pedimos conversa sincera e carinho com a Doxi.
          </p>
        </div>

        <div className="cad-obligation-item cad-obligation-item--warning">
          <div className="cad-obligation-item-icon cad-obligation-item-icon--warning">
            <FontAwesomeIcon icon={faHeartCrack} />
          </div>
          <strong className="cad-obligation-item-title">
            A gente sente sua falta!
          </strong>
          <p className="cad-obligation-item-text">
            A vida acontece, e tudo bem precisar de uma pausa. Só pedimos que você avise a gente, porque é a conversa que mantém a nossa parceria de pé.
          </p>
        </div>
      </div>

      <div className="cad-rules-agreement">
        <Checkbox
          label="Li e concordo com as diretrizes de parceria do DoxiClub"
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
