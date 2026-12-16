import React, { useEffect, useState } from 'react';
import {
  Plus,
  Upload,
  X,
  Trash2,
  Maximize2,
  Image as ImageIcon,
  ShieldCheck,
} from 'lucide-react';
import { WorkCategory, WorkEntry } from '../types';
import { filterWorkEntries } from '../utils/wheelLogic';
import { compressImageFile } from '../utils/storage';

interface OurWorkSectionProps {
  entries: WorkEntry[];
  onAddEntry: (entry: WorkEntry) => Promise<void> | void;
  onDeleteEntry: (id: string) => Promise<void> | void;
  isOwnerMode: boolean;
  externalOpenUploadTrigger?: number;
}

const FILTER_TABS: Array<'All' | WorkCategory> = [
  'All',
  'CNC Diamond Cut',
  'Dent & Bend',
  'Color Refinish',
];

export const OurWorkSection: React.FC<OurWorkSectionProps> = ({
  entries,
  onAddEntry,
  onDeleteEntry,
  isOwnerMode,
  externalOpenUploadTrigger = 0,
}) => {
  const [activeCategory, setActiveCategory] = useState<'All' | WorkCategory>('All');
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [lightboxEntry, setLightboxEntry] = useState<WorkEntry | null>(null);

  // Modal Form State
  const [customerName, setCustomerName] = useState('');
  const [carModelAndWheelSize, setCarModelAndWheelSize] = useState('');
  const [category, setCategory] = useState<WorkCategory>('CNC Diamond Cut');
  const [beforePhotoDataUrl, setBeforePhotoDataUrl] = useState('');
  const [afterPhotoDataUrl, setAfterPhotoDataUrl] = useState('');
  const [isCompressingBefore, setIsCompressingBefore] = useState(false);
  const [isCompressingAfter, setIsCompressingAfter] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (externalOpenUploadTrigger > 0 && isOwnerMode) {
      setFormError(null);
      setIsUploadModalOpen(true);
    }
  }, [externalOpenUploadTrigger, isOwnerMode]);

  const filteredEntries = filterWorkEntries(entries, activeCategory);

  const handleUploadButtonClick = () => {
    if (!isOwnerMode) return;
    setFormError(null);
    setIsUploadModalOpen(true);
  };

  const handleFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
    side: 'before' | 'after'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    if (side === 'before') setIsCompressingBefore(true);
    else setIsCompressingAfter(true);

    try {
      const compressed = await compressImageFile(file, 1000, 0.82);
      if (side === 'before') setBeforePhotoDataUrl(compressed);
      else setAfterPhotoDataUrl(compressed);
    } catch {
      setFormError('Could not process selected image. Please try a JPG, PNG, or WebP photo.');
    } finally {
      if (side === 'before') setIsCompressingBefore(false);
      else setIsCompressingAfter(false);
    }
  };

  const resetForm = () => {
    setCustomerName('');
    setCarModelAndWheelSize('');
    setCategory('CNC Diamond Cut');
    setBeforePhotoDataUrl('');
    setAfterPhotoDataUrl('');
    setFormError(null);
  };

  const handleSubmitUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwnerMode) {
      setFormError('Owner/Admin mode is required to publish photos to OUR WORK.');
      return;
    }
    if (!customerName.trim()) {
      setFormError('Please enter Customer / Project Name.');
      return;
    }
    if (!carModelAndWheelSize.trim()) {
      setFormError('Please enter Car Model & Wheel Size.');
      return;
    }
    if (!beforePhotoDataUrl || !afterPhotoDataUrl) {
      setFormError('Please upload both Before and After alloy wheel photos.');
      return;
    }

    const newEntry: WorkEntry = {
      id: `work_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      customerName: customerName.trim(),
      carModelAndWheelSize: carModelAndWheelSize.trim(),
      category,
      beforePhotoDataUrl,
      afterPhotoDataUrl,
      createdAt: new Date().toISOString().split('T')[0],
    };

    setIsSubmitting(true);
    setFormError(null);
    try {
      await onAddEntry(newEntry);
      resetForm();
      setIsUploadModalOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Failed to save work entry to database.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      id="our-work"
      className="relative py-16 sm:py-24"
    >
      <div className="max-w-[1400px] mx-auto px-4 sm:px-8">
        <div className="liquid-glass-slab rounded-[28px] md:rounded-[36px] p-6 sm:p-10">
          {/* Header Row */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
            <div>
              <div className="pill-thin-glass px-4 py-1.5 text-[10px] sm:text-[11px] font-bold inline-flex items-center mb-3">
                Verified Workshop Restorations · Before &amp; After Gallery
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-obsidian-chrome mb-2">
                OUR WORK
              </h2>
              <p className="text-sm sm:text-base text-[#27272A] max-w-[60ch]">
                Inspect side-by-side Before &amp; After alloy wheel restorations completed at our workshop.
              </p>
            </div>

            {isOwnerMode && (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleUploadButtonClick}
                  className="btn-obsidian-pill px-5 py-3 text-xs sm:text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-[#C8A24A]" />
                  <span>+ Owner: Add Before &amp; After Photo</span>
                </button>
              </div>
            )}
          </div>

          {/* Filter Bar — Full Pill Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-4 mb-8 pb-5 border-b border-black/10">
            <div
              role="tablist"
              aria-label="Filter Our Work by Service Category"
              className="flex flex-wrap items-center gap-2"
            >
              {FILTER_TABS.map((tab) => {
                const isActive = activeCategory === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveCategory(tab)}
                    className={`px-4 py-2 rounded-full text-[11px] font-bold uppercase tracking-[0.14em] transition-all whitespace-nowrap shrink-0 cursor-pointer border ${
                      isActive
                        ? 'bg-[#09090B] text-white border-[#09090B] shadow-md -translate-y-0.5'
                        : 'pill-thin-glass text-[#27272A] hover:text-[#09090B] hover:border-[#C8A24A]'
                    }`}
                  >
                    {tab}
                  </button>
                );
              })}
            </div>

            <div className="text-xs font-semibold text-[#52525B] tabular-nums">
              Showing {filteredEntries.length} of {entries.length} restoration{entries.length === 1 ? '' : 's'}
            </div>
          </div>

          {/* Gallery Grid or Clean Empty State */}
          {filteredEntries.length === 0 ? (
            <div
              data-testid="our-work-empty-state"
              className="liquid-glass-card rounded-[24px] md:rounded-[28px] p-10 sm:p-14 text-center max-w-2xl mx-auto"
            >
              <div className="w-12 h-12 mx-auto mb-4 rounded-full border border-white/90 bg-white/75 shadow-sm flex items-center justify-center">
                <ImageIcon className="w-5 h-5 text-[#B8860B]" />
              </div>
              <h3 className="font-display text-xl font-bold text-obsidian-chrome mb-2">
                {entries.length === 0
                  ? 'No Before & After Photos Uploaded Yet'
                  : `No Restorations in "${activeCategory}" Yet`}
              </h3>
              <p className="text-sm text-[#52525B] max-w-md mx-auto leading-relaxed">
                {entries.length === 0
                  ? 'Completed Before & After alloy wheel restoration photos from our workshop will appear here.'
                  : 'Switch filter tabs above to view restorations in other categories.'}
              </p>
              {isOwnerMode && (
                <button
                  type="button"
                  onClick={handleUploadButtonClick}
                  className="mt-6 btn-obsidian-pill px-5 py-3 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <Upload className="w-4 h-4 text-[#C8A24A]" />
                  <span>+ Owner: Add Before &amp; After Photo</span>
                </button>
              )}
            </div>
          ) : (
            <div
              data-testid="our-work-grid"
              className="grid grid-cols-1 md:grid-cols-2 gap-6"
            >
              {filteredEntries.map((item) => (
                <article
                  key={item.id}
                  className="liquid-glass-card liquid-glass-interactive rounded-[24px] md:rounded-[28px] overflow-hidden flex flex-col justify-between"
                >
                  {/* Before & After Side-by-Side Photo Pair */}
                  <div className="grid grid-cols-2 gap-1.5 p-2 pb-0">
                    <button
                      type="button"
                      onClick={() => setLightboxEntry(item)}
                      aria-label={`Inspect Before and After photos for ${item.carModelAndWheelSize}`}
                      className="relative group aspect-square rounded-[18px] bg-white/80 overflow-hidden text-left cursor-pointer border border-white/85"
                    >
                      <img
                        src={item.beforePhotoDataUrl}
                        alt={`Before restoration: ${item.carModelAndWheelSize}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-200"
                      />
                      <div className="absolute top-2.5 left-2.5 pill-thin-glass px-3 py-1 text-[10px] font-bold text-[#09090B]">
                        BEFORE
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setLightboxEntry(item)}
                      aria-label={`Inspect After photo for ${item.carModelAndWheelSize}`}
                      className="relative group aspect-square rounded-[18px] bg-white/80 overflow-hidden text-left cursor-pointer border border-white/85"
                    >
                      <img
                        src={item.afterPhotoDataUrl}
                        alt={`After restoration: ${item.carModelAndWheelSize}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-200"
                      />
                      <div className="absolute top-2.5 left-2.5 bg-[#09090B]/90 text-white rounded-full px-3 py-1 text-[10px] font-bold tracking-wider">
                        AFTER
                      </div>
                      <div className="absolute bottom-2.5 right-2.5 bg-white/90 border border-white rounded-full p-2 text-[#09090B] shadow-md">
                        <Maximize2 className="w-3.5 h-3.5" />
                      </div>
                    </button>
                  </div>

                  {/* Card Details */}
                  <div className="p-5 flex items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs mb-2">
                        <span className="pill-thin-glass px-3 py-0.5 text-[10px] font-bold">
                          {item.category}
                        </span>
                        <span className="tabular-nums text-[#52525B] font-medium">{item.createdAt}</span>
                      </div>
                      <h3 className="font-display text-lg font-bold text-obsidian-chrome">
                        {item.carModelAndWheelSize}
                      </h3>
                      <p className="text-xs text-[#52525B] font-medium mt-0.5">
                        Customer / Project: <span className="text-[#09090B] font-semibold">{item.customerName}</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setLightboxEntry(item)}
                        className="btn-glass-pill px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
                      >
                        Inspect Pair
                      </button>

                      {isOwnerMode && (
                        <button
                          type="button"
                          onClick={() => onDeleteEntry(item.id)}
                          aria-label={`Delete work entry ${item.carModelAndWheelSize}`}
                          className="p-2 rounded-full text-red-600 hover:text-white bg-red-50 hover:bg-red-600 border border-red-200 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Owner Upload Before & After Modal */}
      {isUploadModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="upload-work-modal-title"
          className="fixed inset-0 z-50 bg-slate-950/35 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="liquid-glass-slab rounded-[28px] md:rounded-[36px] max-w-xl w-full p-6 sm:p-8 relative my-8 bg-white/85">
            <div className="flex items-center justify-between gap-4 pb-4 mb-6 border-b border-black/10">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-[#B8860B] mb-1">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Owner / Admin Gallery Publisher</span>
                </div>
                <h3
                  id="upload-work-modal-title"
                  className="font-display text-xl font-bold text-obsidian-chrome"
                >
                  Add Alloy Before &amp; After to OUR WORK
                </h3>
                <p className="text-xs text-[#52525B] mt-0.5">
                  Photos are compressed automatically in your browser and published immediately to OUR WORK.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsUploadModalOpen(false)}
                aria-label="Close upload modal"
                className="p-2 rounded-full text-[#52525B] hover:text-[#09090B] bg-white/75 border border-black/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitUpload} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="work-customer-name"
                    className="block text-xs font-bold text-[#09090B] mb-1.5"
                  >
                    Customer / Project Name *
                  </label>
                  <input
                    id="work-customer-name"
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Rohan Mehta"
                    className="w-full px-4 py-2.5 rounded-2xl text-sm liquid-glass-input placeholder-[#52525B]/60"
                  />
                </div>

                <div>
                  <label
                    htmlFor="work-car-model"
                    className="block text-xs font-bold text-[#09090B] mb-1.5"
                  >
                    Car Model / Wheel Size *
                  </label>
                  <input
                    id="work-car-model"
                    type="text"
                    value={carModelAndWheelSize}
                    onChange={(e) => setCarModelAndWheelSize(e.target.value)}
                    placeholder='e.g. BMW M340i — 19" BBS Mesh'
                    className="w-full px-4 py-2.5 rounded-2xl text-sm liquid-glass-input placeholder-[#52525B]/60"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="work-service-category"
                  className="block text-xs font-bold text-[#09090B] mb-1.5"
                >
                  Service Done (Category) *
                </label>
                <select
                  id="work-service-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as WorkCategory)}
                  className="w-full px-4 py-2.5 rounded-2xl text-sm liquid-glass-input"
                >
                  <option value="CNC Diamond Cut">CNC Diamond Cut</option>
                  <option value="Dent & Bend">Dent &amp; Bend</option>
                  <option value="Color Refinish">Color Refinish</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                {/* Before Photo Upload */}
                <div className="bg-white/75 rounded-2xl border border-white/90 p-4 shadow-sm">
                  <label
                    htmlFor="work-before-photo"
                    className="block text-xs font-bold text-[#09090B] mb-2"
                  >
                    1. Before Photo *
                  </label>
                  <input
                    id="work-before-photo"
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFileChange(e, 'before')}
                    className="block w-full text-xs text-[#52525B] file:mr-3 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-[#09090B] file:text-white hover:file:bg-[#27272A] cursor-pointer"
                  />
                  {isCompressingBefore && (
                    <p className="text-xs text-[#B8860B] font-semibold mt-2">Compressing photo...</p>
                  )}
                  {beforePhotoDataUrl && (
                    <div className="mt-3 relative aspect-square rounded-xl bg-white border border-black/10 overflow-hidden">
                      <img
                        src={beforePhotoDataUrl}
                        alt="Before preview"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                </div>

                {/* After Photo Upload */}
                <div className="bg-white/75 rounded-2xl border border-white/90 p-4 shadow-sm">
                  <label
                    htmlFor="work-after-photo"
                    className="block text-xs font-bold text-[#B8860B] mb-2"
                  >
                    2. After Photo *
                  </label>
                  <input
                    id="work-after-photo"
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFileChange(e, 'after')}
                    className="block w-full text-xs text-[#52525B] file:mr-3 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-[#B8860B] file:text-white hover:file:bg-[#9A6E05] cursor-pointer"
                  />
                  {isCompressingAfter && (
                    <p className="text-xs text-[#B8860B] font-semibold mt-2">Compressing photo...</p>
                  )}
                  {afterPhotoDataUrl && (
                    <div className="mt-3 relative aspect-square rounded-xl bg-white border border-[#C8A24A] overflow-hidden">
                      <img
                        src={afterPhotoDataUrl}
                        alt="After preview"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                </div>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="p-3 rounded-2xl text-xs font-semibold text-red-700 bg-red-50 border border-red-200"
                >
                  {formError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-black/10">
                <button
                  type="button"
                  onClick={() => setIsUploadModalOpen(false)}
                  className="btn-glass-pill px-4 py-2.5 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn-obsidian-pill px-6 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {isSubmitting ? 'Publishing...' : 'Publish Before & After'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Lightbox Viewer Modal */}
      {lightboxEntry && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Before and After Lightbox for ${lightboxEntry.carModelAndWheelSize}`}
          className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div className="liquid-glass-slab rounded-[28px] md:rounded-[36px] max-w-4xl w-full p-5 sm:p-8 bg-white/85">
            <div className="flex items-center justify-between gap-4 pb-4 mb-5 border-b border-black/10">
              <div>
                <div className="text-xs text-[#B8860B] font-bold">
                  {lightboxEntry.category} · {lightboxEntry.createdAt}
                </div>
                <h3 className="font-display text-xl font-bold text-obsidian-chrome">
                  {lightboxEntry.carModelAndWheelSize} — Customer: {lightboxEntry.customerName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setLightboxEntry(null)}
                aria-label="Close lightbox"
                className="p-2 rounded-full text-[#52525B] hover:text-[#09090B] bg-white/80 border border-black/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="relative bg-white/90 rounded-[22px] border border-black/10 aspect-square overflow-hidden">
                <img
                  src={lightboxEntry.beforePhotoDataUrl}
                  alt={`Before restoration full view: ${lightboxEntry.carModelAndWheelSize}`}
                  className="w-full h-full object-contain"
                />
                <div className="absolute top-3 left-3 pill-thin-glass px-3.5 py-1 text-xs font-bold text-[#09090B]">
                  BEFORE RESTORATION
                </div>
              </div>
              <div className="relative bg-white/90 rounded-[22px] border border-[#C8A24A] aspect-square overflow-hidden">
                <img
                  src={lightboxEntry.afterPhotoDataUrl}
                  alt={`After restoration full view: ${lightboxEntry.carModelAndWheelSize}`}
                  className="w-full h-full object-contain"
                />
                <div className="absolute top-3 left-3 bg-[#09090B] text-white rounded-full px-3.5 py-1 text-xs font-bold">
                  AFTER RESTORATION
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
