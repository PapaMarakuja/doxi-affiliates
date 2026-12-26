import nodemailer from 'nodemailer';
import { maskPhone, maskInteger } from './masks';

export interface CandidaturaEmailData {
  nome: string;
  instagram: string;
  whatsapp: string;
  email: string;
  conteudoTipo: string | null;
  igSeguidores?: string;
  igAlcance?: string;
  igImpressoes?: string;
  igInteracoes?: string;
}

function getTransporter() {
  const host = process.env.SMTP_HOST || 'smtp.hostinger.com';
  const port = Number(process.env.SMTP_PORT || 465);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!user || !pass) {
    throw new Error('Configurações de SMTP_USER ou SMTP_PASS não foram definidas no .env.local');
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465, // SSL para 465, STARTTLS para 587
    auth: {
      user,
      pass,
    },
    tls: {
      rejectUnauthorized: false,
    },
  });
}

export async function sendCandidaturaEmail(data: CandidaturaEmailData): Promise<void> {
  const transporter = getTransporter();
  const notifyEmail = process.env.NOTIFY_EMAIL || process.env.SMTP_USER;

  const cleanWhatsapp = data.whatsapp.replace(/\D/g, '');
  const cleanInstagram = data.instagram.replace(/^@/, '').trim();
  const formattedWhatsapp = maskPhone(data.whatsapp);
  const formattedSeguidores = data.igSeguidores ? maskInteger(data.igSeguidores) : '-';
  const formattedAlcance = data.igAlcance ? maskInteger(data.igAlcance) : '-';
  const formattedImpressoes = data.igImpressoes ? maskInteger(data.igImpressoes) : '-';
  const formattedInteracoes = data.igInteracoes ? maskInteger(data.igInteracoes) : '-';
  const whatsappUrl = `https://wa.me/55${cleanWhatsapp}`;
  const instagramUrl = `https://instagram.com/${cleanInstagram}`;
  const dataEnvio = new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone: 'America/Sao_Paulo',
  }).format(new Date());

  const html = `
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
      <meta charset="UTF-8">
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f7f9fa; color: #1e293b; margin: 0; padding: 24px; }
        .card { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 14px rgba(0,0,0,0.05); }
        .header { background: #f7f3f1; padding: 32px 24px; text-align: center; color: #252525; border-bottom: 2px solid #252525; }
        .header h1 { margin: 0; font-size: 24px; font-weight: 800; }
        .header p { margin: 6px 0 0; font-size: 14px; opacity: 0.95; }
        .content { padding: 28px 24px; }
        .section-title { font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #94a3b8; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px; margin-bottom: 16px; margin-top: 24px; }
        .section-title:first-child { margin-top: 0; }
        .data-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px dashed #f1f5f9; font-size: 14px; }
        .data-label { color: #64748b; font-weight: 500; }
        .data-value { font-weight: 600; color: #0f172a; text-align: right; }
        .highlight-box { background: #f7f3f1; border: 1px solid #252525; border-radius: 12px; padding: 16px; margin: 20px 0; display: flex; gap: 12px; justify-content: space-around; text-align: center; }
        .highlight-item { flex: 1; }
        .highlight-num { font-size: 18px; font-weight: 800; color: #252525; font-family: monospace; }
        .highlight-label { font-size: 11px; color: #64748b; font-weight: 600; text-transform: uppercase; margin-top: 4px; }
        .btn-row { display: flex; gap: 12px; margin-top: 28px; }
        .btn { display: inline-block; padding: 12px 20px; border-radius: 8px; font-weight: 700; text-decoration: none; font-size: 13.5px; text-align: center; flex: 1; }
        .btn-whatsapp { background: #22c55e; color: #ffffff; }
        .btn-instagram { background: #e1306c; color: #ffffff; }
        .footer { padding: 16px 24px; background: #f8fafc; text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #e2e8f0; }
      </style>
    </head>
    <body>
      <div class="card">
        <div class="header">
          <h1>Nova candidatura DoxiClub</h1>
          <p>Chegou uma nova candidatura para o programa de afiliados!</p>
        </div>

        <div class="content">
          <div class="section-title">Dados de Contato</div>
          <div class="data-row">
            <span class="data-label">Nome:</span>
            <span class="data-value">${data.nome}</span>
          </div>
          <div class="data-row">
            <span class="data-label">Instagram:</span>
            <span class="data-value"><a href="${instagramUrl}" target="_blank" style="color: #252525;">@${cleanInstagram}</a></span>
          </div>
          <div class="data-row">
            <span class="data-label">WhatsApp:</span>
            <span class="data-value">${formattedWhatsapp}</span>
          </div>
          <div class="data-row">
            <span class="data-label">E-mail:</span>
            <span class="data-value">${data.email}</span>
          </div>
          <div class="data-row">
            <span class="data-label">Tipo de Conteúdo:</span>
            <span class="data-value">${data.conteudoTipo || 'Não informado'}</span>
          </div>

          <div class="section-title">Métricas Informadas (Instagram)</div>
          <div class="highlight-box">
            <div class="highlight-item">
              <div class="highlight-num">${formattedSeguidores}</div>
              <div class="highlight-label">Seguidores</div>
            </div>
            <div class="highlight-item">
              <div class="highlight-num">${formattedAlcance}</div>
              <div class="highlight-label">Alcance</div>
            </div>
            <div class="highlight-item">
              <div class="highlight-num">${formattedImpressoes}</div>
              <div class="highlight-label">Impressões</div>
            </div>
            <div class="highlight-item">
              <div class="highlight-num">${formattedInteracoes}</div>
              <div class="highlight-label">Interações</div>
            </div>
          </div>

          <div class="btn-row">
            <a href="${whatsappUrl}" target="_blank" class="btn btn-whatsapp">Conversar no WhatsApp</a>
            <a href="${instagramUrl}" target="_blank" class="btn btn-instagram">Ver Perfil no Instagram</a>
          </div>
        </div>

        <div class="footer">
          Enviado automaticamente pelo portal DoxiClub em ${dataEnvio}.
        </div>
      </div>
    </body>
    </html>
  `;

  await transporter.sendMail({
    from: `"DoxiClub Portal" <${process.env.SMTP_USER}>`,
    to: notifyEmail,
    replyTo: data.email,
    subject: `Nova candidatura DoxiClub: ${data.nome} (@${cleanInstagram})`,
    html,
  });
}

