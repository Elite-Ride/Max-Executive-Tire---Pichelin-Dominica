import React, { useState, useMemo } from 'react';
import {
  Compass,
  Car,
  Truck,
  Mountain,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  RotateCcw,
  Check,
  Eye,
  Plus,
  Gauge,
} from 'lucide-react';
import { Tyre, TyreCategory, TyreCondition } from '../types';

export interface InteractiveFittingGuideProps {
  tyres?: Tyre[];
  onSelectCategory?: (category: TyreCategory, condition?: TyreCondition | 'all') => void;
  onSelectTyre?: (tyre: Tyre) => void;
  onAddToCart?: (tyre: Tyre) => void;
}

type VehicleOptionId = 'compact' | 'suv' | 'pickup' | 'minibus' | 'truck';
type TerrainOptionId = 'highway' | 'mountain_wet' | 'offroad_farm' | 'commercial_route';
type PriorityOptionId = 'comfort_economy' | 'wet_pothole' | 'heavy_load' | 'budget_value';
type ConditionPrefId = 'all' | 'new' | 'used';

interface QuizAnswers {
  vehicle: VehicleOptionId | null;
  terrain: TerrainOptionId | null;
  priority: PriorityOptionId | null;
  condition: ConditionPrefId | null;
}

interface CategoryRecommendation {
  category: TyreCategory;
  matchScore: number;
  reason: string;
  idealPsi: string;
  recommendedPly: string;
}

const STEPS = [
  {
    id: 'vehicle',
    question: 'What is your vehicle type?',
    helper: 'Select the vehicle you are fitting tyres for at Maranatha Square.',
    options: [
      {
        id: 'compact' as VehicleOptionId,
        title: 'Sedan, Compact or Hatchback',
        detail: 'Toyota Vitz, Yaris, Corolla, Axio, Suzuki Swift',
      },
      {
        id: 'suv' as VehicleOptionId,
        title: 'SUV, Crossover or 4x4',
        detail: 'Toyota RAV4, Honda CR-V, Suzuki Grand Vitara, Nissan X-Trail',
      },
      {
        id: 'pickup' as VehicleOptionId,
        title: '4x4 Pickup or Utility Truck',
        detail: 'Toyota Hilux, Nissan Frontier / Navara, Isuzu D-Max',
      },
      {
        id: 'minibus' as VehicleOptionId,
        title: 'Commuter Minibus or Delivery Van',
        detail: 'Toyota HiAce, Nissan Caravan / NV350',
      },
      {
        id: 'truck' as VehicleOptionId,
        title: 'Heavy Cargo Truck or Coach Bus',
        detail: 'Mitsubishi Canter, Isuzu N-Series, Heavy Dump / Freight',
      },
    ],
  },
  {
    id: 'terrain',
    question: 'Where do you primarily drive?',
    helper: 'Dominica road gradients and rainfall directly impact tread compound and sidewall strength.',
    options: [
      {
        id: 'highway' as TerrainOptionId,
        title: 'Coastal Highways & Town Streets',
        detail: 'Roseau, Portsmouth, and smoother coastal tarmac stretches',
      },
      {
        id: 'mountain_wet' as TerrainOptionId,
        title: 'Steep Mountain Hills & Heavy Rain',
        detail: 'Pichelin Hill, Bellevue Chopin, Laudat, and wet hairpins',
      },
      {
        id: 'offroad_farm' as TerrainOptionId,
        title: 'Unpaved Farm Tracks, Mud & Gravel',
        detail: 'Agricultural estates, unpaved feeder roads, rocky inclines',
      },
      {
        id: 'commercial_route' as TerrainOptionId,
        title: 'Daily Passenger or Freight Routes',
        detail: 'High-mileage Grand Bay – Roseau runs and heavy stops',
      },
    ],
  },
  {
    id: 'priority',
    question: 'What matters most for this tyre set?',
    helper: 'We match load rating, sidewall reinforcement, and tread profile to your daily workload.',
    options: [
      {
        id: 'wet_pothole' as PriorityOptionId,
        title: 'Wet Braking & Pothole Resistance',
        detail: 'Extra Load (XL) sidewalls and deep water-clearing channels',
      },
      {
        id: 'heavy_load' as PriorityOptionId,
        title: 'Heavy Payload & High Mileage',
        detail: '6-Ply to 20-Ply casings built to resist heat and heavy loads',
      },
      {
        id: 'comfort_economy' as PriorityOptionId,
        title: 'Quiet Ride & Fuel Efficiency',
        detail: 'Low rolling resistance highway tread for smooth daily driving',
      },
      {
        id: 'budget_value' as PriorityOptionId,
        title: 'Best Value on Reliable Tread',
        detail: 'Maximize remaining mileage per EC$ spent',
      },
    ],
  },
  {
    id: 'condition',
    question: 'Do you prefer Brand New or Tested Used tyres?',
    helper: 'All used tyres at our Pichelin bay are pressure-tested and graded for tread depth.',
    options: [
      {
        id: 'all' as ConditionPrefId,
        title: 'Show Best Matches (New & Used)',
        detail: 'Compare both brand new stock and tested used deals side by side',
      },
      {
        id: 'new' as ConditionPrefId,
        title: 'Brand New Tyres Only',
        detail: 'Full factory tread depth with manufacturer warranty',
      },
      {
        id: 'used' as ConditionPrefId,
        title: 'Tested Pre-Owned (EC$ 125 – 160)',
        detail: '80%+ tread Grade-A inspected tyres at value workshop pricing',
      },
    ],
  },
];

