import React, { useState, useEffect } from 'react';
import { 
  Calculator, 
  MapPin, 
  PhoneCall, 
  Zap
} from 'lucide-react';
import { SHOP_LOCATION_INFO } from '../data/servicesData';

const DOMINICA_LOCATION_PRESETS = [
  { name: 'Pichelin / Mitchum', km: 1.5, notes: 'Free Mobile Dispatch Radius' },
  { name: 'Bellevue Chopin', km: 5.5, notes: '5-8 mins dispatch' },
  { name: 'Grand Bay (Berekua)', km: 7.0, notes: '8-12 mins dispatch' },
  { name: 'Soufriere / Scotts Head', km: 11.5, notes: '15-20 mins dispatch' },
  { name: 'Roseau / Bath Estate', km: 13.5, notes: '18-25 mins dispatch' },
  { name: 'Canefield / Massacre', km: 18.0, notes: '25-30 mins dispatch' },
  { name: 'Portsmouth / Cabrits', km: 46.0, notes: 'Island cross-dispatch' },
];

interface RoadsideRepairCostEstimatorProps {
  detectedGpsDistanceKm?: number | null;
  onOpenSOS: () => void;
}

export const RoadsideRepairCostEstimator: React.FC<RoadsideRepairCostEstimatorProps> = ({
  detectedGpsDistanceKm,
}) => {
  const [distanceKm, setDistanceKm] = useState<number>(() => {
    return detectedGpsDistanceKm && detectedGpsDistanceKm > 0 ? Math.min(60, detectedGpsDistanceKm) : 6.5;
  });

  // Sync with detected GPS distance if user uses the GPS locator widget
  useEffect(() => {
    if (detectedGpsDistanceKm && detectedGpsDistanceKm > 0) {
      setDistanceKm(Math.min(60, Math.max(1, Math.round(detectedGpsDistanceKm * 10) / 10)));
    }
  }, [detectedGpsDistanceKm]);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 text-white shadow-xl space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#0984E3] to-blue-600 flex items-center justify-center text-white shadow-lg shrink-0">
            <Calculator className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-[#0984E3] bg-[#0984E3]/10 px-2.5 py-0.5 rounded-full border border-[#0984E3]/20">
                Pichelin Mobile Dispatch
              </span>
              <span className="text-xs text-slate-400 font-medium">Maranatha Square HQ</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-black text-white mt-1">
              Roadside Repair & Puncture Cost Estimator
            </h3>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              Accurate, transparent quotes for on-site tire plugs, radial patches, and emergency rim servicing anywhere in Dominica.
            </p>
          </div>
        </div>

        {/* Call shop quick button */}
        <a
          href={`tel:${SHOP_LOCATION_INFO.phonePrimary.replace(/[^0-9+]/g, '')}`}
          className="inline-flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs px-4 py-2.5 rounded-xl border border-slate-700 transition shrink-0 self-start md:self-center"
        >
          <PhoneCall className="w-3.5 h-3.5 text-emerald-400" />
          <span>Hotline: {SHOP_LOCATION_INFO.phonePrimary}</span>
        </a>
      </div>

      <div className="grid grid-cols-1 gap-8 items-start">
        {/* CONTROLS & SELECTION */}
        <div className="space-y-6">
          {/* 1. Distance Selector */}
          <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-black uppercase tracking-wider text-slate-300 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#0984E3]" />
                <span>1. Distance from Maranatha Square, Pichelin</span>
              </label>
              <div className="flex items-center gap-2">
                <span className="text-lg font-black text-[#0984E3]">{distanceKm} km</span>
                <span className="text-xs text-slate-400">({(distanceKm * 0.621371).toFixed(1)} miles)</span>
              </div>
            </div>

            {/* Slider */}
            <div className="space-y-2">
              <input
                type="range"
                min="0.5"
                max="50"
                step="0.5"
                value={distanceKm}
                onChange={(e) => setDistanceKm(parseFloat(e.target.value))}
                className="w-full h-2.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-[#0984E3]"
              />
              <div className="flex justify-between text-[10px] text-slate-500 font-bold">
                <span>0.5 km (Pichelin Local)</span>
                <span>15 km (Roseau)</span>
                <span>30 km (Layou)</span>
                <span>50 km (Portsmouth)</span>
              </div>
            </div>

            {/* Quick Presets */}
            <div className="space-y-2 pt-2 border-t border-slate-800/80">
              <span className="text-[11px] font-bold text-slate-400 block">Quick Island Landmarks:</span>
              <div className="flex flex-wrap gap-1.5">
                {DOMINICA_LOCATION_PRESETS.map((preset) => {
                  const isSelected = Math.abs(distanceKm - preset.km) < 0.8;
                  return (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => setDistanceKm(preset.km)}
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-lg transition border cursor-pointer ${
                        isSelected
                          ? 'bg-[#0984E3] text-white border-[#0984E3] shadow-xs'
                          : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white hover:border-slate-700'
                      }`}
                    >
                      {preset.name} ({preset.km} km)
                    </button>
                  );
                })}
              </div>
            </div>

            {detectedGpsDistanceKm && detectedGpsDistanceKm > 0 && (
              <div className="bg-blue-950/40 border border-blue-800/60 rounded-xl p-3 flex items-center justify-between text-xs">
                <span className="text-blue-300 font-medium flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-blue-400" />
                  Live GPS detected: <strong>{detectedGpsDistanceKm} km</strong> from shop
                </span>
                <button
                  type="button"
                  onClick={() => setDistanceKm(Math.round(detectedGpsDistanceKm * 10) / 10)}
                  className="text-xs font-bold text-[#0984E3] hover:underline"
                >
                  Apply GPS
                </button>
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
};
