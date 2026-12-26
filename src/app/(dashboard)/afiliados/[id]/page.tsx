'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useNavigation } from '@/src/contexts/NavigationContext';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { Button } from '@/src/components/ui/Button';
import { ActionButton, RowActions } from '@/src/components/ui/ActionButton';
import { Table, Column } from '@/src/components/ui/Table';
import { CouponLinkModal } from '@/src/components/ui/CouponLinkModal';
import { CouponCreateModal } from '@/src/components/ui/CouponCreateModal';
import { ProfileLinkModal } from '@/src/components/ui/ProfileLinkModal';
import { AffiliateOrdersModal } from '@/src/components/ui/AffiliateOrdersModal';
import { CommissionChangeModal, postCommissionRate } from '@/src/components/ui/CommissionChangeModal';
import { AffiliateInviteModal, type AffiliateAccess } from '@/src/components/ui/AffiliateInviteModal';
import { useToast } from '@/src/contexts/ToastContext';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faCheck,
  faXmark,
  faUser,
  faShieldHalved,
  faPen,
  faUnlink,
  faSave,
  faArrowLeft,
  faCalendarDay,
  faCopy,
  faTag,
  faReceipt,
  faMoneyBillTransfer,
  faPaperPlane,
} from '@fortawesome/free-solid-svg-icons';
import type { Affiliate, AffiliateCommissionRate, Coupon, ProfileWithEmail, PayoutMethod } from '@/src/types';
import { formatDate, formatNumber, getAffiliateDataStartDate, getErrorMessage, returnRole, todayLocal } from '@/src/lib/utils';
import { useConfirmDialog } from '@/src/contexts/ConfirmDialogContext';
import { maskPhone } from "@/src/lib/masks";
import { Badge } from "@/src/components/ui/Badge";
import { PixKeyInput } from "@/src/components/ui/PixKeyInput";
import { SegmentedControl, SegmentedOption } from "@/src/components/ui/SegmentedControl";

const PAYOUT_OPTIONS: SegmentedOption<PayoutMethod>[] = [
  { value: "pix", label: "PIX", icon: faMoneyBillTransfer },
  { value: "cupom", label: "CUPOM", icon: faTag },
];