function computeRecommendations(answers: QuizAnswers): CategoryRecommendation[] {
  const scores: Record<TyreCategory, number> = {
    'Passenger & Hatchback': 0,
    'SUV, Crossover & 4x4': 0,
    'All-Terrain (A/T)': 0,
    'Mud-Terrain (M/T)': 0,
    'Commercial Van & Minibus': 0,
    'Heavy Duty Pickup & Truck': 0,
  };

  // Weight vehicle type
  if (answers.vehicle === 'compact') {
    scores['Passenger & Hatchback'] += 60;
    scores['SUV, Crossover & 4x4'] += 10;
  } else if (answers.vehicle === 'suv') {
    scores['SUV, Crossover & 4x4'] += 50;
    scores['All-Terrain (A/T)'] += 30;
  } else if (answers.vehicle === 'pickup') {
    scores['All-Terrain (A/T)'] += 45;
    scores['Heavy Duty Pickup & Truck'] += 35;
    scores['Mud-Terrain (M/T)'] += 25;
  } else if (answers.vehicle === 'minibus') {
    scores['Commercial Van & Minibus'] += 65;
    scores['Heavy Duty Pickup & Truck'] += 15;
  } else if (answers.vehicle === 'truck') {
    scores['Heavy Duty Pickup & Truck'] += 70;
    scores['Commercial Van & Minibus'] += 20;
  }

  // Weight terrain
  if (answers.terrain === 'highway') {
    scores['Passenger & Hatchback'] += 25;
    scores['SUV, Crossover & 4x4'] += 20;
  } else if (answers.terrain === 'mountain_wet') {
    scores['SUV, Crossover & 4x4'] += 25;
    scores['All-Terrain (A/T)'] += 30;
    scores['Passenger & Hatchback'] += 15;
    scores['Commercial Van & Minibus'] += 15;
  } else if (answers.terrain === 'offroad_farm') {
    scores['All-Terrain (A/T)'] += 35;
    scores['Mud-Terrain (M/T)'] += 45;
    scores['Heavy Duty Pickup & Truck'] += 20;
  } else if (answers.terrain === 'commercial_route') {
    scores['Commercial Van & Minibus'] += 35;
    scores['Heavy Duty Pickup & Truck'] += 30;
  }

  // Weight priority
  if (answers.priority === 'wet_pothole') {
    scores['All-Terrain (A/T)'] += 20;
    scores['SUV, Crossover & 4x4'] += 20;
    scores['Passenger & Hatchback'] += 15;
  } else if (answers.priority === 'heavy_load') {
    scores['Heavy Duty Pickup & Truck'] += 25;
    scores['Commercial Van & Minibus'] += 25;
    scores['All-Terrain (A/T)'] += 10;
  } else if (answers.priority === 'comfort_economy') {
    scores['Passenger & Hatchback'] += 25;
    scores['SUV, Crossover & 4x4'] += 20;
  } else if (answers.priority === 'budget_value') {
    scores['Passenger & Hatchback'] += 10;
    scores['SUV, Crossover & 4x4'] += 10;
    scores['Commercial Van & Minibus'] += 10;
  }

  const metadata: Record<
    TyreCategory,
    { reason: string; idealPsi: string; recommendedPly: string }
  > = {
    'Passenger & Hatchback': {
      reason:
        'Balanced wet-weather braking and smooth highway efficiency tailored for Dominica sedans and compact hatchbacks.',
      idealPsi: '32 – 35 PSI',
      recommendedPly: '4-Ply / Extra Load (XL)',
    },
    'SUV, Crossover & 4x4': {
      reason:
        'Reinforced shoulders and deep circumferential grooves for stable cornering on steep Pichelin climbs and coastal rain.',
      idealPsi: '35 – 38 PSI',
      recommendedPly: '4-Ply XL / 6-Ply',
    },
    'All-Terrain (A/T)': {
      reason:
        'Dual-purpose tread blocks bite into wet tarmac, broken road shoulders, and gravel estate tracks without excessive road noise.',
      idealPsi: '36 – 40 PSI',
      recommendedPly: '6-Ply to 10-Ply LT',
    },
    'Mud-Terrain (M/T)': {
      reason:
        'Aggressive self-cleaning lugs and armored sidewalls engineered for steep mud tracks, wet clay, and remote agricultural terrain.',
      idealPsi: '34 – 38 PSI',
      recommendedPly: '8-Ply / 10-Ply Armored',
    },
    'Commercial Van & Minibus': {
      reason:
        'High-load C-rated steel-belted casings built to handle continuous Grand Bay – Roseau commuter loads and frequent stops.',
      idealPsi: '48 – 58 PSI',
      recommendedPly: '8-Ply Commercial (C)',
    },
    'Heavy Duty Pickup & Truck': {
      reason:
        'Extreme-load multi-ply casings designed for freight haulers, dump trucks, heavy utility pickups, and coach fleets.',
      idealPsi: '55 – 95 PSI (per axle spec)',
      recommendedPly: '10-Ply to 22-Ply Heavy Duty',
    },
  };

  return (Object.entries(scores) as [TyreCategory, number][])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([category, rawScore], index) => ({
      category,
      matchScore: index === 0 ? Math.min(99, Math.max(88, rawScore)) : Math.min(91, Math.max(76, rawScore)),
      ...metadata[category],
    }));
}

