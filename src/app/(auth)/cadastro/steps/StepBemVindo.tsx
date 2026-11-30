'use client';

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faHeart,
  faCommentDots,
  faHourglassHalf,
} from '@fortawesome/free-solid-svg-icons';

export function StepBemVindo() {
  return (
    <div className="cad-welcome">
      <h2 className="cad-welcome-title">Que alegria ter você aqui!</h2>
      <p className="cad-welcome-subtitle">
        Ficamos muito felizes com o seu interesse em fazer parte do DoxiClub, o programa de afiliados da Doxi.
        Nas próximas etapas a gente te conta como tudo funciona e quer conhecer um pouquinho de você e do seu salsicha.
      </p>

      <div className="cad-info-list">
        <div className="cad-info-item">
          <div className="cad-info-item-icon">
            <FontAwesomeIcon icon={faHeart} />
          </div>
          <strong className="cad-info-item-title">Feito com carinho</strong>
          <p className="cad-info-item-text">A gente olha cada perfil com atenção, um por um.</p>
        </div>

        <div className="cad-info-item">
          <div className="cad-info-item-icon">
            <FontAwesomeIcon icon={faHourglassHalf} />
          </div>
          <strong className="cad-info-item-title">Até 5 dias úteis</strong>
          <p className="cad-info-item-text">Costumamos responder antes, mas esse é o nosso prazo.</p>
        </div>

        <div className="cad-info-item">
          <div className="cad-info-item-icon">
            <FontAwesomeIcon icon={faCommentDots} />
          </div>
          <strong className="cad-info-item-title">Pertinho de você</strong>
          <p className="cad-info-item-text">A gente fala com você pelo WhatsApp ou e-mail que você informar.</p>
        </div>
      </div>
    </div>
  );
}
