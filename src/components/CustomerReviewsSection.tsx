import React, { useState, useMemo, useEffect } from 'react';
import { Star, MessageSquarePlus, MapPin, Check, X } from 'lucide-react';

export interface CustomerReview {
  id: string;
  customerName: string;
  location: string;
  vehicleOrService: string;
  rating: number;
  comment: string;
  dateLabel: string;
  verifiedLabel: string;
}

const STORAGE_KEY = 'max_executive_customer_reviews';

const INITIAL_PICHELIN_REVIEWS: CustomerReview[] = [
  {
    id: 'rev-pichelin-1',
    customerName: 'Kerwin Henderson',
    location: 'Pichelin, Dominica',
    vehicleOrService: 'Toyota Hilux 4x4 · 265/65 R17 A/T',
    rating: 5,
    comment:
      'Picked up a matched pair of pressure-tested Bridgestone All-Terrain tyres at Maranatha Square. Tread depth was measured right beside the bay and the wet grip climbing Pichelin Hill in heavy rain is rock solid.',
    dateLabel: '2 days ago',
    verifiedLabel: 'Verified Fitment',
  },
  {
    id: 'rev-pichelin-2',
    customerName: 'Mervin Baptist',
    location: 'Grand Bay – Pichelin Route',
    vehicleOrService: 'Toyota HiAce Minibus · 4x Commercial Tyres',
    rating: 5,
    comment:
      'Running daily commuter trips between Grand Bay and Roseau puts serious wear on tyres. Had four 8-ply Hankooks mounted with fresh valve stems in under 35 minutes—zero vibration on the highway.',
    dateLabel: 'Last week',
    verifiedLabel: 'Verified Commercial Fleet',
  },
  {
    id: 'rev-pichelin-3',
    customerName: 'Shermine Pierre',
    location: 'Pichelin / Soufrière',
    vehicleOrService: 'Suzuki Vitara · Roadside SOS & Patch',
    rating: 5,
    comment:
      'Caught a sharp stone puncture coming down Bellevue Chopin after work. Called the Pichelin workshop line and their technician reached me quickly with a proper vulcanized repair so I made it home safely.',
    dateLabel: '2 weeks ago',
    verifiedLabel: 'Verified SOS Rescue',
  },
  {
    id: 'rev-pichelin-4',
    customerName: 'Devon Alexander',
    location: 'Bellevue Chopin, Pichelin Area',
    vehicleOrService: 'Nissan Frontier · Mounting & Balancing',
    rating: 4,
    comment:
      'Honest pricing in EC$ with zero hidden shop fees. I rolled in right after opening at 8:00 AM and the pneumatic changer bay had both front tyres balanced and torqued before my morning deliveries.',
    dateLabel: '3 weeks ago',
    verifiedLabel: 'Verified Customer',
  },
];

const RATING_LABELS: Record<number, string> = {
  1: 'Poor',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Excellent',
};

const PICHELIN_LOCATIONS = [
  'Pichelin, Dominica',
  'Maranatha Square, Pichelin',
  'Grand Bay, Dominica',
  'Bellevue Chopin, Dominica',
  'Soufrière / Scotts Head',
  'Roseau, Dominica',
];