export const InteractiveFittingGuide: React.FC<InteractiveFittingGuideProps> = ({
  tyres = [],
  onSelectCategory,
  onSelectTyre,
  onAddToCart,
}) => {
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [answers, setAnswers] = useState<QuizAnswers>({
    vehicle: null,
    terrain: null,
    priority: null,
    condition: null,
  });
  const [isComplete, setIsComplete] = useState<boolean>(false);

  const currentStep = STEPS[stepIndex];
  const progressPercent = isComplete ? 100 : Math.round(((stepIndex + 1) / STEPS.length) * 100);

  const recommendations = useMemo(() => computeRecommendations(answers), [answers]);

  const matchingSampleTyres = useMemo(() => {
    if (!isComplete || tyres.length === 0 || recommendations.length === 0) return [];
    const primaryCat = recommendations[0].category;
    const secondaryCat = recommendations[1]?.category;
    const condPref = answers.condition || 'all';

    const filterByCat = (cat: TyreCategory) =>
      tyres.filter(
        (t) =>
          t.category === cat &&
          t.stockCount > 0 &&
          (condPref === 'all' || t.condition === condPref)
      );

    let matches = filterByCat(primaryCat);
    if (matches.length < 3 && secondaryCat) {
      matches = [...matches, ...filterByCat(secondaryCat)];
    }
    if (matches.length === 0) {
      // Fallback without condition restriction if strict condition has 0 matches
      matches = tyres.filter((t) => (t.category === primaryCat || t.category === secondaryCat) && t.stockCount > 0);
    }

    return matches
      .sort((a, b) => b.dominicaMountainRating - a.dominicaMountainRating)
      .slice(0, 3);
  }, [isComplete, tyres, recommendations, answers.condition]);

  const handleSelectOption = (optionId: string) => {
    const key = currentStep.id as keyof QuizAnswers;
    const updated = { ...answers, [key]: optionId };
    setAnswers(updated);

    if (stepIndex < STEPS.length - 1) {
      setStepIndex((prev) => prev + 1);
    } else {
      setIsComplete(true);
    }
  };

  const handleReset = () => {
    setAnswers({ vehicle: null, terrain: null, priority: null, condition: null });
    setStepIndex(0);
    setIsComplete(false);
  };

  const renderVehicleIcon = (id: string) => {
    if (id === 'truck' || id === 'minibus' || id === 'pickup') {
      return <Truck className="w-4 h-4 text-[#0984E3] shrink-0" />;
    }
    if (id === 'mountain_wet' || id === 'offroad_farm') {
      return <Mountain className="w-4 h-4 text-[#0984E3] shrink-0" />;
    }
    if (id === 'wet_pothole' || id === 'heavy_load') {
      return <ShieldCheck className="w-4 h-4 text-[#0984E3] shrink-0" />;
    }
    return <Car className="w-4 h-4 text-[#0984E3] shrink-0" />;
  };

  return (
    <section
      id="interactive-fitting-guide"
      aria-labelledby="fitting-guide-heading"
      className="bg-slate-900 text-slate-100 rounded-2xl border border-slate-800 p-6 sm:p-10 space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-800">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-semibold tracking-wide text-[#0984E3] flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5" />
            <span>Maranatha Square Tyre Advisor</span>
          </p>
          <h2
            id="fitting-guide-heading"
            className="text-2xl sm:text-3xl font-bold text-white tracking-tight text-balance"
          >
            Interactive Tyre Fitting Guide
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Answer a few quick questions about your vehicle and Dominica driving routes to find the right tyre categories in stock.
          </p>
        </div>

        {(stepIndex > 0 || isComplete) && (
          <button
            type="button"
            id="fitting-guide-reset-btn"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:text-white bg-slate-950 border border-slate-800 hover:border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Start Over</span>
          </button>
        )}
      </div>

      {/* Progress Bar */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-400 tabular-nums">
          <span>
            {isComplete ? 'Recommendation Ready' : `Step ${stepIndex + 1} of ${STEPS.length}`}
          </span>
          <span>{progressPercent}%</span>
        </div>
        <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-[#0984E3] rounded-full transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Questionnaire View vs. Recommendation Results */}
      {!isComplete ? (
        <div className="space-y-5">
          <div className="space-y-1">
            <h3 className="text-lg sm:text-xl font-bold text-white">
              {currentStep.question}
            </h3>
            <p className="text-xs sm:text-sm text-slate-400">
              {currentStep.helper}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {currentStep.options.map((opt) => {
              const selectedVal = answers[currentStep.id as keyof QuizAnswers];
              const isSelected = selectedVal === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`fitting-guide-option-${opt.id}`}
                  onClick={() => handleSelectOption(opt.id)}
                  className={`text-left p-4 rounded-xl border transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                    isSelected
                      ? 'bg-[#0984E3]/15 border-[#0984E3] text-white'
                      : 'bg-slate-950/60 border-slate-800 hover:border-slate-600 text-slate-200'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 font-semibold text-sm text-white">
                      {renderVehicleIcon(opt.id)}
                      <span>{opt.title}</span>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      {opt.detail}
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                </button>
              );
            })}
          </div>

          {/* Step Navigation Footer */}
          {stepIndex > 0 && (
            <div className="pt-2 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white bg-slate-950 border border-slate-800 rounded-lg transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Previous Question</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div id="fitting-guide-results" data-testid="fitting-guide-results" className="space-y-6">
          {/* Primary & Secondary Category Recommendations */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {recommendations.map((rec, idx) => {
              const isPrimary = idx === 0;
              const categoryCount = tyres.filter(
                (t) =>
                  t.category === rec.category &&
                  (answers.condition === 'all' || !answers.condition || t.condition === answers.condition)
              ).length;

              return (
                <div
                  key={rec.category}
                  data-testid={`recommended-category-${idx}`}
                  className={`rounded-xl p-5 border flex flex-col justify-between space-y-4 ${
                    isPrimary
                      ? 'bg-slate-950 border-[#0984E3]/70'
                      : 'bg-slate-950/60 border-slate-800'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className={isPrimary ? 'font-semibold text-[#0984E3]' : 'font-semibold text-slate-400'}>
                        {isPrimary ? 'Top Recommended Category' : 'Alternative Category Match'}
                      </span>
                      <span className="text-emerald-400 font-semibold tabular-nums">
                        {rec.matchScore}% Fit
                      </span>
                    </div>

                    <h3 className="text-lg font-bold text-white">{rec.category}</h3>
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                      {rec.reason}
                    </p>

                    <div className="pt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 tabular-nums">
                      <span>Recommended PSI: <strong className="text-slate-200">{rec.idealPsi}</strong></span>
                      <span aria-hidden="true">·</span>
                      <span>Ply: <strong className="text-slate-200">{rec.recommendedPly}</strong></span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-3">
                    <span className="text-xs text-slate-400 tabular-nums">
                      {categoryCount} matching {categoryCount === 1 ? 'option' : 'options'} in stock
                    </span>
                    {onSelectCategory && (
                      <button
                        type="button"
                        onClick={() => onSelectCategory(rec.category, answers.condition || 'all')}
                        className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isPrimary
                            ? 'bg-[#0984E3] hover:bg-[#0873c4] text-white'
                            : 'bg-slate-800 hover:bg-slate-700 text-slate-100'
                        }`}
                      >
                        <span>Browse {rec.category}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Matching In-Stock Tyres Preview */}
          {matchingSampleTyres.length > 0 && (
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <Gauge className="w-4 h-4 text-[#0984E3]" />
                  <span>Top In-Stock Matches for Your Driving Profile</span>
                </h4>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {matchingSampleTyres.map((tyre) => (
                  <div
                    key={tyre.id}
                    className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span>{tyre.condition === 'new' ? 'Brand New' : 'Tested Used'}</span>
                        <span className="text-emerald-400 font-medium tabular-nums">
                          {tyre.stockCount} in stock
                        </span>
                      </div>
                      <div className="font-mono text-base font-bold text-white">{tyre.size}</div>
                      <div className="text-xs font-semibold text-slate-300">
                        {tyre.brand} · {tyre.modelName}
                      </div>
                      <div className="text-xs text-slate-400">
                        {tyre.category} · Dominica Grip {tyre.dominicaMountainRating}/5
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-800 space-y-2.5">
                      <div className="text-lg font-black text-white tabular-nums">
                        EC$ {tyre.priceXCD.toLocaleString()}
                      </div>
                      <div className="flex items-center gap-2">
                        {onSelectTyre && (
                          <button
                            type="button"
                            onClick={() => onSelectTyre(tyre)}
                            className="flex-1 inline-flex items-center justify-center gap-1 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold py-2 px-3 rounded-lg transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Specs</span>
                          </button>
                        )}
                        {onAddToCart && (
                          <button
                            type="button"
                            onClick={() => onAddToCart(tyre)}
                            className="flex-1 inline-flex items-center justify-center gap-1 bg-[#0984E3] hover:bg-[#0873c4] text-white text-xs font-semibold py-2 px-3 rounded-lg transition-colors cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Reserve</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Edit Answers Footer */}
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-400" />
              <span>All recommended categories available for fitting at Maranatha Square, Pichelin.</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsComplete(false);
                setStepIndex(0);
              }}
              className="text-[#0984E3] hover:underline font-semibold cursor-pointer"
            >
              Adjust Answers
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
