'use client';

import React from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faTag,
  faLink,
  faCoins,
  faGift,
  faPaw,
  faArrowTrendUp,
  faMinus,
  faEquals,
  faXmark,
  faCalendarCheck,
} from '@fortawesome/free-solid-svg-icons';
import { CASHBACK_ANNOUNCED } from '@/src/lib/cashback';

export function StepBeneficios() {
  return (
    <div className="cad-benefits-container">
      {/* ── Banner de Destaque Inicial ── */}
      <div className="cad-benefits-hero-banner">
        <div className="cad-benefits-hero-header">
          <div className="cad-benefits-hero-icon">
            <FontAwesomeIcon icon={faPaw} />
          </div>
          <h3 className="cad-benefits-hero-title">Looks pro seu salsicha e comissão no seu bolso</h3>
        </div>
        <p className="cad-benefits-hero-desc">
          Ser afiliado Doxi é uma parceria de mão dupla: você compartilha a Doxi com quem te acompanha, e a gente retribui com comissão, mimos e muito carinho.
        </p>
      </div>

      {/* ── Tópico 1: Cupom & Link ── */}
      <div className="cad-benefit-block">
        <div className="cad-benefit-block-header">
          <div className="cad-benefit-block-icon">
            <FontAwesomeIcon icon={faTag} />
          </div>
          <div>
            <h4 className="cad-benefit-block-title">Seu cupom e seu link</h4>
            <span className="cad-benefit-block-sub">Feitos com o seu nome, pra sua comunidade</span>
          </div>
        </div>

        <div className="cad-benefit-block-body">
          <p className="cad-benefit-text">
            Você recebe um cupom com o seu nome que dá <strong>5% de desconto</strong> pra quem compra, e cada compra com ele vira comissão pra você.
          </p>
          <p className="cad-benefit-text">
            E tem um jeitinho ainda mais prático: o seu <strong>link</strong>. Quem clica nele já chega na loja com o cupom aplicado, sem precisar digitar nada.
          </p>

          <div className="cad-benefit-tools-grid">
            <div className="cad-tool-card">
              <span className="cad-tool-label">Seu cupom</span>
              <div className="cad-coupon-display">
                <FontAwesomeIcon icon={faTag} className="cad-coupon-display-icon" />
                <span className="cad-coupon-code">SEUNOME</span>
                <span className="cad-badge-discount">5% OFF</span>
              </div>
            </div>

            <div className="cad-tool-card">
              <span className="cad-tool-label">Seu link</span>
              <div className="cad-link-display">
                <FontAwesomeIcon icon={faLink} className="cad-link-display-icon" />
                <code className="cad-link-url">doxiwear.com/discount/SEUNOME</code>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Tópico 2: Comissão, saque e vales ── */}
      <div className="cad-benefit-block">
        <div className="cad-benefit-block-header">
          <div className="cad-benefit-block-icon">
            <FontAwesomeIcon icon={faCoins} />
          </div>
          <div>
            <h4 className="cad-benefit-block-title">Comissão e mimos</h4>
            <span className="cad-benefit-block-sub">Um carinho pra você e pro seu salsicha</span>
          </div>
        </div>

        <div className="cad-benefit-block-body">
          <div className="cad-growth-callout">
            <FontAwesomeIcon icon={faArrowTrendUp} className="cad-growth-callout-icon" />
            <div>
              <strong>Você começa com 5% de comissão</strong>
              <p>E ela cresce junto com a nossa parceria, conforme as suas vendas aumentam.</p>
            </div>
          </div>

          <div className="cad-growth-callout cad-growth-callout--brand">
            <FontAwesomeIcon icon={faCalendarCheck} className="cad-growth-callout-icon" />
            <div>
              <strong>Saque quando quiser</strong>
              <p>
                A partir de R$ 10, por <strong>PIX</strong> ou em <strong>cupom na loja com +5% de bônus</strong>. Cada comissão fica disponível 7 dias depois da compra.
              </p>
            </div>
          </div>

          <p className="cad-benefit-text">
            E pra quem está sempre com a gente, ainda tem <strong>Vales DoxiClub</strong> pra resgatar peças novas na loja.
          </p>

          {/* Exemplo de uma venda: pedido (produtos + frete) − cupom − frete = base × 5% */}
          <div className="cad-calculation-section">
            <span className="cad-calc-title">Como fica uma venda</span>

            <div className="cad-calc-flow">
              <div className="cad-calc-step">
                <span className="cad-calc-step-label">Pedido</span>
                <span className="cad-calc-step-val">R$ 175,00</span>
              </div>
              <div className="cad-calc-operator">
                <FontAwesomeIcon icon={faMinus} />
              </div>
              <div className="cad-calc-step">
                <span className="cad-calc-step-label">Cupom (5%)</span>
                <span className="cad-calc-step-val">R$ 7,50</span>
              </div>
              <div className="cad-calc-operator">
                <FontAwesomeIcon icon={faMinus} />
              </div>
              <div className="cad-calc-step">
                <span className="cad-calc-step-label">Frete</span>
                <span className="cad-calc-step-val">R$ 25,00</span>
              </div>
              <div className="cad-calc-operator">
                <FontAwesomeIcon icon={faEquals} />
              </div>
              <div className="cad-calc-step cad-calc-step--base">
                <span className="cad-calc-step-label">Base</span>
                <span className="cad-calc-step-val">R$ 142,50</span>
              </div>
              <div className="cad-calc-operator">
                <FontAwesomeIcon icon={faXmark} />
              </div>
              <div className="cad-calc-step cad-calc-step--rate">
                <span className="cad-calc-step-label">Comissão</span>
                <span className="cad-calc-step-val">5%</span>
              </div>
            </div>

            <div className="cad-calc-result-box">
              <div className="cad-calc-result-left">
                <FontAwesomeIcon icon={faGift} className="cad-calc-result-icon" />
                <span>Seu ganho nessa venda</span>
              </div>
              <div className="cad-calc-result-amount">R$ 7,13</div>
            </div>
            {CASHBACK_ANNOUNCED && (
              <p className="cad-benefit-text">Se o cliente usar cashback da Doxi, ele também sai da base, como o cupom.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