export const CustomerReviewsSection: React.FC = () => {
  const [reviews, setReviews] = useState<CustomerReview[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      // Fallback to default local Pichelin reviews
    }
    return INITIAL_PICHELIN_REVIEWS;
  });

  const [filterRating, setFilterRating] = useState<number | 'all'>('all');
  const [isFormOpen, setIsFormOpen] = useState(false);

  // Submission Form State
  const [customerName, setCustomerName] = useState('');
  const [location, setLocation] = useState('Pichelin, Dominica');
  const [vehicleOrService, setVehicleOrService] = useState('');
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [comment, setComment] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedNotice, setSubmittedNotice] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(reviews));
    } catch {
      // Ignore storage quota issues
    }
  }, [reviews]);

  const { averageRating, totalCount, ratingCounts } = useMemo(() => {
    const counts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    let sum = 0;
    reviews.forEach((r) => {
      const clamped = Math.min(5, Math.max(1, Math.round(r.rating)));
      counts[clamped] = (counts[clamped] || 0) + 1;
      sum += r.rating;
    });
    const avg = reviews.length > 0 ? sum / reviews.length : 0;
    return {
      averageRating: avg.toFixed(1),
      totalCount: reviews.length,
      ratingCounts: counts,
    };
  }, [reviews]);

  const displayedReviews = useMemo(() => {
    if (filterRating === 'all') return reviews;
    return reviews.filter((r) => Math.round(r.rating) === filterRating);
  }, [reviews, filterRating]);

  const handleSubmitReview = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = customerName.trim();
    const trimmedComment = comment.trim();

    if (!trimmedName) {
      setFormError('Please enter your name.');
      return;
    }
    if (rating < 1 || rating > 5) {
      setFormError('Please select a star rating between 1 and 5.');
      return;
    }
    if (trimmedComment.length < 10) {
      setFormError('Please share a brief comment about your tyre or workshop experience (at least 10 characters).');
      return;
    }

    const newReview: CustomerReview = {
      id: `rev-${Date.now()}`,
      customerName: trimmedName,
      location: location.trim() || 'Pichelin, Dominica',
      vehicleOrService: vehicleOrService.trim() || 'Workshop Tyre Service',
      rating,
      comment: trimmedComment,
      dateLabel: 'Just now',
      verifiedLabel: 'Pichelin Customer',
    };

    setReviews((prev) => [newReview, ...prev]);
    setFilterRating('all');
    setCustomerName('');
    setLocation('Pichelin, Dominica');
    setVehicleOrService('');
    setRating(5);
    setHoverRating(0);
    setComment('');
    setFormError(null);
    setIsFormOpen(false);
    setSubmittedNotice(true);
    setTimeout(() => setSubmittedNotice(false), 4500);
  };

  const activeStarValue = hoverRating || rating;

  return (
    <section
      id="customer-reviews-section"
      aria-labelledby="customer-reviews-heading"
      className="bg-slate-900 text-slate-100 rounded-2xl border border-slate-800 p-6 sm:p-10 space-y-8"
    >
      {/* Top Header & Submit Review CTA */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-slate-800">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-semibold tracking-wide text-[#0984E3]">
            Maranatha Square · Local Pichelin Driver Feedback
          </p>
          <h2
            id="customer-reviews-heading"
            className="text-2xl sm:text-3xl font-bold text-white tracking-tight text-balance"
          >
            Trusted Across Pichelin &amp; Southern Dominica
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Real feedback from commuters, agricultural pickups, and bus operators who fit their tyres at our Pichelin workshop.
          </p>
        </div>

        <button
          type="button"
          id="btn-open-review-form"
          data-testid="btn-open-review-form"
          onClick={() => {
            setIsFormOpen((prev) => !prev);
            setFormError(null);
          }}
          className="inline-flex items-center justify-center gap-2 bg-[#0984E3] hover:bg-[#0873c4] text-white font-semibold text-sm px-5 py-2.5 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0984E3]"
        >
          <MessageSquarePlus className="w-4 h-4" />
          <span>{isFormOpen ? 'Close Review Form' : 'Submit a Review'}</span>
        </button>
      </div>

      {/* Submission Confirmation */}
      {submittedNotice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 bg-emerald-950/60 border border-emerald-700/60 text-emerald-200 px-4 py-3 rounded-xl text-sm"
        >
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Thank you for sharing your review with drivers in Pichelin.</span>
          </div>
          <button
            type="button"
            onClick={() => setSubmittedNotice(false)}
            className="text-emerald-300 hover:text-white p-1 cursor-pointer"
            aria-label="Dismiss confirmation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* New Review Submission Form */}
      {isFormOpen && (
        <form
          id="customer-review-form"
          data-testid="customer-review-form"
          onSubmit={handleSubmitReview}
          className="bg-slate-950/80 border border-slate-800 rounded-xl p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white">Share Your Pichelin Workshop Experience</h3>
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="text-slate-400 hover:text-white p-1.5 rounded-lg transition-colors cursor-pointer"
              aria-label="Close review form"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Interactive Star Rating Selector */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-300">
              Your Star Rating
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <div
                className="inline-flex items-center gap-1"
                role="radiogroup"
                aria-label="Select star rating from 1 to 5"
                onMouseLeave={() => setHoverRating(0)}
              >
                {[1, 2, 3, 4, 5].map((starValue) => {
                  const isFilled = starValue <= activeStarValue;
                  return (
                    <button
                      key={starValue}
                      type="button"
                      role="radio"
                      aria-checked={rating === starValue}
                      aria-label={`${starValue} ${starValue === 1 ? 'star' : 'stars'}`}
                      data-testid={`review-star-input-${starValue}`}
                      onMouseEnter={() => setHoverRating(starValue)}
                      onClick={() => setRating(starValue)}
                      className="p-1.5 rounded-lg transition-transform hover:scale-110 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0984E3]"
                    >
                      <Star
                        className={`w-6 h-6 transition-colors ${
                          isFilled
                            ? 'text-amber-400 fill-amber-400'
                            : 'text-slate-600'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
              <span className="text-xs font-semibold text-amber-300 tabular-nums">
                {activeStarValue} / 5 · {RATING_LABELS[activeStarValue]}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="review-customer-name" className="block text-xs font-semibold text-slate-300">
                Your Name
              </label>
              <input
                id="review-customer-name"
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g. Nigel Charles"
                required
                className="w-full px-3.5 py-2.5 text-sm bg-slate-900 border border-slate-700 rounded-lg text-white placeholder:text-slate-500 focus:border-[#0984E3] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="review-customer-location" className="block text-xs font-semibold text-slate-300">
                Community / Parish
              </label>
              <select
                id="review-customer-location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-900 border border-slate-700 rounded-lg text-white focus:border-[#0984E3] focus:outline-none"
              >
                {PICHELIN_LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="review-vehicle-service" className="block text-xs font-semibold text-slate-300">
                Vehicle or Service (Optional)
              </label>
              <input
                id="review-vehicle-service"
                type="text"
                value={vehicleOrService}
                onChange={(e) => setVehicleOrService(e.target.value)}
                placeholder="e.g. Toyota RAV4 · New Tyres"
                className="w-full px-3.5 py-2.5 text-sm bg-slate-900 border border-slate-700 rounded-lg text-white placeholder:text-slate-500 focus:border-[#0984E3] focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="review-comment" className="block text-xs font-semibold text-slate-300">
              Review Details
            </label>
            <textarea
              id="review-comment"
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Tell other local drivers about the tyre quality, fitting speed, or roadside rescue service..."
              required
              className="w-full px-3.5 py-2.5 text-sm bg-slate-900 border border-slate-700 rounded-lg text-white placeholder:text-slate-500 focus:border-[#0984E3] focus:outline-none resize-y"
            />
          </div>

          {formError && (
            <p role="alert" className="text-xs font-medium text-red-400">
              {formError}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white bg-slate-900 border border-slate-700 rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              id="btn-submit-review"
              data-testid="btn-submit-review"
              className="px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-[#0984E3] hover:bg-[#0873c4] rounded-lg transition-colors cursor-pointer"
            >
              Post Review
            </button>
          </div>
        </form>
      )}

      {/* Rating Summary + Filter Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Aggregate Score */}
        <div className="lg:col-span-4 flex items-center gap-5">
          <div>
            <div
              data-testid="reviews-average-score"
              className="text-4xl font-black text-white tabular-nums tracking-tight"
            >
              {averageRating}
            </div>
            <div className="flex items-center gap-1 mt-1" aria-label={`Average rating ${averageRating} out of 5 stars`}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Star
                  key={n}
                  className={`w-4 h-4 ${
                    n <= Math.round(Number(averageRating))
                      ? 'text-amber-400 fill-amber-400'
                      : 'text-slate-700'
                  }`}
                />
              ))}
            </div>
            <p className="text-xs text-slate-400 mt-1.5 tabular-nums">
              Based on {totalCount} local {totalCount === 1 ? 'review' : 'reviews'}
            </p>
          </div>
        </div>

        {/* Interactive Star Distribution & Filter */}
        <div className="lg:col-span-8 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5">
            {[5, 4, 3, 2, 1].map((stars) => {
              const count = ratingCounts[stars] || 0;
              const pct = totalCount > 0 ? Math.round((count / totalCount) * 100) : 0;
              return (
                <button
                  key={stars}
                  type="button"
                  onClick={() => setFilterRating((prev) => (prev === stars ? 'all' : stars))}
                  className={`flex items-center gap-2.5 text-xs py-1 px-2 rounded-lg transition-colors cursor-pointer ${
                    filterRating === stars
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-300 hover:bg-slate-800/50'
                  }`}
                >
                  <span className="w-10 text-left font-medium tabular-nums shrink-0">
                    {stars} star{stars === 1 ? '' : 's'}
                  </span>
                  <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-amber-400 rounded-full transition-all duration-200"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-8 text-right text-slate-400 tabular-nums shrink-0">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => setFilterRating('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                filterRating === 'all'
                  ? 'bg-[#0984E3] text-white'
                  : 'bg-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              All Ratings ({totalCount})
            </button>
            {[5, 4, 3].map((stars) => (
              <button
                key={`filter-${stars}`}
                type="button"
                onClick={() => setFilterRating((prev) => (prev === stars ? 'all' : stars))}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
                  filterRating === stars
                    ? 'bg-[#0984E3] text-white'
                    : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                {stars} Stars ({ratingCounts[stars] || 0})
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Reviews Grid */}
      {displayedReviews.length === 0 ? (
        <div className="py-10 text-center border border-slate-800 rounded-xl bg-slate-950/40 space-y-2">
          <p className="text-sm text-slate-300">
            No {filterRating}-star reviews yet.
          </p>
          <button
            type="button"
            onClick={() => setFilterRating('all')}
            className="text-xs font-semibold text-[#0984E3] hover:underline cursor-pointer"
          >
            Show all customer reviews
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {displayedReviews.map((review) => (
            <article
              key={review.id}
              data-testid={`customer-review-card-${review.id}`}
              className="bg-slate-950/60 border border-slate-800 rounded-xl p-6 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div
                    className="flex items-center gap-0.5"
                    aria-label={`Rated ${review.rating} out of 5 stars`}
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        className={`w-4 h-4 ${
                          n <= review.rating
                            ? 'text-amber-400 fill-amber-400'
                            : 'text-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-xs text-slate-400 tabular-nums">
                    {review.dateLabel}
                  </span>
                </div>

                <p className="text-sm text-slate-200 leading-relaxed">
                  &ldquo;{review.comment}&rdquo;
                </p>
              </div>

              <div className="pt-4 border-t border-slate-800/80 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-semibold text-white">
                  <span>{review.customerName}</span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className="text-xs font-medium text-emerald-400">
                    {review.verifiedLabel}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1 text-slate-300">
                    <MapPin className="w-3 h-3 text-[#0984E3]" />
                    {review.location}
                  </span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span>{review.vehicleOrService}</span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
};