export default function AfiliadoEditPage() {
  const { id } = useParams() as { id: string };
  const router = useRouter();
  const { navigate } = useNavigation();
  const isNew = id === 'novo';
  const { addToast } = useToast();

  const [loadingAffiliate, setLoadingAffiliate] = useState(false);
  const [loadingProfiles, setLoadingProfiles] = useState(false);
  const [loadingCoupons, setLoadingCoupons] = useState(false);
  const [loadingUnlink, setLoadingUnlink] = useState(false);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [commissionRate, setCommissionRate] = useState<string>('');
  const [savedAffiliate, setSavedAffiliate] = useState<Affiliate | null>(null);
  const [nextRate, setNextRate] = useState<Pick<AffiliateCommissionRate, 'starts_on' | 'rate'> | null>(null);
  const [showCommissionModal, setShowCommissionModal] = useState(false);
  const [saveAfterCommission, setSaveAfterCommission] = useState(false);
  const [profileId, setProfileId] = useState<string | null>(null);
  const [linkedProfile, setLinkedProfile] = useState<ProfileWithEmail | null>(null);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [createdAffiliateId, setCreatedAffiliateId] = useState<string | null>(null);
  const confirm = useConfirmDialog();
  const currentAffiliateId = isNew ? createdAffiliateId : id;
  const canManageAffiliateLinks = !!currentAffiliateId;

  // New fields on Affiliate
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [payoutMethod, setPayoutMethod] = useState<PayoutMethod>('pix');
  const [pixKey, setPixKey] = useState('');

  // Modal states
  const [showLinkCouponModal, setShowLinkCouponModal] = useState(false);
  const [showEditCouponModal, setShowEditCouponModal] = useState(false);
  const [couponToEdit, setCouponToEdit] = useState<Coupon | null>(null);
  const [showLinkProfileModal, setShowLinkProfileModal] = useState(false);
  const [showOrdersModal, setShowOrdersModal] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [access, setAccess] = useState<AffiliateAccess | null>(null);

  const fetchAffiliate = useCallback(async () => {
    if (!currentAffiliateId) return;
    setLoadingAffiliate(true);
    setLoadingProfiles(true);
    setLoadingCoupons(true);
    try {
      const res = await fetch(`/api/affiliates/${currentAffiliateId}`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });
      if (!res.ok) throw new Error('Erro ao buscar afiliado');
      const result = await res.json();

      const { affiliate, coupons, profile, nextRate } = result.data;
      setNextRate(nextRate ?? null);
      if (affiliate) {
        setSavedAffiliate(affiliate);
        setName(affiliate.name || '');
        setCommissionRate(affiliate.commission_rate?.toString() || '');
        setProfileId(affiliate.profile_id || null);
        setContactEmail(affiliate.contact_email || '');
        setContactPhone(affiliate.contact_phone || '');
        setPayoutMethod(affiliate.payout_method || 'pix');
        setPixKey(affiliate.pix_key || '');
      }
      if (coupons) {
        setCoupons(coupons);
      }
      if (profile) {
        setLinkedProfile(profile);
      }
    } catch (error) {
      console.error(error);
      addToast({ message: 'Erro ao carregar os dados do afiliado.', type: 'error' });
    } finally {
      setLoadingAffiliate(false);
      setLoadingProfiles(false);
      setLoadingCoupons(false);
    }
  }, [currentAffiliateId, addToast]);

  useEffect(() => {
    fetchAffiliate();
  }, [fetchAffiliate]);

  const getValidatedPayload = () => {
    if (!name.trim()) {
      addToast({ message: 'O nome é obrigatório.', type: 'error' });
      return null;
    }

    const commissionValue = commissionRate ? parseFloat(commissionRate) : null;
    if (
      commissionValue !== null &&
      (isNaN(commissionValue) || commissionValue < 0 || commissionValue > 100)
    ) {
      addToast({ message: 'Comissão deve ser entre 0 e 100.', type: 'error' });
      return null;
    }

    return {
      name: name.trim(),
      commission_rate: commissionValue,
      profile_id: profileId,
      contact_email: contactEmail.trim() || null,
      contact_phone: contactPhone.trim() || null,
      payout_method: payoutMethod,
      pix_key: pixKey.trim() || null, // mantida mesmo preferindo cupom: a forma é escolhida a cada saque
    };
  };

  const ensureAffiliateCreated = async (redirectAfterCreate: boolean = false) => {
    if (currentAffiliateId) return currentAffiliateId;

    const payload = getValidatedPayload();
    if (!payload) return null;

    setSaving(true);
    try {
      const res = await fetch('/api/affiliates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => null);
        throw new Error(errorData?.error || 'Erro ao cadastrar afiliado');
      }

      const result = await res.json();
      const createdAffiliate = result.data as Affiliate;

      if (!createdAffiliate?.id) {
        throw new Error('Afiliado criado, mas sem ID retornado.');
      }

      setCreatedAffiliateId(createdAffiliate.id);
      addToast({
        message: 'Afiliado cadastrado com sucesso! Agora você pode vincular cupons.',
        type: 'success',
      });

      if (redirectAfterCreate) {
        router.replace(`/afiliados/${createdAffiliate.id}`);
      }
      return createdAffiliate.id;
    } catch (error) {
      console.error(error);
      addToast({
        message: error instanceof Error ? error.message : 'Erro ao cadastrar afiliado.',
        type: 'error',
      });
      return null;
    } finally {
      setSaving(false);
    }
  };

  const savedRate = savedAffiliate?.commission_rate ?? 0;

  // Campo vazio não é 0%: para zerar, é preciso digitar 0
  const rateChanged = !!savedAffiliate && commissionRate !== '' && Number(commissionRate) !== savedRate;

  const handleSave = () => {
    if (!getValidatedPayload()) return;
    if (rateChanged) {
      setSaveAfterCommission(true);
      setShowCommissionModal(true);
      return;
    }
    saveAffiliate(true);
  };

  /** Saiu do campo com outra %: pergunta na hora a partir de quando ela vale. */
  const handleCommissionBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    // Indo para Salvar ou Voltar, quem decide é o botão; indo para a janela, ela já está aberta
    if (e.relatedTarget?.closest('[data-form-actions], [role="dialog"]')) return;
    if (savedAffiliate && commissionRate === '') setCommissionRate(savedAffiliate.commission_rate?.toString() ?? '');
    if (!rateChanged) return;
    if (!getValidatedPayload()) return;
    setSaveAfterCommission(false);
    setShowCommissionModal(true);
  };

  const handleCommissionCancel = () => {
    setShowCommissionModal(false);
    setCommissionRate(savedAffiliate?.commission_rate?.toString() ?? '');
  };

  /** Atualiza só a comissão na tela, sem mexer no que está sendo digitado nos outros campos. */
  const handleCommissionSaved = async (startsOn: string) => {
    setShowCommissionModal(false);
    try {
      const res = await fetch(`/api/affiliates/${currentAffiliateId}`);
      if (!res.ok) throw new Error('Erro ao buscar afiliado');
      const { data } = await res.json();
      setSavedAffiliate(data.affiliate);
      setCommissionRate(data.affiliate.commission_rate?.toString() ?? '');
      setNextRate(data.nextRate ?? null);
    } catch (error) {
      console.error(error);
      addToast({ message: 'A comissão foi salva, mas a tela não atualizou. Recarregue a página.', type: 'error' });
      return;
    }
    if (saveAfterCommission) {
      await saveAffiliate(true);
      return;
    }
    addToast({
      message: startsOn > todayLocal()
        ? `Marcado: muda para ${formatNumber(Number(commissionRate))}% em ${formatDate(startsOn)}.`
        : 'Comissão atualizada!',
      type: 'success',
    });
  };

  const handleCancelNextRate = async () => {
    if (!currentAffiliateId || !nextRate) return;
    const confirmed = await confirm({
      title: 'Cancelar mudança marcada',
      message: `A comissão continua em ${formatNumber(savedRate)}% e não muda mais para ${formatNumber(nextRate.rate)}% em ${formatDate(nextRate.starts_on)}.`,
      confirmText: 'Cancelar mudança',
      cancelText: 'Voltar',
      type: 'warning',
    });
    if (!confirmed) return;
    try {
      await postCommissionRate(currentAffiliateId, { rate: savedRate, starts_on: nextRate.starts_on, preview: false });
      setNextRate(null);
      addToast({ message: 'Mudança cancelada.', type: 'success' });
    } catch (error) {
      addToast({ message: getErrorMessage(error, 'Erro ao cancelar a mudança.'), type: 'error' });
    }
  };

  const saveAffiliate = async (redirectAfterCreate: boolean) => {
    const payload = getValidatedPayload();
    if (!payload) return;

    setSaving(true);
    try {
      let res;
      if (!currentAffiliateId) {
        res = await fetch('/api/affiliates', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      } else {
        res = await fetch(`/api/affiliates/${currentAffiliateId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          // A % só muda pela CommissionChangeModal, com data
          body: JSON.stringify({ ...payload, commission_rate: undefined }),
        });
      }
      if (!res.ok) {
        const errorData = await res.json().catch(() => null);
        throw new Error(errorData?.error || 'Erro ao salvar afiliado');
      }

      const result = await res.json();
      if (!currentAffiliateId) {
        const createdAffiliate = result.data as Affiliate;
        setCreatedAffiliateId(createdAffiliate.id);
        addToast({ message: 'Afiliado cadastrado com sucesso!', type: 'success' });
        router.replace(`/afiliados/${createdAffiliate.id}`);
      } else {
        addToast({ message: 'Afiliado atualizado com sucesso!', type: 'success' });
      }

      if (redirectAfterCreate) {
        navigate('/afiliados');
      }
    } catch (error) {
      console.error(error);
      addToast({
        message: error instanceof Error ? error.message : 'Erro ao salvar os dados.',
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async () => {
    const confirmed = await confirm({
      title: 'Cancelar Alterações',
      message: 'Tem certeza que deseja sair? Todas as alterações não salvas serão perdidas.',
      confirmText: 'Sim, sair',
      cancelText: 'Não, continuar',
      type: 'warning',
    });

    if (confirmed) {
      navigate('/afiliados');
    }
  };

  const handleInviteAgain = async (item: ProfileWithEmail) => {
    if (!item.temp_password) {
      addToast({ message: 'Este perfil não tem senha temporária guardada.', type: 'error' });
      return;
    }
    try {
      let email = item.email;

      if (!email && item.id) {
        const res = await fetch(`/api/profiles/${item.id}`);
        if (res.ok) {
          const resData = await res.json();
          email = resData.data?.email;
          if (email) {
            setLinkedProfile((prev) => (prev ? { ...prev, email } : prev));
          }
        }
      }

      const username = email ? email.split('@')[0] : (item.name || '');
      setAccess({ username, password: item.temp_password });
      setShowInviteModal(true);
    } catch {
      addToast({ message: "Erro ao buscar o usuário do afiliado.", type: "error" });
    }
  };

  const handleOpenCouponModal = async () => {
    const affiliateIdForCoupon = await ensureAffiliateCreated(false);
    if (!affiliateIdForCoupon) return;
    setShowLinkCouponModal(true);
  };

  const handleOpenProfileModal = async () => {
    const affiliateIdForProfile = await ensureAffiliateCreated(false);
    if (!affiliateIdForProfile) return;
    setShowLinkProfileModal(true);
  };

  // ─── Coupon handlers ─────────────────────────────────────
  const couponColumns: Column<Coupon>[] = [
    { key: 'code', header: 'Cupom', sortable: false },
    {
      key: 'discount_percentage',
      header: 'Percentual',
      sortable: false,
      render: (item) => (item.discount_percentage ? `${item.discount_percentage}%` : '—'),
    },
    {
      key: 'active',
      header: 'Status',
      sortable: false,
      render: (item) =>
        item.active ? (
          <Badge tone="success"><FontAwesomeIcon icon={faCheck} /> Ativo</Badge>
        ) : (
          <Badge tone="danger"><FontAwesomeIcon icon={faXmark} /> Inativo</Badge>
        ),
    },
    {
      key: 'actions',
      header: 'Ações',
      sortable: false,
      style: { width: '1%' },
      render: (item) => (
        <RowActions>
          <ActionButton icon={faPen} tone="info" label="Editar cupom" onClick={() => handleEditCoupon(item)} />
          <ActionButton icon={faUnlink} tone="danger" label="Desvincular cupom" onClick={() => handleUnlinkCoupon(item)} />
        </RowActions>
      ),
    },
  ];

  const handleEditCoupon = (coupon: Coupon) => {
    setCouponToEdit(coupon);
    setShowEditCouponModal(true);
  };

  const handleCouponCreated = (coupon: Coupon) => {
    if (couponToEdit) {
      setCoupons((prev) => prev.map((c) => (c.id === coupon.id ? coupon : c)));
      setCouponToEdit(null);
    } else {
      setCoupons((prev) => [...prev, coupon]);
    }
  };

  const handleCouponUnlinked = (coupon: Coupon) => {
    setCoupons((prev) => prev.filter((c) => c.id !== coupon.id));
  };

  const handleUnlinkCoupon = async (coupon: Coupon) => {
    const confirmed = await confirm({
      title: 'Desvincular cupom',
      message: `Tem certeza que deseja desvincular o cupom "${coupon.code}"?`,
      confirmText: 'Desvincular',
      cancelText: 'Cancelar',
      type: 'warning',
    });

    if (!confirmed) return;

    setLoadingUnlink(true);
    try {
      const res = await fetch(`/api/coupons/unlink`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ coupon_id: coupon.id }),
      });

      if (!res.ok) {
        const result = await res.json();
        throw new Error(result.error || 'Erro ao desvincular cupom');
      }

      addToast({ message: 'Cupom desvinculado com sucesso!', type: 'success' });
      handleCouponUnlinked(coupon);
    } catch (err) {
      console.error(err);
      addToast({
        message: err instanceof Error ? err.message : 'Erro ao desvincular cupom',
        type: 'error',
      });
    } finally {
      setLoadingUnlink(false);
    }
  };

  // ─── Profile handlers ────────────────────────────────────
  const profileColumns: Column<ProfileWithEmail>[] = [
    {
      key: 'name',
      header: 'Nome',
      sortable: false,
      render: (item) => (
        <div className="flex items-center gap-2">
          <FontAwesomeIcon icon={faUser} className="text-[13px] text-brand" />
          <span className="font-semibold">{item.name}</span>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      sortable: false,
      render: (item) => (
        <Badge tone={item.role === "admin" ? "info" : "brand"}>
          <FontAwesomeIcon icon={faShieldHalved} className="text-[10px]" />
          {returnRole(item.role)}
        </Badge>
      ),
    },
    {
      key: 'temp_password',
      header: 'Senha Temporária',
      sortable: false,
      render: (item) =>
        item.temp_password ? (
          <span
            className="copy-chip"
            title='Clique para copiar a senha temporária'
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(item.temp_password!);
                addToast({ message: 'Senha temporária copiada!', type: 'success' });
              } catch {
                addToast({ message: 'Erro ao copiar a senha.', type: 'error' });
              }
            }}
          >
            <FontAwesomeIcon icon={faCopy} />
            {item.temp_password}
          </span>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    {
      key: 'actions',
      header: 'Ação',
      sortable: false,
      style: { width: '1%' },
      render: (item) => (
        <RowActions>
          <ActionButton icon={faPaperPlane} tone="info" label="Enviar convite de novo" onClick={() => handleInviteAgain(item)} />
        </RowActions>
      ),
    }
  ];

  const handleOpenInvite = async () => {
    const affiliateIdForInvite = await ensureAffiliateCreated(false);
    if (!affiliateIdForInvite) return;
    setAccess(null);
    setShowInviteModal(true);
  };

  const handleProfileLinked = (profile: ProfileWithEmail) => {
    setProfileId(profile.id);
    setLinkedProfile(profile);
  };

  const handleUnlinkProfile = async () => {
    const confirmed = await confirm({
      title: 'Desvincular perfil',
      message: `Tem certeza que deseja desvincular o perfil "${linkedProfile?.name}"?`,
      confirmText: 'Desvincular',
      cancelText: 'Cancelar',
      type: 'warning',
    });

    if (!confirmed) return;

    setLoadingProfiles(true);
    try {
      const res = await fetch('/api/profiles/link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ affiliate_id: currentAffiliateId, profile_id: null }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => null);
        throw new Error(errorData?.error || 'Erro ao desvincular perfil');
      }

      setProfileId(null);
      setLinkedProfile(null);
      addToast({ message: 'Perfil desvinculado com sucesso!', type: 'success' });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Erro ao desvincular perfil.';
      addToast({ message, type: 'error' });
    } finally {
      setLoadingProfiles(false);
    }
  };

  return (
    <div className='flex flex-col gap-8'>
      <div className='mb-2'>
        <div>
          <h1 className="page-title">
            {isNew ? 'Cadastrar Novo Afiliado' : 'Editar Afiliado'}
          </h1>
          <p className="page-subtitle">
            {isNew ? 'Crie um afiliado na plataforma para vincular cupons e usuários.' : `Gerencie os dados e configurações do afiliado ${name}.`}
          </p>
        </div>
      </div>

      <Card>
        {/* SESSÃO 1: DADOS GERAIS */}
        <section className="mb-8">
          <h3 className="section-title mb-4">Dados Gerais</h3>
          <div className='form-grid'>
            <div className='form-col-4'>
              <Input
                label='Nome do Afiliado'
                placeholder='Ex: João Silva'
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={loadingAffiliate}
              />
              {loadingAffiliate && <span className="text-xs text-muted">Carregando dados...</span>}
            </div>
            <div className='form-col-4'>
              <Input
                label='Comissão do Afiliado (%)'
                placeholder='Ex: 10'
                type='number'
                value={commissionRate}
                onChange={(e) => setCommissionRate(e.target.value)}
                onBlur={handleCommissionBlur}
                disabled={loadingAffiliate}
                suffix={<span className="text-sm text-muted">%</span>}
              />
              {nextRate && (
                <p className="field-note">
                  <FontAwesomeIcon icon={faCalendarDay} />
                  <span>
                    Muda para {formatNumber(nextRate.rate)}% em {formatDate(nextRate.starts_on)}.{' '}
                    <button type="button" className="font-semibold text-brand underline" onClick={handleCancelNextRate}>
                      Cancelar mudança
                    </button>
                  </span>
                </p>
              )}
            </div>
            <div className='form-col-4'>
              <Input
                label='Email de Contato'
                placeholder='Ex: contato@email.com'
                type='email'
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                disabled={loadingAffiliate}
              />
            </div>
            <div className='form-col-4'>
              <Input
                label='Telefone de Contato'
                placeholder='Ex: (11) 99999-9999'
                type='tel'
                value={contactPhone}
                onChange={(e) => setContactPhone(maskPhone(e.target.value))}
                disabled={loadingAffiliate}
              />
            </div>
            <div className='form-col-4'>
              <SegmentedControl<PayoutMethod>
                label="Forma de saque preferida"
                options={PAYOUT_OPTIONS}
                value={payoutMethod}
                onChange={setPayoutMethod}
                disabled={loadingAffiliate}
              />
            </div>
            <div className='form-col-4'>
              <PixKeyInput
                label="Chave Pix"
                value={pixKey}
                onChange={setPixKey}
                placeholder="CPF, e-mail, telefone..."
                disabled={loadingAffiliate}
              />
              {payoutMethod === 'cupom' && (
                <p className="field-note">
                  <FontAwesomeIcon icon={faTag} />
                  <span>Prefere cupom (+5% de bônus). A forma é escolhida a cada saque.</span>
                </p>
              )}
            </div>
          </div>
        </section>

        <hr className="ui-divider my-8" />

        <div className='flex flex-col items-start gap-8 lg:flex-row'>
          <section className="w-full flex-1">
            <div className='mb-4 flex flex-wrap items-center justify-between gap-3'>
              <h3 className="section-title">Vínculo de Perfil/Usuário</h3>
              {linkedProfile ? (
                <Button variant='danger' outline size="sm" className="w-auto" onClick={handleUnlinkProfile}>
                  Desvincular
                </Button>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <Button
                    outline
                    size="sm"
                    className="w-auto"
                    onClick={handleOpenProfileModal}
                    disabled={loadingAffiliate || saving}
                  >
                    Vincular Perfil
                  </Button>
                  <Button size="sm" className="w-auto" onClick={handleOpenInvite} disabled={loadingAffiliate || saving}>
                    <FontAwesomeIcon icon={faPaperPlane} />
                    Convidar
                  </Button>
                </div>
              )}
            </div>

            {linkedProfile ? (
              <Table data={[linkedProfile]} columns={profileColumns} loading={loadingProfiles} compact hidePagination />
            ) : (
              <div className="empty-dashed">
                {canManageAffiliateLinks
                  ? 'Sem acesso ao portal: este afiliado ainda não vê as próprias vendas.'
                  : 'Salve o afiliado para habilitar vínculo de perfil.'}
              </div>
            )}
          </section>

          {/* SESSÃO 3: CUPONS */}
          <div className="w-full flex-1">
            <hr className="ui-divider my-8 lg:hidden" />
            <section>
              <div className='mb-4 flex flex-wrap items-center justify-between gap-3'>
                <h3 className="section-title">Cupons de Desconto</h3>
                <Button outline size="sm" className="w-auto" onClick={handleOpenCouponModal} disabled={saving}>
                  Vincular Cupom
                </Button>
              </div>

              {canManageAffiliateLinks && coupons.length > 0 ? (
                <Table data={coupons} columns={couponColumns} loading={loadingCoupons || loadingUnlink} compact hidePagination={coupons.length <= 10} />
              ) : (
                <div className="empty-dashed">
                  {canManageAffiliateLinks
                    ? 'Nenhum cupom vinculado a este afiliado.'
                    : 'Cadastre o afiliado para habilitar o vínculo de cupons.'}
                </div>
              )}
            </section>
          </div>
        </div>

        <hr className="ui-divider my-8" />

        {/* preventDefault: no Safari, clicar num botão tira o foco do campo sem dizer para onde ele foi */}
        <div className="mt-3 flex flex-wrap gap-3" data-form-actions onMouseDown={(e) => e.preventDefault()}>
          <Button onClick={handleSave} disabled={saving} className="w-auto gap-2 px-6">
            <FontAwesomeIcon icon={faSave} />
            {saving
              ? 'Salvando...'
              : currentAffiliateId
                ? 'Salvar Alterações'
                : 'Cadastrar Afiliado'}
          </Button>
          {currentAffiliateId && (
            <Button variant='info' outline className="w-auto px-6" onClick={() => setShowOrdersModal(true)}>
              <FontAwesomeIcon icon={faReceipt} />
              Ver vendas
            </Button>
          )}
          <Button variant='info' outline className="w-auto px-6" onClick={handleCancel}>
            <FontAwesomeIcon icon={faArrowLeft} />
            Voltar
          </Button>
        </div>
      </Card>

      {/* Modals */}
      {savedAffiliate && (
        <CommissionChangeModal
          isOpen={showCommissionModal}
          onClose={handleCommissionCancel}
          affiliateId={savedAffiliate.id}
          affiliateName={name}
          currentRate={savedRate}
          newRate={Number(commissionRate) || 0}
          minDate={(getAffiliateDataStartDate(savedAffiliate.created_at) ?? savedAffiliate.created_at).slice(0, 10)}
          onSaved={handleCommissionSaved}
        />
      )}

      {currentAffiliateId && (
        <CouponLinkModal
          isOpen={showLinkCouponModal}
          onClose={() => setShowLinkCouponModal(false)}
          affiliateId={currentAffiliateId}
          onCouponLinked={handleCouponCreated}
        />
      )}

      {currentAffiliateId && (
        <CouponCreateModal
          isOpen={showEditCouponModal}
          onClose={() => {
            setShowEditCouponModal(false);
            setCouponToEdit(null);
          }}
          affiliateId={currentAffiliateId}
          onCouponCreated={handleCouponCreated}
          couponToEdit={couponToEdit}
        />
      )}

      {currentAffiliateId && (
        <AffiliateOrdersModal
          isOpen={showOrdersModal}
          onClose={() => setShowOrdersModal(false)}
          affiliateId={currentAffiliateId}
          affiliateName={name}
        />
      )}

      {currentAffiliateId && name && (
        <AffiliateInviteModal
          key={loadingAffiliate ? 'loading' : currentAffiliateId}
          isOpen={showInviteModal}
          onClose={() => setShowInviteModal(false)}
          affiliateId={currentAffiliateId}
          affiliateName={name}
          phone={contactPhone}
          access={access}
          onAccessCreated={(profile, createdAccess) => {
            handleProfileLinked(profile);
            setAccess(createdAccess);
          }}
        />
      )}

      <ProfileLinkModal
        isOpen={showLinkProfileModal}
        onClose={() => setShowLinkProfileModal(false)}
        affiliateId={currentAffiliateId || ''}
        onProfileLinked={handleProfileLinked}
      />
    </div>
  );
}
