import React, { useEffect, useState } from 'react';
import {
  Phone,
  MessageSquare,
  MapPin,
  Clock,
  Lock,
  Unlock,
  Download,
  Upload,
  Box,
  Copy,
  Check,
  ArrowUpRight,
  CheckCircle2,
  Trash2,
  ClipboardList,
  ShieldCheck,
  Star,
  Plus,
} from 'lucide-react';
import {
  EstimateSubmission,
  QuoteFormData,
  ReviewEntry,
  ServiceName,
} from '../types';
import {
  SHOP_ADDRESS,
  SHOP_DISPLAY_PHONE,
  SHOP_MAPS_EMBED_URL,
  SHOP_MAPS_LINK,
  SHOP_WHATSAPP_NUMBER,
  SHOP_WORKING_HOURS,
  createEstimateSubmission,
  formatWhatsAppInquiry,
  validateQuoteForm,
} from '../utils/wheelLogic';
import { OwnerResetPasswordForm } from './OwnerResetPasswordForm';

interface ContactSectionProps {
  selectedService: ServiceName;
  onSelectServiceChange: (service: ServiceName) => void;
  isOwnerMode: boolean;
  onOwnerLogin: (pin: string) => Promise<void>;
  onOwnerLogout: () => Promise<void>;
  onResetOwnerPassword: (currentPassword: string, newPassword: string) => Promise<void>;
  onExportJson: () => void;
  onImportJson: (rawJson: string) => Promise<void> | void;
  customGlbName: string | null;
  onUploadCustomGlb: (url: string | null, fileName: string | null) => void;
  // Owner Mode Data & Handlers
  estimateSubmissions: EstimateSubmission[];
  onAddEstimateSubmission: (submission: EstimateSubmission) => Promise<void> | void;
  onToggleEstimateStatus: (id: string) => Promise<void> | void;
  onDeleteEstimateSubmission: (id: string) => Promise<void> | void;
  reviews: ReviewEntry[];
  onToggleVerifyReview: (id: string, forceState?: boolean) => Promise<void> | void;
  onDeleteReview: (id: string) => Promise<void> | void;
  onTriggerOurWorkUpload: () => void;
}

const SERVICE_OPTIONS: ServiceName[] = [
  'CNC Diamond Cut',
  'Dent & Bend Repair',
  'Scratch & Curb Rash Removal',
  'Buy & Sell Old Alloys',
];

