import React, { useState } from 'react';
import {
  Star,
  MessageSquarePlus,
  Trash2,
  X,
  Camera,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { ReviewEntry } from '../types';
import { calculateReviewStats } from '../utils/wheelLogic';
import { compressImageFile } from '../utils/storage';

interface CustomerReviewsSectionProps {
  reviews: ReviewEntry[];
  onAddReview: (review: ReviewEntry) => Promise<void> | void;
  onDeleteReview: (id: string) => Promise<void> | void;
  onToggleVerifyReview: (id: string, forceState?: boolean) => Promise<void> | void;
  isOwnerMode: boolean;
}

export const CustomerReviewsSection: React.FC<CustomerReviewsSectionProps> = ({
  reviews,
  onAddReview,
  onDeleteReview,
  onToggleVerifyReview,
  isOwnerMode,
}) => {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [carOrAlloyModel, setCarOrAlloyModel] = useState('');
  const [rating, setRating] = useState<number>(5);
  const [reviewText, setReviewText] = useState('');
  const [wheelPhotoDataUrl, setWheelPhotoDataUrl] = useState<string | undefined>(undefined);
  const [isCompressingPhoto, setIsCompressingPhoto] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [expandedPhotoReview, setExpandedPhotoReview] = useState<ReviewEntry | null>(null);

  const stats = calculateReviewStats(reviews);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    setIsCompressingPhoto(true);
    try {
      const compressed = await compressImageFile(file, 1000, 0.82);
      setWheelPhotoDataUrl(compressed);
    } catch {
      setFormError('Could not process wheel photo. Please select a valid image file.');
    } finally {
      setIsCompressingPhoto(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim()) {
      setFormError('Please enter your name.');
      return;
    }
    if (!carOrAlloyModel.trim()) {
      setFormError('Please enter your Car or Alloy Wheel Model.');
      return;
    }
    if (!reviewText.trim() || reviewText.trim().length < 5) {
      setFormError('Please write a brief review about the restoration work.');
      return;
    }

    const newReview: ReviewEntry = {
      id: `rev_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      customerName: customerName.trim(),
      carOrAlloyModel: carOrAlloyModel.trim(),
      rating: Math.max(1, Math.min(5, rating)),
      reviewText: reviewText.trim(),
      wheelPhotoDataUrl,
      createdAt: new Date().toISOString().split('T')[0],
      verified: false,
    };

    setIsSubmitting(true);
    setFormError(null);
    try {
      await onAddReview(newReview);
      setCustomerName('');
      setCarOrAlloyModel('');
      setRating(5);
      setReviewText('');
      setWheelPhotoDataUrl(undefined);
      setFormError(null);
      setIsFormOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Failed to submit review to database.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      id="reviews"
      className="relative py-16 sm:py-24"
    >
      <div className="max-w-[1400px] mx-auto px-4 sm:px-8">
        {/* In Customer Reviews stage, the 3D wheel returns to the right side; float the curvy glass slab on the left 65% */}
        <div className="lg:w-[65%] liquid-glass-slab rounded-[28px] md:rounded-[36px] p-6 sm:p-10">
          {/* Section Header + Live Rating Summary */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-8 pb-6 border-b border-black/10">
            <div>
              <div className="pill-thin-glass px-4 py-1.5 text-[10px] sm:text-[11px] font-bold inline-flex items-center mb-3">
                100% Customer-Submitted Feedback
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-obsidian-chrome mb-2">
                Customer Reviews
              </h2>
              <p className="text-sm text-[#27272A] max-w-[52ch]">
                Direct feedback and finished alloy wheel photos submitted by vehicle owners after restoration.
              </p>
            </div>

            <div className="flex items-center gap-4 liquid-glass-card rounded-full px-5 py-3 shrink-0">
              <div>
                <div
                  data-testid="reviews-average-rating"
                  className="font-display text-2xl font-extrabold tabular-nums"
                >
                  <span className="text-satin-gold">{stats.formattedAverage}</span>{' '}
                  <span className="text-xs font-semibold text-[#52525B]">/ 5.0</span>
                </div>
                <div
                  data-testid="reviews-total-count"
                  className="text-xs font-semibold text-[#52525B] tabular-nums"
                >
                  {stats.totalCount} {stats.totalCount === 1 ? 'Customer Review' : 'Customer Reviews'}
                </div>
              </div>
              <div className="flex items-center gap-0.5">
                {[1, 2, 3, 4, 5].map((starNum) => (
                  <Star
                    key={starNum}
                    className={`w-4 h-4 ${
                      stats.totalCount > 0 && starNum <= Math.round(stats.averageRating)
                        ? 'fill-[#C8A24A] text-[#C8A24A]'
                        : 'text-black/15'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Action Bar */}
          <div className="mb-8 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setIsFormOpen((prev) => !prev);
              }}
              aria-expanded={isFormOpen}
              className="btn-obsidian-pill px-5 py-3 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <MessageSquarePlus className="w-4 h-4 text-[#C8A24A]" />
              <span>{isFormOpen ? 'Close Review Form' : 'Write a Review'}</span>
            </button>
          </div>

          {/* Inline Write a Review Form */}
          {isFormOpen && (
            <form
              onSubmit={handleSubmitReview}
              className="liquid-glass-card rounded-[24px] md:rounded-[28px] p-6 mb-8 space-y-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-black/10">
                <h3 className="font-display text-lg font-bold text-obsidian-chrome">
                  Submit Your Restoration Review
                </h3>
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  aria-label="Close review form"
                  className="p-1.5 rounded-full text-[#52525B] hover:text-[#09090B] bg-white/70 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* 1-to-5 Star Rating Selector */}
              <div>
                <span className="block text-xs font-bold text-[#09090B] mb-2">
                  Your Rating (1 to 5 Stars) *
                </span>
                <div
                  role="radiogroup"
                  aria-label="Star Rating"
                  className="flex items-center gap-2"
                >
                  {[1, 2, 3, 4, 5].map((starValue) => {
                    const active = starValue <= rating;
                    return (
                      <button
                        key={starValue}
                        type="button"
                        role="radio"
                        aria-checked={rating === starValue}
                        aria-label={`Rate ${starValue} out of 5 stars`}
                        onClick={() => setRating(starValue)}
                        className={`px-3.5 py-2 rounded-full border flex items-center gap-1.5 text-xs font-bold transition-all cursor-pointer ${
                          active
                            ? 'bg-[#09090B] border-[#09090B] text-white shadow-sm'
                            : 'bg-white/70 border-white/90 text-[#52525B]'
                        }`}
                      >
                        <Star
                          className={`w-4 h-4 ${
                            active ? 'fill-[#C8A24A] text-[#C8A24A]' : 'text-black/20'
                          }`}
                        />
                        <span className="tabular-nums">{starValue}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="review-customer-name"
                    className="block text-xs font-bold text-[#09090B] mb-1.5"
                  >
                    Customer Name *
                  </label>
                  <input
                    id="review-customer-name"
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Vikramaditya Rao"
                    className="w-full px-4 py-2.5 rounded-2xl text-sm liquid-glass-input placeholder-[#52525B]/60"
                  />
                </div>

                <div>
                  <label
                    htmlFor="review-car-model"
                    className="block text-xs font-bold text-[#09090B] mb-1.5"
                  >
                    Car / Alloy Model *
                  </label>
                  <input
                    id="review-car-model"
                    type="text"
                    value={carOrAlloyModel}
                    onChange={(e) => setCarOrAlloyModel(e.target.value)}
                    placeholder='e.g. Audi S5 — 19" Diamond Cut'
                    className="w-full px-4 py-2.5 rounded-2xl text-sm liquid-glass-input placeholder-[#52525B]/60"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="review-text"
                  className="block text-xs font-bold text-[#09090B] mb-1.5"
                >
                  Detailed Review *
                </label>
                <textarea
                  id="review-text"
                  rows={3}
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  placeholder="Share your experience with the finish quality, balance truing, and turnaround time..."
                  className="w-full px-4 py-2.5 rounded-2xl text-sm liquid-glass-input placeholder-[#52525B]/60"
                />
              </div>

              <div className="bg-white/75 rounded-2xl border border-white/90 p-4">
                <label
                  htmlFor="review-wheel-photo"
                  className="flex items-center gap-2 text-xs font-bold text-[#09090B] mb-2"
                >
                  <Camera className="w-4 h-4 text-[#B8860B]" />
                  <span>Upload Finished Alloy Wheel Photo (Optional / Encouraged)</span>
                </label>
                <input
                  id="review-wheel-photo"
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="block w-full text-xs text-[#52525B] file:mr-3 file:py-1.5 file:px-3.5 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-[#09090B] file:text-white hover:file:bg-[#27272A] cursor-pointer"
                />
                {isCompressingPhoto && (
                  <p className="text-xs text-[#B8860B] font-semibold mt-2">Compressing photo...</p>
                )}
                {wheelPhotoDataUrl && (
                  <div className="mt-3 w-28 h-28 rounded-2xl border border-[#C8A24A] overflow-hidden">
                    <img
                      src={wheelPhotoDataUrl}
                      alt="Uploaded alloy wheel preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
              </div>

              {formError && (
                <div
                  role="alert"
                  className="p-3 rounded-2xl text-xs font-semibold text-red-700 bg-red-50 border border-red-200"
                >
                  {formError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="btn-glass-pill px-4 py-2.5 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn-obsidian-pill px-6 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {isSubmitting ? 'Submitting...' : 'Submit Review'}
                </button>
              </div>
            </form>
          )}

          {/* Reviews List or Clean Empty State */}
          {reviews.length === 0 ? (
            <div
              data-testid="reviews-empty-state"
              className="liquid-glass-card rounded-[24px] md:rounded-[28px] p-8 sm:p-10"
            >
              <h3 className="font-display text-lg font-bold text-obsidian-chrome mb-1.5">
                Be the First to Review Alloy Wheel Works
              </h3>
              <p className="text-sm text-[#52525B] leading-relaxed mb-5 max-w-[54ch]">
                We display only real customer-submitted reviews—never third-party widgets or pre-filled testimonials. Had your alloys restored with us? Share your rating and finished wheel photo above.
              </p>
              {!isFormOpen && (
                <button
                  type="button"
                  onClick={() => setIsFormOpen(true)}
                  className="btn-glass-pill px-5 py-2.5 text-xs font-semibold cursor-pointer"
                >
                  Write the First Review
                </button>
              )}
            </div>
          ) : (
            <div data-testid="reviews-list" className="space-y-4">
              {reviews.map((rev) => (
                <article
                  key={rev.id}
                  className="liquid-glass-card liquid-glass-interactive rounded-[24px] md:rounded-[28px] p-6 flex flex-col sm:flex-row items-start justify-between gap-5"
                >
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-3 mb-2.5">
                      <div
                        className="flex items-center gap-0.5"
                        aria-label={`${rev.rating} out of 5 stars`}
                      >
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            className={`w-3.5 h-3.5 ${
                              n <= rev.rating
                                ? 'fill-[#C8A24A] text-[#C8A24A]'
                                : 'text-black/15'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-xs text-[#52525B] font-medium tabular-nums">
                        {rev.createdAt}
                      </span>

                      {rev.verified ? (
                        <span
                          data-testid={`review-verified-badge-${rev.id}`}
                          className="pill-thin-glass px-3 py-0.5 text-[10px] font-bold inline-flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3 h-3 text-[#B8860B]" />
                          <span>Verified Review</span>
                        </span>
                      ) : (
                        <span className="text-[11px] text-[#52525B] font-medium inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 text-[#52525B]/70" />
                          <span>Pending Owner Verification</span>
                        </span>
                      )}
                    </div>

                    <h3 className="font-display text-base font-bold">
                      <span className="text-obsidian-chrome">{rev.customerName}</span>
                      <span className="text-[#52525B] font-normal"> · </span>
                      <span className="pill-thin-glass px-3 py-0.5 text-[10px] font-bold align-middle">
                        {rev.carOrAlloyModel}
                      </span>
                    </h3>

                    <p className="text-sm text-[#27272A] leading-relaxed mt-2.5">
                      {rev.reviewText}
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    {rev.wheelPhotoDataUrl && (
                      <button
                        type="button"
                        onClick={() => setExpandedPhotoReview(rev)}
                        aria-label={`View full-size restored wheel photo by ${rev.customerName}`}
                        className="w-20 h-20 rounded-2xl border border-white/90 hover:border-[#C8A24A] overflow-hidden bg-white/80 shadow-sm shrink-0 cursor-pointer"
                      >
                        <img
                          src={rev.wheelPhotoDataUrl}
                          alt={`Restored alloy wheel by ${rev.customerName}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    )}

                    {isOwnerMode && (
                      <div className="flex flex-col sm:flex-row items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onToggleVerifyReview(rev.id)}
                          aria-label={
                            rev.verified
                              ? `Unverify review by ${rev.customerName}`
                              : `Verify review by ${rev.customerName}`
                          }
                          className={`px-3.5 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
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
                          aria-label={`Delete review by ${rev.customerName}`}
                          className="p-2 rounded-full text-red-600 hover:text-white bg-red-50 hover:bg-red-600 border border-red-200 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Full-Size Restored Alloy Photo Lightbox */}
      {expandedPhotoReview && expandedPhotoReview.wheelPhotoDataUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Restored alloy wheel photo by ${expandedPhotoReview.customerName}`}
          className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div className="liquid-glass-slab rounded-[28px] md:rounded-[36px] max-w-2xl w-full p-6 bg-white/85">
            <div className="flex items-center justify-between gap-4 pb-3 mb-4 border-b border-black/10">
              <div>
                <h3 className="font-display text-lg font-bold text-obsidian-chrome">
                  {expandedPhotoReview.carOrAlloyModel}
                </h3>
                <p className="text-xs text-[#52525B]">
                  Reviewed by {expandedPhotoReview.customerName} on {expandedPhotoReview.createdAt}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExpandedPhotoReview(null)}
                aria-label="Close photo lightbox"
                className="p-2 rounded-full text-[#52525B] hover:text-[#09090B] bg-white/80 border border-black/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="aspect-square rounded-[22px] bg-white/90 border border-black/10 overflow-hidden">
              <img
                src={expandedPhotoReview.wheelPhotoDataUrl}
                alt={`Restored alloy wheel by ${expandedPhotoReview.customerName}`}
                className="w-full h-full object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