// ─────────────────────────────────────────────────────────────
// Saques (withdrawals)
// ─────────────────────────────────────────────────────────────

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);

const brl = (value: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
const dateBR = (yyyyMmDd: string) => yyyyMmDd.split('-').reverse().join('/');

function withdrawalLayout(title: string, rows: [string, string][], body: string, ctaUrl: string, ctaLabel: string) {
  const rowsHtml = rows
    .map(([label, value]) => `<tr><td style="padding:8px 0;color:#64748b;font-size:14px">${label}</td><td style="padding:8px 0;text-align:right;font-weight:600;color:#0f172a;font-size:14px">${value}</td></tr>`)
    .join('');
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"></head>
  <body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;background:#f7f9fa;color:#1e293b;margin:0;padding:24px">
    <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:16px;border:1px solid #e2e8f0;overflow:hidden">
      <div style="background:#f7f3f1;padding:28px 24px;text-align:center;color:#252525;border-bottom:2px solid #252525">
        <h1 style="margin:0;font-size:22px;font-weight:800">${title}</h1>
      </div>
      <div style="padding:24px">
        ${body}
        <table style="width:100%;border-collapse:collapse;margin:16px 0">${rowsHtml}</table>
        <a href="${ctaUrl}" style="display:block;text-align:center;background:#F1A4AC;color:#252525;padding:12px 20px;border:2px solid #252525;border-radius:999px;font-weight:700;text-decoration:none">${ctaLabel}</a>
      </div>
      <div style="padding:14px 24px;background:#f8fafc;text-align:center;font-size:12px;color:#94a3b8;border-top:1px solid #e2e8f0">DoxiClub · Programa de afiliados da Doxi</div>
    </div>
  </body></html>`;
}

export interface WithdrawalEmailData {
  affiliateName: string;
  affiliateEmail: string | null;
  method: 'pix' | 'cupom';
  amount: number;
  payoutAmount: number;
  dueDate: string;
  pixKey: string | null;
  couponCode?: string | null;
  rejectionReason?: string | null;
  appUrl: string;
}

export type WithdrawalEmailEvent = 'requested' | 'paid' | 'rejected';

/** Envia os e-mails de um evento de saque. Afiliada sem contact_email não recebe (admin sempre recebe o "requested"). */
export async function sendWithdrawalEmails(event: WithdrawalEmailEvent, data: WithdrawalEmailData): Promise<void> {
  const transporter = getTransporter();
  const from = `"DoxiClub Portal" <${process.env.SMTP_USER}>`;
  const name = escapeHtml(data.affiliateName);
  const methodLabel = data.method === 'cupom' ? 'Cupom na loja' : 'PIX';
  const valueRow: [string, string] = [data.method === 'cupom' ? 'Valor do cupom' : 'Valor', brl(data.payoutAmount)];
  const affiliateUrl = `${data.appUrl}/pagamentos`;
  const mails: { to: string; subject: string; html: string }[] = [];

  if (event === 'requested') {
    const adminTo = process.env.NOTIFY_EMAIL || process.env.SMTP_USER;
    if (adminTo) {
      mails.push({
        to: adminTo,
        subject: `Novo saque: ${data.affiliateName} · ${brl(data.payoutAmount)} (${methodLabel})`,
        html: withdrawalLayout(
          'Novo pedido de saque',
          [['Afiliado', name], ['Forma', methodLabel], valueRow, ...(data.pixKey ? [['Chave PIX', escapeHtml(data.pixKey)] as [string, string]] : []), ['Prazo', dateBR(data.dueDate)]],
          `<p style="margin:0;font-size:14px">${name} solicitou um saque. Resolva até <strong>${dateBR(data.dueDate)}</strong>.</p>`,
          `${data.appUrl}/gestao-pagamentos`,
          'Abrir fila de saques',
        ),
      });
    }
    if (data.affiliateEmail) {
      mails.push({
        to: data.affiliateEmail,
        subject: 'Recebemos seu pedido de saque',
        html: withdrawalLayout(
          'Pedido de saque recebido',
          [['Forma', methodLabel], valueRow, ['Prazo', `até ${dateBR(data.dueDate)}`]],
          `<p style="margin:0;font-size:14px">Oi, ${name}! Recebemos seu pedido e ele será ${data.method === 'cupom' ? 'entregue' : 'pago'} em até <strong>2 dias úteis</strong>.</p>`,
          affiliateUrl,
          'Acompanhar meus saques',
        ),
      });
    }
  }

  if (event === 'paid' && data.affiliateEmail) {
    const isCoupon = data.method === 'cupom';
    mails.push({
      to: data.affiliateEmail,
      subject: isCoupon ? 'Seu cupom chegou!' : 'Seu PIX foi enviado!',
      html: withdrawalLayout(
        isCoupon ? 'Cupom entregue' : 'Saque pago',
        isCoupon ? [valueRow, ['Código', `<span style="font-family:monospace;font-size:16px;color:#252525">${escapeHtml(data.couponCode ?? '')}</span>`]] : [valueRow, ['Chave PIX', escapeHtml(data.pixKey ?? '')]],
        isCoupon
          ? `<p style="margin:0;font-size:14px">Oi, ${name}! Seu cupom está pronto para usar na loja. Ele é de uso único.</p>`
          : `<p style="margin:0;font-size:14px">Oi, ${name}! Seu PIX foi enviado. O comprovante está disponível no portal.</p>`,
        affiliateUrl,
        isCoupon ? 'Ver meus saques' : 'Ver comprovante',
      ),
    });
  }

  if (event === 'rejected' && data.affiliateEmail) {
    mails.push({
      to: data.affiliateEmail,
      subject: 'Seu pedido de saque precisa de atenção',
      html: withdrawalLayout(
        'Saque não aprovado',
        [['Forma', methodLabel], valueRow],
        `<p style="margin:0 0 8px;font-size:14px">Oi, ${name}. Não conseguimos concluir seu saque. O valor voltou para o seu saldo.</p>
         <p style="margin:0;font-size:14px;background:#f7f3f1;border:1px solid #252525;border-radius:8px;padding:12px"><strong>Motivo:</strong> ${escapeHtml(data.rejectionReason ?? '')}</p>`,
        affiliateUrl,
        'Abrir portal',
      ),
    });
  }

  await Promise.all(mails.map((mail) => transporter.sendMail({ from, ...mail })));
}

/** Alerta de segurança: chave PIX alterada (saques via PIX ficam bloqueados por 24h). */
export async function sendPixKeyChangedEmail(to: string, affiliateName: string, appUrl: string): Promise<void> {
  const transporter = getTransporter();
  await transporter.sendMail({
    from: `"DoxiClub Portal" <${process.env.SMTP_USER}>`,
    to,
    subject: 'Sua chave PIX foi alterada',
    html: withdrawalLayout(
      'Chave PIX alterada',
      [],
      `<p style="margin:0 0 8px;font-size:14px">Oi, ${escapeHtml(affiliateName)}. A chave PIX da sua conta foi alterada agora.</p>
       <p style="margin:0;font-size:14px">Por segurança, saques via PIX ficam bloqueados por <strong>24 horas</strong>. Se não foi você, fale com a gente imediatamente.</p>`,
      appUrl,
      'Abrir portal',
    ),
  });
}

export interface RewardCouponEmailData {
  affiliateId: string;
  affiliateName: string;
  contact: string;
  achievement: string;
  amount: number;
  appUrl: string;
}

/** Avisa a equipe que um afiliado resgatou um cupom de conquista (o cupom é criado à mão na loja). */
export async function sendRewardCouponEmail(data: RewardCouponEmailData): Promise<void> {
  const transporter = getTransporter();
  await transporter.sendMail({
    from: `"DoxiClub Portal" <${process.env.SMTP_USER}>`,
    to: process.env.NOTIFY_EMAIL || process.env.SMTP_USER,
    subject: `Enviar cupom de R$ ${data.amount} para ${data.affiliateName}`,
    html: withdrawalLayout(
      'Conquista resgatada',
      [
        ['Afiliado', escapeHtml(data.affiliateName)],
        ['Contato', escapeHtml(data.contact)],
        ['Conquista', escapeHtml(data.achievement)],
        ['Cupom', `R$ ${data.amount}`],
      ],
      '<p style="margin:0;font-size:14px">Crie o cupom na loja e envie para o afiliado.</p>',
      `${data.appUrl}/afiliados/${data.affiliateId}`,
      'Abrir afiliado',
    ),
  });
}

// ─────────────────────────────────────────────────────────────
// Suporte
// ─────────────────────────────────────────────────────────────

export interface SupportEmailData {
  name: string;
  role: 'admin' | 'affiliate';
  replyTo: string;
  topic: string;
  message: string;
}

/** Mensagem do formulário de suporte para a equipe; responder o e-mail cai direto no remetente. */
export async function sendSupportEmail(data: SupportEmailData): Promise<void> {
  const transporter = getTransporter();
  const to = process.env.NOTIFY_EMAIL || process.env.SMTP_USER;
  await transporter.sendMail({
    from: `"DoxiClub Portal" <${process.env.SMTP_USER}>`,
    to,
    replyTo: data.replyTo,
    subject: `Suporte: ${data.topic} (${data.name})`,
    html: withdrawalLayout(
      'Nova mensagem de suporte',
      [
        ['Nome', escapeHtml(data.name)],
        ['Perfil', data.role === 'admin' ? 'Admin' : 'Afiliado'],
        ['E-mail', escapeHtml(data.replyTo)],
        ['Assunto', escapeHtml(data.topic)],
      ],
      `<p style="margin:0;font-size:14px;white-space:pre-wrap;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px">${escapeHtml(data.message)}</p>`,
      `mailto:${encodeURIComponent(data.replyTo)}`,
      'Responder',
    ),
  });
}