export const ContactSection: React.FC<ContactSectionProps> = ({
  selectedService,
  onSelectServiceChange,
  isOwnerMode,
  onOwnerLogin,
  onOwnerLogout,
  onResetOwnerPassword,
  onExportJson,
  onImportJson,
  customGlbName,
  onUploadCustomGlb,
  estimateSubmissions,
  onAddEstimateSubmission,
  onToggleEstimateStatus,
  onDeleteEstimateSubmission,
  reviews,
  onToggleVerifyReview,
  onDeleteReview,
  onTriggerOurWorkUpload,
}) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [carModelWheelSize, setCarModelWheelSize] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Partial<Record<keyof QuoteFormData, string>>>({});
  const [quoteSubmitError, setQuoteSubmitError] = useState<string | null>(null);
  const [isSubmittingQuote, setIsSubmittingQuote] = useState(false);
  const [generatedInquiry, setGeneratedInquiry] = useState<{
    message: string;
    whatsappUrl: string;
  } | null>(null);
  const [copiedMessage, setCopiedMessage] = useState(false);

  // Owner PIN Modal / Drawer State
  const [isPinPromptOpen, setIsPinPromptOpen] = useState(false);
  const [isLoginResetMode, setIsLoginResetMode] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  useEffect(() => {
    setErrors((prev) => ({ ...prev, serviceNeeded: undefined }));
  }, [selectedService]);

  const handleQuoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const formData: QuoteFormData = {
      name,
      phone,
      carModelWheelSize,
      serviceNeeded: selectedService,
      notes,
    };
    const validation = validateQuoteForm(formData);
    if (!validation.valid) {
      setErrors(validation.errors);
      setGeneratedInquiry(null);
      return;
    }
    setErrors({});
    setQuoteSubmitError(null);
    setIsSubmittingQuote(true);

    try {
      const submission = createEstimateSubmission(formData);
      await onAddEstimateSubmission(submission);

      const formatted = formatWhatsAppInquiry(formData);
      setGeneratedInquiry(formatted);
    } catch (err) {
      setQuoteSubmitError(
        err instanceof Error
          ? err.message
          : 'Could not save your estimate request. Please try again or use Direct WhatsApp.'
      );
      setGeneratedInquiry(null);
    } finally {
      setIsSubmittingQuote(false);
    }
  };

  const handleCopyMessage = async () => {
    if (!generatedInquiry) return;
    try {
      await navigator.clipboard.writeText(generatedInquiry.message);
      setCopiedMessage(true);
      setTimeout(() => setCopiedMessage(false), 2000);
    } catch {
      setCopiedMessage(false);
    }
  };

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinInput.trim()) {
      setPinError('Please enter your Owner PIN / Password.');
      return;
    }
    setPinError(null);
    setIsLoggingIn(true);
    try {
      await onOwnerLogin(pinInput.trim());
      setIsPinPromptOpen(false);
      setIsLoginResetMode(false);
      setPinInput('');
      setPinError(null);
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'Incorrect Owner PIN / Password.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleGlbUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    onUploadCustomGlb(objectUrl, file.name);
  };

  const handleJsonFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const content = ev.target?.result as string;
        await onImportJson(content);
      } catch (err) {
        setImportError(
          err instanceof Error ? err.message : 'Invalid backup JSON file or database import failed.'
        );
      }
    };
    reader.readAsText(file);
  };

  const directWhatsAppUrl = `https://wa.me/${SHOP_WHATSAPP_NUMBER}?text=${encodeURIComponent(
    'Hello Alloy Wheel Works, I would like to inquire about alloy wheel repair / restoration.'
  )}`;

  const unverifiedReviewCount = reviews.filter((r) => !r.verified).length;
  const newEstimateCount = estimateSubmissions.filter((s) => s.status !== 'reviewed').length;

  return (
    <>
      <section
        id="contact"
        className="relative py-16 sm:py-24"
      >
        <div className="max-w-[1400px] mx-auto px-4 sm:px-8">
          {/* In Contact stage, the 3D wheel frames on the bottom-left; float the curvy glass slab on the right 68% */}
          <div className="lg:ml-auto lg:w-[68%] liquid-glass-slab rounded-[28px] md:rounded-[36px] p-6 sm:p-10">
            <div className="mb-8">
              <div className="pill-thin-glass px-4 py-1.5 text-[10px] sm:text-[11px] font-bold inline-flex items-center mb-3">
                Direct Workshop Consultation &amp; Fast Turnaround
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-obsidian-chrome mb-2">
                Contact Us &amp; Quick Estimate
              </h2>
              <p className="text-sm sm:text-base text-[#27272A] max-w-[58ch]">
                Configure your alloy wheel repair request below to submit your estimate to our workshop and generate an instant WhatsApp inquiry.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
              {/* Quick Estimate Form (7 cols) */}
              <div className="md:col-span-7 liquid-glass-card rounded-[24px] md:rounded-[28px] p-6 sm:p-8 flex flex-col justify-between">
                <div>
                  <h3 className="font-display text-xl font-bold text-obsidian-chrome mb-1">
                    Quick Estimate Form
                  </h3>
                  <p className="text-xs text-[#52525B] mb-6">
                    Logs your estimate request for our workshop team and formats a ready-to-send WhatsApp inquiry.
                  </p>

                  <form onSubmit={handleQuoteSubmit} noValidate className="space-y-4">
                    <div>
                      <label
                        htmlFor="quote-name"
                        className="block text-xs font-bold text-[#09090B] mb-1.5"
                      >
                        Your Name *
                      </label>
                      <input
                        id="quote-name"
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Kabir Sharma"
                        className="w-full px-4 py-2.5 rounded-2xl text-sm liquid-glass-input placeholder-[#52525B]/60"
                      />
                      {errors.name && (
                        <p className="text-xs font-semibold text-red-600 mt-1">{errors.name}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="quote-phone"
                        className="block text-xs font-bold text-[#09090B] mb-1.5"
                      >
                        Phone / WhatsApp Number *
                      </label>
                      <input
                        id="quote-phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="e.g. +91 98200 12345"
                        className="w-full px-4 py-2.5 rounded-2xl text-sm liquid-glass-input placeholder-[#52525B]/60"
                      />
                      {errors.phone && (
                        <p className="text-xs font-semibold text-red-600 mt-1">{errors.phone}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="quote-car-wheel"
                        className="block text-xs font-bold text-[#09090B] mb-1.5"
                      >
                        Car Model / Wheel Size *
                      </label>
                      <input
                        id="quote-car-wheel"
                        type="text"
                        value={carModelWheelSize}
                        onChange={(e) => setCarModelWheelSize(e.target.value)}
                        placeholder='e.g. Mercedes E-Class — 19" AMG Alloys'
                        className="w-full px-4 py-2.5 rounded-2xl text-sm liquid-glass-input placeholder-[#52525B]/60"
                      />
                      {errors.carModelWheelSize && (
                        <p className="text-xs font-semibold text-red-600 mt-1">
                          {errors.carModelWheelSize}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="quote-service"
                        className="block text-xs font-bold text-[#09090B] mb-1.5"
                      >
                        Service Needed *
                      </label>
                      <select
                        id="quote-service"
                        value={selectedService}
                        onChange={(e) =>
                          onSelectServiceChange(e.target.value as ServiceName)
                        }
                        className="w-full px-4 py-2.5 rounded-2xl text-sm liquid-glass-input"
                      >
                        {SERVICE_OPTIONS.map((svc) => (
                          <option key={svc} value={svc}>
                            {svc}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="quote-notes"
                        className="block text-xs font-bold text-[#09090B] mb-1.5"
                      >
                        Damage / Finish Notes (Optional)
                      </label>
                      <input
                        id="quote-notes"
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="e.g. 2 wheels have curb rash, want Satin Champagne Gold"
                        className="w-full px-4 py-2.5 rounded-2xl text-sm liquid-glass-input placeholder-[#52525B]/60"
                      />
                    </div>

                    {quoteSubmitError && (
                      <p className="text-xs font-semibold text-red-600">{quoteSubmitError}</p>
                    )}

                    <button
                      type="submit"
                      disabled={isSubmittingQuote}
                      className="w-full btn-obsidian-pill py-3.5 px-5 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      <MessageSquare className="w-4 h-4 text-[#C8A24A]" />
                      <span>
                        {isSubmittingQuote
                          ? 'Saving Estimate Request...'
                          : 'Prepare WhatsApp Repair Estimate'}
                      </span>
                    </button>
                  </form>
                </div>

                {/* Generated WhatsApp Inquiry Action Box */}
                {generatedInquiry && (
                  <div
                    data-testid="whatsapp-inquiry-ready"
                    className="mt-6 p-4 rounded-2xl bg-white/85 border border-[#C8A24A] shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-xs font-bold text-[#B8860B]">
                        Estimate Logged &amp; WhatsApp Message Ready
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyMessage}
                        className="text-xs font-semibold text-[#52525B] hover:text-[#09090B] inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedMessage ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#B8860B]" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy Text</span>
                          </>
                        )}
                      </button>
                    </div>
                    <pre className="text-xs text-[#27272A] whitespace-pre-wrap font-sans leading-relaxed mb-3.5 p-3 rounded-xl bg-white/95 border border-black/10">
                      {generatedInquiry.message}
                    </pre>
                    <a
                      href={generatedInquiry.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full btn-obsidian-pill py-2.5 px-4 text-xs font-semibold flex items-center justify-center gap-1.5"
                    >
                      <span>Open in WhatsApp Now</span>
                      <ArrowUpRight className="w-4 h-4 text-[#C8A24A]" />
                    </a>
                  </div>
                )}
              </div>

              {/* Direct Contact + Workshop Details + Map (5 cols) */}
              <div className="md:col-span-5 flex flex-col justify-between gap-6">
                <div className="liquid-glass-card rounded-[24px] md:rounded-[28px] p-6 space-y-5">
                  <h3 className="font-display text-lg font-bold text-obsidian-chrome">
                    Direct Workshop Contact
                  </h3>

                  <div className="grid grid-cols-1 gap-2.5">
                    <a
                      href={directWhatsAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-obsidian-pill py-3 px-4 text-xs font-semibold flex items-center justify-center gap-2"
                    >
                      <MessageSquare className="w-4 h-4 text-[#C8A24A]" />
                      <span>Direct WhatsApp Chat</span>
                    </a>

                    <a
                      href={`tel:${SHOP_WHATSAPP_NUMBER}`}
                      className="btn-glass-pill py-3 px-4 text-xs font-semibold flex items-center justify-center gap-2 tabular-nums"
                    >
                      <Phone className="w-4 h-4 text-[#B8860B]" />
                      <span>Call {SHOP_DISPLAY_PHONE}</span>
                    </a>
                  </div>

                  <div className="pt-4 border-t border-black/10 space-y-4 text-xs text-[#27272A]">
                    <div className="flex items-start gap-3">
                      <MapPin className="w-4 h-4 text-[#B8860B] shrink-0 mt-0.5" />
                      <div>
                        <div className="font-bold text-[#09090B] mb-0.5">
                          Workshop Address
                        </div>
                        <p data-testid="workshop-address" className="leading-relaxed mb-1.5 text-[#52525B]">
                          {SHOP_ADDRESS}
                        </p>
                        <a
                          href={SHOP_MAPS_LINK}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#B8860B] hover:underline"
                        >
                          <span>Open Location in Google Maps</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <Clock className="w-4 h-4 text-[#B8860B] shrink-0 mt-0.5" />
                      <div>
                        <div className="font-bold text-[#09090B] mb-0.5">
                          Working Hours
                        </div>
                        <p data-testid="workshop-working-hours" className="leading-relaxed tabular-nums text-[#52525B]">
                          {SHOP_WORKING_HOURS.openDays}
                          <br />
                          <span className="text-[#B8860B] font-bold">
                            {SHOP_WORKING_HOURS.closedDay}
                          </span>
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Embedded Google Maps Location Container */}
                <div className="liquid-glass-card rounded-[24px] md:rounded-[28px] p-3.5 flex-1 flex flex-col">
                  <div className="flex items-center justify-between text-xs mb-2.5 px-1.5">
                    <span className="font-bold text-[#09090B]">Studio Location Map</span>
                    <a
                      href={SHOP_MAPS_LINK}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="pill-thin-glass px-3 py-0.5 text-[9px] font-bold hover:border-[#C8A24A]"
                    >
                      Kurla West · CST Road
                    </a>
                  </div>
                  <div className="relative w-full h-48 sm:h-52 rounded-[18px] bg-white border border-white/90 overflow-hidden flex-1 shadow-inner">
                    <iframe
                      title="Alloy Wheel Works Workshop Location on Google Maps"
                      src={SHOP_MAPS_EMBED_URL}
                      className="w-full h-full border-0"
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Curvy Liquid-Glass Footer with Discreet PIN-Protected Owner Mode */}
      <footer className="relative z-10 pb-28 pt-4">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-8">
          <div className="liquid-glass-slab rounded-[28px] md:rounded-[36px] p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
              <div>
                <div className="font-display text-base font-extrabold tracking-[-0.03em]">
                  <span className="text-obsidian-chrome">ALLOY WHEEL </span>
                  <span className="text-satin-gold">WORKS</span>
                </div>
                <p className="text-xs text-[#52525B] mt-1">
                  © {new Date().getFullYear()} Alloy Wheel Works — {SHOP_ADDRESS}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-[#52525B]">
                <a href="#services" className="hover:text-[#09090B] transition-colors">
                  Services
                </a>
                <span aria-hidden="true">·</span>
                <a href="#our-work" className="hover:text-[#09090B] transition-colors">
                  OUR WORK
                </a>
                <span aria-hidden="true">·</span>
                <a href="#reviews" className="hover:text-[#09090B] transition-colors">
                  Reviews
                </a>
                <span aria-hidden="true">·</span>
                <a href="#contact" className="hover:text-[#09090B] transition-colors">
                  Contact Us
                </a>
                <span aria-hidden="true">·</span>

                {/* Discreet Owner Mode Toggle (ONLY at the bottom footer) */}
                {!isOwnerMode ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPinError(null);
                      setIsLoginResetMode(false);
                      setIsPinPromptOpen((prev) => !prev);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#52525B] hover:text-[#B8860B] transition-colors cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Owner Mode</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      void onOwnerLogout();
                    }}
                    className="inline-flex items-center gap-1.5 text-xs text-[#B8860B] font-bold cursor-pointer"
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    <span>Exit Owner Mode</span>
                  </button>
                )}
              </div>
            </div>

            {/* Discreet Owner PIN Prompt & Password Reset */}
            {isPinPromptOpen && !isOwnerMode && (
              <div className="mt-6 p-5 liquid-glass-card rounded-[24px] max-w-md ml-auto">
                {!isLoginResetMode ? (
                  <form onSubmit={handlePinSubmit}>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="text-xs font-bold text-[#09090B]">
                        Workshop Owner Moderation &amp; Admin Login
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setPinError(null);
                          setIsLoginResetMode(true);
                        }}
                        className="text-[11px] font-semibold text-[#B8860B] hover:underline cursor-pointer"
                      >
                        Reset Password
                      </button>
                    </div>
                    <p className="text-[11px] text-[#52525B] mb-3 leading-relaxed">
                      Enter your shop owner PIN / password to inspect customer Estimate Form submissions, verify uploaded customer reviews, and publish Before &amp; After photos to OUR WORK.
                    </p>
                    <div className="flex items-center gap-2">
                      <label htmlFor="owner-pin-input" className="sr-only">
                        Owner PIN
                      </label>
                      <input
                        id="owner-pin-input"
                        type="password"
                        autoComplete="current-password"
                        value={pinInput}
                        onChange={(e) => setPinInput(e.target.value)}
                        placeholder="Enter Owner PIN / Password"
                        className="flex-1 px-4 py-2 rounded-full text-xs liquid-glass-input"
                      />
                      <button
                        type="submit"
                        disabled={isLoggingIn}
                        className="btn-obsidian-pill px-5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
                      >
                        {isLoggingIn ? 'Checking...' : 'Unlock'}
                      </button>
                    </div>
                    {pinError && (
                      <p className="text-xs font-semibold text-red-600 mt-2">{pinError}</p>
                    )}
                  </form>
                ) : (
                  <div>
                    <div className="flex justify-end mb-2">
                      <button
                        type="button"
                        onClick={() => setIsLoginResetMode(false)}
                        className="text-[11px] font-semibold text-[#52525B] hover:text-[#09090B] cursor-pointer"
                      >
                        ← Back to Owner Login
                      </button>
                    </div>
                    <OwnerResetPasswordForm
                      compact
                      onResetPassword={onResetOwnerPassword}
                      onSuccess={() => {
                        setIsPinPromptOpen(false);
                        setIsLoginResetMode(false);
                      }}
                    />
                  </div>
                )}
              </div>
            )}

            {/* Complete Owner Mode Admin Dashboard */}
            {isOwnerMode && (
              <div
                data-testid="owner-mode-panel"
                className="mt-8 liquid-glass-card rounded-[28px] p-6 sm:p-8 space-y-8 border-[#C8A24A]"
              >
                {/* Top Owner Bar */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-black/10">
                  <div>
                    <div className="pill-thin-glass px-3.5 py-1 text-[10px] font-bold inline-flex items-center gap-1.5 mb-2">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#B8860B]" />
                      <span>Owner / Admin Dashboard Active</span>
                    </div>
                    <h3 className="font-display text-2xl font-extrabold text-obsidian-chrome">
                      Workshop Management Console
                    </h3>
                    <p className="text-xs text-[#52525B] mt-0.5">
                      Manage customer Estimate Form inquiries, verify uploaded reviews, and publish Before &amp; After photos to OUR WORK.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        const workEl = document.getElementById('our-work');
                        if (workEl) workEl.scrollIntoView({ behavior: 'smooth' });
                        onTriggerOurWorkUpload();
                      }}
                      className="btn-obsidian-pill px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#C8A24A]" />
                      <span>+ Add Photo Pair to OUR WORK</span>
                    </button>

                    {/* Custom .GLB 3D Wheel Uploader */}
                    <label className="btn-glass-pill px-4 py-2 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer">
                      <Box className="w-3.5 h-3.5 text-[#B8860B]" />
                      <span>
                        {customGlbName ? `3D: ${customGlbName}` : 'Upload Custom .GLB Wheel'}
                      </span>
                      <input
                        type="file"
                        accept=".glb,.gltf"
                        onChange={handleGlbUpload}
                        className="hidden"
                      />
                    </label>

                    {customGlbName && (
                      <button
                        type="button"
                        onClick={() => onUploadCustomGlb(null, null)}
                        className="btn-glass-pill px-3.5 py-2 text-xs font-semibold cursor-pointer"
                      >
                        Reset 3D Wheel
                      </button>
                    )}

                    {/* Export JSON Backup */}
                    <button
                      type="button"
                      onClick={onExportJson}
                      className="btn-glass-pill px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-[#B8860B]" />
                      <span>Export JSON Backup</span>
                    </button>

                    {/* Import JSON Backup */}
                    <label className="btn-glass-pill px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                      <Upload className="w-3.5 h-3.5 text-[#B8860B]" />
                      <span>Import JSON</span>
                      <input
                        type="file"
                        accept="application/json,.json"
                        onChange={handleJsonFileImport}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                {importError && (
                  <p className="text-xs font-semibold text-red-600">{importError}</p>
                )}

                {/* Grid of Owner Sections: 1. Customer Estimate Forms  2. Review Verification Queue */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* SECTION 1: Customer Estimate Form Submissions */}
                  <div
                    data-testid="owner-estimates-section"
                    className="bg-white/75 rounded-[24px] border border-white/95 p-5 shadow-sm flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-black/10">
                        <div className="flex items-center gap-2">
                          <ClipboardList className="w-4 h-4 text-[#B8860B]" />
                          <h4 className="font-display text-base font-bold text-obsidian-chrome">
                            Customer Estimate Form Submissions
                          </h4>
                        </div>
                        <span className="pill-thin-glass px-3 py-0.5 text-[10px] font-bold tabular-nums">
                          {estimateSubmissions.length} Total · {newEstimateCount} New
                        </span>
                      </div>

                      {estimateSubmissions.length === 0 ? (
                        <div className="py-8 text-center text-xs text-[#52525B]">
                          No estimate forms submitted by customers yet. When a customer fills out the Quick Estimate Form above, their details appear here immediately.
                        </div>
                      ) : (
                        <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                          {estimateSubmissions.map((est) => {
                            const isReviewed = est.status === 'reviewed';
                            const cleanCustomerPhone = est.phone.replace(/[^\d]/g, '');
                            const replyWhatsAppUrl = `https://wa.me/${cleanCustomerPhone}?text=${encodeURIComponent(
                              `Hello ${est.name}, this is Alloy Wheel Works regarding your ${est.serviceNeeded} estimate inquiry for ${est.carModelWheelSize}.`
                            )}`;
                            return (
                              <div
                                key={est.id}
                                data-testid={`owner-estimate-card-${est.id}`}
                                className="p-4 rounded-2xl bg-white/90 border border-black/10 flex flex-col gap-2.5 shadow-xs"
                              >
                                <div className="flex items-start justify-between gap-3">
                                  <div>
                                    <div className="flex flex-wrap items-center gap-2 mb-1">
                                      <span className="font-display font-bold text-sm text-[#09090B]">
                                        {est.name}
                                      </span>
                                      <span className="text-xs text-[#B8860B] font-bold tabular-nums">
                                        {est.phone}
                                      </span>
                                      <span
                                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                                          isReviewed
                                            ? 'bg-zinc-100 text-[#52525B] border-zinc-200'
                                            : 'bg-amber-50 text-[#B8860B] border-[#C8A24A]'
                                        }`}
                                      >
                                        {isReviewed ? 'Reviewed' : 'New Request'}
                                      </span>
                                    </div>
                                    <div className="text-xs text-[#09090B] font-semibold">
                                      {est.carModelWheelSize} —{' '}
                                      <span className="text-[#B8860B]">{est.serviceNeeded}</span>
                                    </div>
                                    {est.notes && (
                                      <p className="text-xs text-[#27272A] mt-1">
                                        Notes: &ldquo;{est.notes}&rdquo;
                                      </p>
                                    )}
                                    <div className="text-[11px] text-[#52525B] tabular-nums mt-1">
                                      Submitted: {est.createdAt}
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => onToggleEstimateStatus(est.id)}
                                      className="btn-glass-pill px-3 py-1.5 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                                    >
                                      {isReviewed ? 'Mark Unread' : 'Mark Reviewed'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onDeleteEstimateSubmission(est.id)}
                                      aria-label={`Delete estimate from ${est.name}`}
                                      className="p-1.5 rounded-full text-red-600 hover:text-white bg-red-50 hover:bg-red-600 border border-red-200 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 pt-2 border-t border-black/10">
                                  <a
                                    href={replyWhatsAppUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="btn-obsidian-pill px-3 py-1 text-[11px] font-semibold inline-flex items-center gap-1"
                                  >
                                    <MessageSquare className="w-3 h-3 text-[#C8A24A]" />
                                    <span>Reply via WhatsApp</span>
                                  </a>
                                  <a
                                    href={`tel:${cleanCustomerPhone}`}
                                    className="btn-glass-pill px-3 py-1 text-[11px] font-semibold inline-flex items-center gap-1"
                                  >
                                    <Phone className="w-3 h-3 text-[#B8860B]" />
                                    <span>Call Customer</span>
                                  </a>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* SECTION 2: Verify Uploaded Customer Reviews */}
                  <div
                    data-testid="owner-reviews-verification-section"
                    className="bg-white/75 rounded-[24px] border border-white/95 p-5 shadow-sm flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-black/10">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-[#B8860B]" />
                          <h4 className="font-display text-base font-bold text-obsidian-chrome">
                            Verify Uploaded Customer Reviews
                          </h4>
                        </div>
                        <span className="pill-thin-glass px-3 py-0.5 text-[10px] font-bold tabular-nums">
                          {reviews.length} Total · {unverifiedReviewCount} Pending
                        </span>
                      </div>

                      {reviews.length === 0 ? (
                        <div className="py-8 text-center text-xs text-[#52525B]">
                          No customer reviews uploaded yet. Uploaded reviews appear here so you can verify genuine customer feedback or remove spam.
                        </div>
                      ) : (
                        <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                          {reviews.map((rev) => (
                            <div
                              key={rev.id}
                              data-testid={`owner-review-verification-card-${rev.id}`}
                              className="p-4 rounded-2xl bg-white/90 border border-black/10 flex items-start justify-between gap-3 shadow-xs"
                            >
                              <div>
                                <div className="flex flex-wrap items-center gap-2 mb-1">
                                  <span className="font-display font-bold text-sm text-[#09090B]">
                                    {rev.customerName}
                                  </span>
                                  <span className="text-xs text-[#B8860B] font-bold">
                                    {rev.carOrAlloyModel}
                                  </span>
                                  <div className="flex items-center gap-0.5">
                                    {[1, 2, 3, 4, 5].map((n) => (
                                      <Star
                                        key={n}
                                        className={`w-3 h-3 ${
                                          n <= rev.rating
                                            ? 'fill-[#C8A24A] text-[#C8A24A]'
                                            : 'text-black/15'
                                        }`}
                                      />
                                    ))}
                                  </div>
                                </div>
                                <p className="text-xs text-[#27272A] leading-relaxed">
                                  {rev.reviewText}
                                </p>
                                <div className="flex items-center gap-2 mt-1.5 text-[11px]">
                                  <span className="text-[#52525B] tabular-nums">{rev.createdAt}</span>
                                  <span>·</span>
                                  <span
                                    className={
                                      rev.verified
                                        ? 'text-[#B8860B] font-bold'
                                        : 'text-[#52525B]'
                                    }
                                  >
                                    {rev.verified ? 'Verified by Owner ✓' : 'Pending Verification'}
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => onToggleVerifyReview(rev.id)}
                                  className={`px-3.5 py-1.5 rounded-full text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                                    rev.verified
                                      ? 'btn-glass-pill text-[#B8860B]'
                                      : 'btn-obsidian-pill'
                                  }`}
                                >
                                  {rev.verified ? 'Verified ✓' : 'Verify Review'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteReview(rev.id)}
                                  aria-label={`Delete review from ${rev.customerName}`}
                                  className="p-1.5 rounded-full text-red-600 hover:text-white bg-red-50 hover:bg-red-600 border border-red-200 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* SECTION 3: Owner Security & Password Reset */}
                <div
                  data-testid="owner-security-section"
                  className="bg-white/75 rounded-[24px] border border-white/95 p-5 shadow-sm"
                >
                  <OwnerResetPasswordForm onResetPassword={onResetOwnerPassword} />
                </div>
              </div>
            )}
          </div>
        </div>
      </footer>
    </>
  );
};
