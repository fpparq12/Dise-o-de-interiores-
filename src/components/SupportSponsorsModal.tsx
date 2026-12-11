import React, { useState } from 'react';
import {
  Award,
  Building2,
  Check,
  Copy,
  Heart,
  Mail,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';

interface SupportSponsorsModalProps {
  isOpen: boolean;
  initialTab?: 'donate' | 'sponsors';
  onClose: () => void;
}

const CREATOR_NAME = 'Arq. Franklin R. Peña';
const CONTACT_EMAIL = 'fpparq12@gmail.com';

const DONATION_AMOUNTS = [5, 10, 25, 50] as const;

const SPONSOR_TIERS = [
  {
    id: 'aliado',
    name: 'Aliado del Proyecto',
    price: '$25 USD / mes',
    summary: 'Reconocimiento en el directorio de patrocinadores dentro de la aplicación.',
  },
  {
    id: 'destacado',
    name: 'Patrocinador Destacado',
    price: '$75 USD / mes',
    summary: 'Presencia de marca, enlace a su estudio o catálogo y mención en actualizaciones.',
  },
  {
    id: 'principal',
    name: 'Patrocinador Principal',
    price: '$150 USD / mes',
    summary: 'Inclusión prioritaria de materiales o mobiliario 3D de su marca en el catálogo.',
  },
] as const;

export const SupportSponsorsModal: React.FC<SupportSponsorsModalProps> = ({
  isOpen,
  initialTab = 'donate',
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'donate' | 'sponsors'>(initialTab);
  const [selectedAmount, setSelectedAmount] = useState<number>(10);
  const [customAmount, setCustomAmount] = useState<string>('');
  const [supporterName, setSupporterName] = useState<string>('');
  const [supporterNote, setSupporterNote] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [selectedTierId, setSelectedTierId] = useState<string>('destacado');
  const [sponsorOrg, setSponsorOrg] = useState<string>('');
  const [sponsorContact, setSponsorContact] = useState<string>('');
  const [sponsorMessage, setSponsorMessage] = useState<string>('');

  React.useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const effectiveAmount =
    customAmount.trim() !== '' && Number(customAmount) > 0
      ? Number(customAmount)
      : selectedAmount;

  const copyText = (text: string, key: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((cur) => (cur === key ? null : cur));
    }, 2000);
  };

  const donationMailto = (() => {
    const subject = encodeURIComponent(
      `Donación para FRANKSKETCH STUDIO 3D ($${effectiveAmount} USD)`
    );
    const bodyLines = [
      `Hola ${CREATOR_NAME},`,
      '',
      `Deseo colaborar con una donación voluntaria de $${effectiveAmount} USD para apoyar el mantenimiento gratuito de FRANKSKETCH STUDIO 3D.`,
      supporterName.trim() ? `Nombre / Estudio: ${supporterName.trim()}` : '',
      supporterNote.trim() ? `Mensaje: ${supporterNote.trim()}` : '',
      '',
      'Por favor indícame el medio de pago disponible para completar el aporte.',
    ].filter(Boolean);
    return `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${encodeURIComponent(bodyLines.join('\n'))}`;
  })();

  const selectedTier =
    SPONSOR_TIERS.find((t) => t.id === selectedTierId) ?? SPONSOR_TIERS[1];

  const sponsorMailto = (() => {
    const subject = encodeURIComponent(
      `Patrocinio FRANKSKETCH STUDIO 3D — ${selectedTier.name}`
    );
    const bodyLines = [
      `Hola ${CREATOR_NAME},`,
      '',
      `Estamos interesados en patrocinar FRANKSKETCH STUDIO 3D en la modalidad: ${selectedTier.name} (${selectedTier.price}).`,
      sponsorOrg.trim() ? `Empresa / Estudio: ${sponsorOrg.trim()}` : '',
      sponsorContact.trim() ? `Contacto / Web: ${sponsorContact.trim()}` : '',
      sponsorMessage.trim() ? `Comentarios: ${sponsorMessage.trim()}` : '',
    ].filter(Boolean);
    return `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${encodeURIComponent(bodyLines.join('\n'))}`;
  })();

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F172A]/65 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] bg-white dark:bg-[#161B22] rounded-xl border border-[#E2E6EC] dark:border-[#2A313D] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#E2E6EC] dark:border-[#2A313D] bg-[#F8F9FB] dark:bg-[#1C212B] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[var(--ui-accent-soft)] border border-[var(--ui-accent)]/30 flex items-center justify-center text-[var(--ui-accent-text)] shrink-0">
              <Heart className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-[#181B20] dark:text-[#F1F5F9] truncate">
                Donación y Patrocinadores
              </h2>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">
                Proyecto gratuito · Creado por {CREATOR_NAME}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded text-[var(--ui-icon)] hover:text-[#181B20] dark:hover:text-white hover:bg-[#E2E6EC]/60 dark:hover:bg-[#262E3B] transition-colors"
            aria-label="Cerrar ventana de donación y patrocinadores"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto cad-scroll p-5 space-y-5">
          {/* Creator Attribution & Purpose Banner */}
          <div className="rounded-lg border border-[#E2E6EC] dark:border-[#2A313D] bg-[#F8F9FB] dark:bg-[#1C212B] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-lg bg-[#181B20] dark:bg-[var(--ui-accent)] text-white font-bold text-sm flex items-center justify-center shrink-0 tracking-wide">
                FP
              </div>
              <div className="space-y-1 min-w-0">
                <div className="text-sm font-bold text-[#181B20] dark:text-[#F1F5F9]">
                  {CREATOR_NAME}
                </div>
                <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Creador de FRANKSKETCH STUDIO 3D · Aplicación de acceso gratuito
                </div>
                <p className="text-xs text-[#334155] dark:text-[#CBD5E1] leading-relaxed pt-1">
                  Esta aplicación es completamente gratuita. Si te resulta útil en tus proyectos
                  o te sientes identificado con esta iniciativa, puedes colaborar con una donación
                  o patrocinio para seguir dándole mantenimiento y nuevas herramientas.
                </p>
              </div>
            </div>
          </div>

          {/* Interactive Tabs: Donación | Patrocinadores */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F5F9] dark:bg-[#0E1117] rounded-lg border border-[#E2E6EC] dark:border-[#2A313D]">
            <button
              type="button"
              onClick={() => setActiveTab('donate')}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'donate'
                  ? 'bg-white dark:bg-[#1C212B] text-[#181B20] dark:text-[#F1F5F9] shadow-xs'
                  : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#181B20] dark:hover:text-white'
              }`}
            >
              <Heart className="w-3.5 h-3.5 text-[#DC2626] dark:text-[#FB7185]" />
              <span>Hacer una Donación</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('sponsors')}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'sponsors'
                  ? 'bg-white dark:bg-[#1C212B] text-[#181B20] dark:text-[#F1F5F9] shadow-xs'
                  : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#181B20] dark:hover:text-white'
              }`}
            >
              <Award className="w-3.5 h-3.5 text-[var(--ui-icon-colored)]" />
              <span>Patrocinadores</span>
            </button>
          </div>

          {activeTab === 'donate' ? (
            <div className="space-y-4">
              {/* Amount Selector */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[#181B20] dark:text-[#F1F5F9]">
                  Elige tu aporte voluntario (USD)
                </label>
                <div className="grid grid-cols-5 gap-2">
                  {DONATION_AMOUNTS.map((amt) => {
                    const isSelected = customAmount.trim() === '' && selectedAmount === amt;
                    return (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => {
                          setSelectedAmount(amt);
                          setCustomAmount('');
                        }}
                        className={`py-2 px-2 rounded-md border font-mono text-xs font-semibold transition-colors ${
                          isSelected
                            ? 'bg-[var(--ui-accent)] text-white border-[var(--ui-accent)]'
                            : 'bg-white dark:bg-[#1C212B] text-[#181B20] dark:text-[#F1F5F9] border-[#E2E6EC] dark:border-[#2A313D] hover:border-[#94A3B8]'
                        }`}
                      >
                        ${amt}
                      </button>
                    );
                  })}
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={customAmount}
                    onChange={(e) => setCustomAmount(e.target.value)}
                    placeholder="Otro $"
                    aria-label="Otro monto de donación en USD"
                    className="py-2 px-2 rounded-md border border-[#CBD5E1] dark:border-[#334155] focus:border-[var(--ui-accent)] bg-white dark:bg-[#0E1117] font-mono text-xs text-[#181B20] dark:text-[#F1F5F9] text-center outline-none"
                  />
                </div>
              </div>

              {/* Optional Supporter Note */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-[#475569] dark:text-[#94A3B8] mb-1">
                    Tu nombre o estudio (opcional)
                  </label>
                  <input
                    type="text"
                    value={supporterName}
                    onChange={(e) => setSupporterName(e.target.value)}
                    placeholder="Ej. Arq. Laura Méndez"
                    className="w-full h-9 px-3 rounded-md border border-[#CBD5E1] dark:border-[#334155] focus:border-[var(--ui-accent)] bg-white dark:bg-[#0E1117] text-xs text-[#181B20] dark:text-[#F1F5F9] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#475569] dark:text-[#94A3B8] mb-1">
                    Mensaje de apoyo (opcional)
                  </label>
                  <input
                    type="text"
                    value={supporterNote}
                    onChange={(e) => setSupporterNote(e.target.value)}
                    placeholder="Ej. Excelente herramienta para planos"
                    className="w-full h-9 px-3 rounded-md border border-[#CBD5E1] dark:border-[#334155] focus:border-[var(--ui-accent)] bg-white dark:bg-[#0E1117] text-xs text-[#181B20] dark:text-[#F1F5F9] outline-none"
                  />
                </div>
              </div>

              {/* Direct Contact & Actions */}
              <div className="rounded-lg border border-[#E2E6EC] dark:border-[#2A313D] p-4 space-y-3 bg-white dark:bg-[#1C212B]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-[#181B20] dark:text-[#F1F5F9]">
                      Contacto directo del creador
                    </div>
                    <div className="text-xs font-mono text-[#475569] dark:text-[#94A3B8] mt-0.5">
                      {CONTACT_EMAIL}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText(CONTACT_EMAIL, 'email')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#E2E6EC] dark:border-[#2A313D] bg-[#F8F9FB] dark:bg-[#161B22] hover:bg-[#F1F5F9] dark:hover:bg-[#262E3B] text-xs font-medium text-[#181B20] dark:text-[#F1F5F9] transition-colors whitespace-nowrap"
                  >
                    {copiedKey === 'email' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                        <span>Correo copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[var(--ui-icon)]" />
                        <span>Copiar correo</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E2E6EC] dark:border-[#2A313D]">
                  <a
                    href={donationMailto}
                    className="flex-1 min-w-[200px] flex items-center justify-center gap-2 py-2.5 px-4 rounded-md bg-[var(--ui-accent)] hover:bg-[var(--ui-accent-hover)] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span className="font-mono">Colaborar con ${effectiveAmount} USD</span>
                  </a>

                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        `Apoyo a FRANKSKETCH STUDIO 3D (${CREATOR_NAME}) — Monto: $${effectiveAmount} USD — Contacto: ${CONTACT_EMAIL}`,
                        'summary'
                      )
                    }
                    className="flex items-center justify-center gap-1.5 py-2.5 px-3.5 rounded-md border border-[#CBD5E1] dark:border-[#334155] hover:border-[var(--ui-accent)] text-[#181B20] dark:text-[#F1F5F9] text-xs font-medium transition-colors whitespace-nowrap"
                  >
                    {copiedKey === 'summary' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                        <span>Datos copiados</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[var(--ui-icon)]" />
                        <span>Copiar datos</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => copyText(window.location.href, 'share')}
                    className="flex items-center justify-center gap-1.5 py-2.5 px-3.5 rounded-md border border-[#CBD5E1] dark:border-[#334155] hover:border-[var(--ui-accent)] text-[#181B20] dark:text-[#F1F5F9] text-xs font-medium transition-colors whitespace-nowrap"
                  >
                    {copiedKey === 'share' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                        <span>Enlace copiado</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="w-3.5 h-3.5 text-[var(--ui-icon)]" />
                        <span>Compartir app</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Open Sponsor Invitation */}
              <div className="rounded-lg border border-[#E2E6EC] dark:border-[#2A313D] p-4 bg-white dark:bg-[#1C212B] space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#181B20] dark:text-[#F1F5F9]">
                  <Building2 className="w-4 h-4 text-[var(--ui-icon-colored)]" />
                  <span>Espacio abierto para Patrocinadores</span>
                </div>
                <p className="text-xs text-[#475569] dark:text-[#CBD5E1] leading-relaxed">
                  Estudios de arquitectura, marcas de materiales, constructores o instituciones
                  educativas pueden patrocinar este proyecto para mantenerlo gratuito y potenciar
                  nuevas capacidades 3D.
                </p>
              </div>

              {/* Sponsorship Tiers */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {SPONSOR_TIERS.map((tier) => {
                  const active = selectedTierId === tier.id;
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      onClick={() => setSelectedTierId(tier.id)}
                      className={`text-left p-3 rounded-lg border transition-colors flex flex-col justify-between gap-2 ${
                        active
                          ? 'bg-[var(--ui-accent-soft)] border-[var(--ui-accent)]'
                          : 'bg-white dark:bg-[#1C212B] border-[#E2E6EC] dark:border-[#2A313D] hover:border-[#94A3B8]'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-bold text-[#181B20] dark:text-[#F1F5F9]">
                          {tier.name}
                        </div>
                        <div className="font-mono text-xs font-semibold text-[var(--ui-accent-text)] mt-0.5">
                          {tier.price}
                        </div>
                      </div>
                      <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] leading-snug">
                        {tier.summary}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Sponsor Inquiry Form */}
              <div className="rounded-lg border border-[#E2E6EC] dark:border-[#2A313D] p-4 space-y-3 bg-white dark:bg-[#1C212B]">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#181B20] dark:text-[#F1F5F9]">
                  <Sparkles className="w-3.5 h-3.5 text-[var(--ui-icon-colored)]" />
                  <span>Postular empresa, estudio o marca patrocinadora</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[#475569] dark:text-[#94A3B8] mb-1">
                      Empresa / Estudio / Institución
                    </label>
                    <input
                      type="text"
                      value={sponsorOrg}
                      onChange={(e) => setSponsorOrg(e.target.value)}
                      placeholder="Ej. Estudio Peña & Asociados"
                      className="w-full h-9 px-3 rounded-md border border-[#CBD5E1] dark:border-[#334155] focus:border-[var(--ui-accent)] bg-white dark:bg-[#0E1117] text-xs text-[#181B20] dark:text-[#F1F5F9] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#475569] dark:text-[#94A3B8] mb-1">
                      Sitio web o correo de contacto
                    </label>
                    <input
                      type="text"
                      value={sponsorContact}
                      onChange={(e) => setSponsorContact(e.target.value)}
                      placeholder="Ej. contacto@estudio.com"
                      className="w-full h-9 px-3 rounded-md border border-[#CBD5E1] dark:border-[#334155] focus:border-[var(--ui-accent)] bg-white dark:bg-[#0E1117] text-xs text-[#181B20] dark:text-[#F1F5F9] outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#475569] dark:text-[#94A3B8] mb-1">
                    Detalles de colaboración (opcional)
                  </label>
                  <input
                    type="text"
                    value={sponsorMessage}
                    onChange={(e) => setSponsorMessage(e.target.value)}
                    placeholder="Indica si deseas destacar marca o aportar recursos al catálogo"
                    className="w-full h-9 px-3 rounded-md border border-[#CBD5E1] dark:border-[#334155] focus:border-[var(--ui-accent)] bg-white dark:bg-[#0E1117] text-xs text-[#181B20] dark:text-[#F1F5F9] outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <a
                    href={sponsorMailto}
                    className="flex-1 min-w-[200px] flex items-center justify-center gap-2 py-2.5 px-4 rounded-md bg-[#181B20] dark:bg-[var(--ui-accent)] hover:bg-[#334155] dark:hover:bg-[var(--ui-accent-hover)] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Enviar solicitud de patrocinio</span>
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        `Patrocinio FRANKSKETCH STUDIO 3D (${selectedTier.name} · ${selectedTier.price}) — Empresa: ${sponsorOrg || 'Por definir'} — Contacto: ${CONTACT_EMAIL}`,
                        'sponsorCopy'
                      )
                    }
                    className="flex items-center justify-center gap-1.5 py-2.5 px-3.5 rounded-md border border-[#CBD5E1] dark:border-[#334155] hover:border-[var(--ui-accent)] text-[#181B20] dark:text-[#F1F5F9] text-xs font-medium transition-colors whitespace-nowrap"
                  >
                    {copiedKey === 'sponsorCopy' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                        <span>Propuesta copiada</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[var(--ui-icon)]" />
                        <span>Copiar propuesta</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
