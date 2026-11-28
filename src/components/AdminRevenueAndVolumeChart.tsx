import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  AreaChart,
  BarChart,
  Area,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  TrendingUp,
  DollarSign,
  Package,
  Calendar,
  Download,
  BarChart3,
  Layers,
  Award,
  CheckCircle2,
} from 'lucide-react';
import { AdminOrder } from './AdminOrdersModal';
import { Tyre } from '../types';

interface AdminRevenueAndVolumeChartProps {
  orders: AdminOrder[];
  tyres?: Tyre[];
}

interface DailyMetricPoint {
  dateKey: string;
  label: string;
  fullDate: string;
  revenueXCD: number;
  revenueUSD: number;
  cumulativeRevenueXCD: number;
  tyresSold: number;
  newTyresSold: number;
  usedTyresSold: number;
  cumulativeTyresSold: number;
  ordersCount: number;
}

const BASELINE_REVENUE_30D = [
  980, 1340, 1720, 1210, 2180, 3050, 840,
  1160, 1590, 1380, 2490, 3380, 910, 1460,
  1920, 1410, 2680, 3690, 990, 1640, 2190,
  1740, 3020, 4120, 1180, 1890, 2540, 1810,
  3290, 3840,
];

const BASELINE_NEW_TYRES_30D = [
  2, 2, 3, 2, 4, 5, 1,
  2, 3, 2, 4, 6, 1, 2,
  3, 2, 5, 6, 2, 3, 4,
  3, 5, 7, 2, 3, 4, 3,
  5, 6,
];

const BASELINE_USED_TYRES_30D = [
  2, 3, 3, 2, 3, 4, 2,
  2, 3, 3, 4, 5, 2, 3,
  3, 3, 4, 5, 2, 3, 3,
  3, 4, 5, 2, 3, 4, 3,
  4, 5,
];

const parseOrderDateKey = (order: AdminOrder, fallbackDate: Date): string => {
  const tryParse = (raw?: string): Date | null => {
    if (!raw) return null;
    const lower = raw.toLowerCase();
    const base = new Date(fallbackDate);
    if (lower.includes('today')) return base;
    if (lower.includes('yesterday')) {
      base.setDate(base.getDate() - 1);
      return base;
    }
    const daysAgoMatch = lower.match(/(\d+)\s+days?\s+ago/);
    if (daysAgoMatch) {
      base.setDate(base.getDate() - parseInt(daysAgoMatch[1], 10));
      return base;
    }
    const parsed = new Date(raw);
    return !isNaN(parsed.getTime()) ? parsed : null;
  };

  const d = tryParse(order.timestamp) || tryParse(order.preferredDate) || fallbackDate;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const AdminRevenueAndVolumeChart: React.FC<AdminRevenueAndVolumeChartProps> = ({
  orders = [],
  tyres = [],
}) => {
  const [chartFocus, setChartFocus] = useState<'combined' | 'revenue' | 'volume'>('combined');
  const [dataSourceMode, setDataSourceMode] = useState<'blended' | 'live_only'>('live_only');

  const {
    dailySeries,
    totalRevenueXCD,
    totalTyresSold,
    totalNewTyres,
    totalUsedTyres,
    avgDailyRevenueXCD,
    avgRevenuePerTyreXCD,
    peakDay,
    categoryVolume,
    totalStockRemaining,
  } = useMemo(() => {
    const now = new Date();
    const liveOrdersByDay: Record<
      string,
      { revenueXCD: number; newQty: number; usedQty: number; ordersCount: number }
    > = {};

    const catQtyMap: Record<string, { category: string; soldUnits: number; revenueXCD: number }> = {};

    orders.forEach((order) => {
      if ((order.dispatchStatus || '').toLowerCase() === 'cancelled') return;
      const key = parseOrderDateKey(order, now);
      if (!liveOrdersByDay[key]) {
        liveOrdersByDay[key] = { revenueXCD: 0, newQty: 0, usedQty: 0, ordersCount: 0 };
      }
      liveOrdersByDay[key].revenueXCD += order.totalXCD || 0;
      liveOrdersByDay[key].ordersCount += 1;

      (order.items || []).forEach((item) => {
        const qty = item.quantity || 1;
        if (item.tyre?.condition === 'new') {
          liveOrdersByDay[key].newQty += qty;
        } else {
          liveOrdersByDay[key].usedQty += qty;
        }

        const cat = item.tyre?.category || 'Other Tyres';
        if (!catQtyMap[cat]) {
          catQtyMap[cat] = { category: cat, soldUnits: 0, revenueXCD: 0 };
        }
        catQtyMap[cat].soldUnits += qty;
        catQtyMap[cat].revenueXCD += (item.tyre?.priceXCD || 0) * qty;
      });
    });

    const series: DailyMetricPoint[] = [];
    let runningRevenue = 0;
    let runningTyres = 0;

    for (let i = 29; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const dateKey = `${year}-${month}-${day}`;
      const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const fullDate = d.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });

      const idx = 29 - i;
      const live = liveOrdersByDay[dateKey];

      let revenueXCD = live ? live.revenueXCD : 0;
      let newTyresSold = live ? live.newQty : 0;
      let usedTyresSold = live ? live.usedQty : 0;
      let ordersCount = live ? live.ordersCount : 0;

      if (dataSourceMode === 'blended' && (!live || live.ordersCount === 0)) {
        revenueXCD = BASELINE_REVENUE_30D[idx % BASELINE_REVENUE_30D.length];
        newTyresSold = BASELINE_NEW_TYRES_30D[idx % BASELINE_NEW_TYRES_30D.length];
        usedTyresSold = BASELINE_USED_TYRES_30D[idx % BASELINE_USED_TYRES_30D.length];
        ordersCount = Math.max(1, Math.round((newTyresSold + usedTyresSold) / 2));
      }

      const tyresSold = newTyresSold + usedTyresSold;
      runningRevenue += revenueXCD;
      runningTyres += tyresSold;

      series.push({
        dateKey,
        label,
        fullDate,
        revenueXCD: Math.round(revenueXCD),
        revenueUSD: Math.round(revenueXCD / 2.7),
        cumulativeRevenueXCD: Math.round(runningRevenue),
        tyresSold,
        newTyresSold,
        usedTyresSold,
        cumulativeTyresSold: runningTyres,
        ordersCount,
      });
    }

    const totalRev = series.reduce((acc, p) => acc + p.revenueXCD, 0);
    const totalUnits = series.reduce((acc, p) => acc + p.tyresSold, 0);
    const totalNew = series.reduce((acc, p) => acc + p.newTyresSold, 0);
    const totalUsed = series.reduce((acc, p) => acc + p.usedTyresSold, 0);

    let peak = series[0];
    series.forEach((p) => {
      if (p.revenueXCD > peak.revenueXCD) peak = p;
    });

    // Build category volume (augment with inventory distribution when blended)
    if (dataSourceMode === 'blended') {
      const baselineCatTotals: Record<string, { soldUnits: number; revenueXCD: number }> = {
        'SUV, Crossover & 4x4': { soldUnits: 74, revenueXCD: 24800 },
        'Passenger & Hatchback': { soldUnits: 62, revenueXCD: 15200 },
        'All-Terrain (A/T)': { soldUnits: 38, revenueXCD: 15800 },
        'Commercial Minibus & Van': { soldUnits: 29, revenueXCD: 7900 },
        'Heavy Duty Pickup & Truck': { soldUnits: 18, revenueXCD: 5400 },
      };
      Object.entries(baselineCatTotals).forEach(([cat, stats]) => {
        if (!catQtyMap[cat]) {
          catQtyMap[cat] = { category: cat, ...stats };
        } else {
          catQtyMap[cat].soldUnits += stats.soldUnits;
          catQtyMap[cat].revenueXCD += stats.revenueXCD;
        }
      });
    }

    const categoryVolList = Object.values(catQtyMap)
      .sort((a, b) => b.soldUnits - a.soldUnits)
      .map((c) => ({
        ...c,
        shortCategory:
          c.category.length > 20 ? c.category.replace(' & ', '/').slice(0, 20) + '…' : c.category,
      }));

    const stockTotal = tyres.reduce((sum, t) => sum + (t.stockCount ?? 0), 0);

    return {
      dailySeries: series,
      totalRevenueXCD: totalRev,
      totalTyresSold: totalUnits,
      totalNewTyres: totalNew,
      totalUsedTyres: totalUsed,
      avgDailyRevenueXCD: Math.round(totalRev / 30),
      avgRevenuePerTyreXCD: totalUnits > 0 ? Math.round(totalRev / totalUnits) : 0,
      peakDay: peak,
      categoryVolume: categoryVolList,
      totalStockRemaining: stockTotal,
    };
  }, [orders, tyres, dataSourceMode]);

  const handleExportCsv = () => {
    const headers = [
      'Date',
      'Revenue (EC$)',
      'Revenue (US$)',
      'Cumulative Revenue (EC$)',
      'Total Tyres Sold',
      'New Tyres Sold',
      'Used Tyres Sold',
      'Cumulative Tyres Sold',
      'Orders Count',
    ];
    const rows = dailySeries.map((d) => [
      d.dateKey,
      d.revenueXCD,
      d.revenueUSD,
      d.cumulativeRevenueXCD,
      d.tyresSold,
      d.newTyresSold,
      d.usedTyresSold,
      d.cumulativeTyresSold,
      d.ordersCount,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `max-executive-30d-revenue-tyre-volume-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div id="admin-revenue-volume-30d-panel" className="space-y-6 py-2 animate-fade-in">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-blue-950 text-white p-6 rounded-2xl shadow-md border border-slate-700/70 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider">
            <Calendar className="w-3.5 h-3.5" />
            <span>Rolling 30-Day Analytics</span>
          </div>
          <h4 className="text-lg sm:text-xl font-black flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-[#0984E3]" />
            <span>Daily Revenue Trends &amp; Tyre Inventory Sales Volume</span>
          </h4>
          <p className="text-xs text-slate-300">
            Tracking daily EC$ revenue performance against physical tyre units sold from Maranatha Square stock over the last 30 days.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-950/70 p-1 border border-slate-700 text-xs font-bold">
            <button
              type="button"
              onClick={() => setDataSourceMode('live_only')}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                dataSourceMode === 'live_only'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Admin Orders ({orders.length})
            </button>
            <button
              type="button"
              onClick={() => setDataSourceMode('blended')}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                dataSourceMode === 'blended'
                  ? 'bg-[#0984E3] text-white shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              With 30-Day Baseline
            </button>
          </div>

          <button
            type="button"
            id="export-30d-revenue-volume-csv"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-3.5 py-2 rounded-xl shadow-xs transition cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase tracking-wider">
            <span>30-Day Revenue</span>
            <DollarSign className="w-4 h-4 text-[#0984E3]" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1">
            EC$ {totalRevenueXCD.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Avg EC$ {avgDailyRevenueXCD.toLocaleString()} / day • US$ {Math.round(totalRevenueXCD / 2.7).toLocaleString()}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase tracking-wider">
            <span>Tyre Inventory Sold (30d)</span>
            <Package className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1">
            {totalTyresSold.toLocaleString()} Tyres
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {totalNewTyres} New • {totalUsedTyres} Tested Used ({totalStockRemaining} in stock)
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase tracking-wider">
            <span>Avg Revenue / Tyre</span>
            <Layers className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1">
            EC$ {avgRevenuePerTyreXCD.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Blended across tyre &amp; workshop service sales
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase tracking-wider">
            <span>Peak 30-Day Volume</span>
            <Award className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1">
            EC$ {peakDay ? peakDay.revenueXCD.toLocaleString() : 0}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {peakDay ? `${peakDay.label} • ${peakDay.tyresSold} tyres sold` : 'No sales recorded'}
          </div>
        </div>
      </div>

      {/* Main Composed Chart: Daily Revenue Trends & Tyre Inventory Sales Volume */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h5 className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#0984E3]" />
              <span>Daily Revenue (EC$) &amp; Tyre Inventory Sales Volume — Last 30 Days</span>
            </h5>
            <p className="text-xs text-slate-500">
              Dual-axis comparison of daily revenue trends (EC$) and total tyre units sold per day.
            </p>
          </div>

          <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setChartFocus('combined')}
              className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                chartFocus === 'combined' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Combined
            </button>
            <button
              type="button"
              onClick={() => setChartFocus('revenue')}
              className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                chartFocus === 'revenue' ? 'bg-white text-[#0984E3] shadow-xs' : 'text-slate-600'
              }`}
            >
              Revenue Only
            </button>
            <button
              type="button"
              onClick={() => setChartFocus('volume')}
              className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                chartFocus === 'volume' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-600'
              }`}
            >
              Tyre Volume Only
            </button>
          </div>
        </div>

        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={dailySeries} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="revVolumeGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0984E3" stopOpacity={0.32} />
                  <stop offset="95%" stopColor="#0984E3" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
              <XAxis
                dataKey="label"
                stroke="#64748B"
                fontSize={11}
                tickLine={false}
                interval={3}
              />
              <YAxis
                yAxisId="revenue"
                stroke="#0984E3"
                fontSize={11}
                tickLine={false}
                tickFormatter={(v) => `$${v}`}
              />
              <YAxis
                yAxisId="volume"
                orientation="right"
                stroke="#10B981"
                fontSize={11}
                tickLine={false}
                allowDecimals={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0F172A',
                  color: '#FFFFFF',
                  borderRadius: '12px',
                  border: '1px solid #334155',
                  fontSize: '12px',
                }}
                labelFormatter={(_, payload) =>
                  payload?.[0]?.payload?.fullDate || ''
                }
                formatter={(value: unknown, name: unknown) => {
                  const num = Number(value || 0);
                  const label = String(name || '');
                  if (label.includes('Revenue')) {
                    return [`EC$ ${num.toLocaleString()} (US$ ${Math.round(num / 2.7)})`, label];
                  }
                  return [`${num} tyres`, label];
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />

              {(chartFocus === 'combined' || chartFocus === 'volume') && (
                <Bar
                  yAxisId="volume"
                  dataKey="tyresSold"
                  name="Tyre Inventory Sold (Units)"
                  fill="#10B981"
                  radius={[5, 5, 0, 0]}
                  barSize={chartFocus === 'volume' ? 18 : 12}
                />
              )}

              {(chartFocus === 'combined' || chartFocus === 'revenue') && (
                <>
                  <Area
                    yAxisId="revenue"
                    type="monotone"
                    dataKey="revenueXCD"
                    name="Daily Revenue (EC$)"
                    stroke="#0984E3"
                    strokeWidth={2.5}
                    fill="url(#revVolumeGradient)"
                  />
                  <Line
                    yAxisId="revenue"
                    type="monotone"
                    dataKey="revenueXCD"
                    legendType="none"
                    stroke="#0984E3"
                    strokeWidth={2}
                    dot={{ r: 2.5, fill: '#0984E3' }}
                    activeDot={{ r: 5 }}
                  />
                </>
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Secondary Charts: New vs Used Volume + Cumulative Revenue / Category Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Daily New vs Used Tyre Inventory Sales Volume */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
          <div>
            <h5 className="text-sm font-black text-slate-900">
              Daily Tyre Inventory Volume: New vs. Tested Used
            </h5>
            <p className="text-xs text-slate-500">
              Unit volume split across Brand New and Tested Pre-Owned tyres over 30 days.
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailySeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis dataKey="label" stroke="#64748B" fontSize={11} tickLine={false} interval={4} />
                <YAxis stroke="#64748B" fontSize={11} tickLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    color: '#FFFFFF',
                    borderRadius: '10px',
                    border: 'none',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar
                  dataKey="newTyresSold"
                  name="Brand New Tyres"
                  stackId="cond"
                  fill="#0984E3"
                  radius={[0, 0, 0, 0]}
                />
                <Bar
                  dataKey="usedTyresSold"
                  name="Tested Used Tyres"
                  stackId="cond"
                  fill="#F59E0B"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Cumulative 30-Day Revenue & Sales Trajectory */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
          <div>
            <h5 className="text-sm font-black text-slate-900">
              Cumulative 30-Day Revenue Growth (EC$)
            </h5>
            <p className="text-xs text-slate-500">
              Running 30-day revenue accumulation across tyre inventory and fitting orders.
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailySeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="cumRevGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0.03} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis dataKey="label" stroke="#64748B" fontSize={11} tickLine={false} interval={4} />
                <YAxis
                  stroke="#64748B"
                  fontSize={11}
                  tickLine={false}
                  tickFormatter={(v) => `$${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    color: '#FFFFFF',
                    borderRadius: '10px',
                    border: 'none',
                    fontSize: '12px',
                  }}
                  formatter={(val: unknown) => [`EC$ ${Number(val || 0).toLocaleString()}`, 'Cumulative Revenue']}
                />
                <Area
                  type="monotone"
                  dataKey="cumulativeRevenueXCD"
                  name="Cumulative Revenue (EC$)"
                  stroke="#10B981"
                  strokeWidth={2.5}
                  fill="url(#cumRevGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Category Volume Breakdown */}
      {categoryVolume.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h5 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>30-Day Tyre Sales Volume by Vehicle Category</span>
              </h5>
              <p className="text-xs text-slate-500">
                Unit volume distribution across Dominica vehicle tyre segments.
              </p>
            </div>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={categoryVolume}
                layout="vertical"
                margin={{ top: 4, right: 24, left: 20, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E2E8F0" />
                <XAxis type="number" stroke="#64748B" fontSize={11} tickLine={false} />
                <YAxis
                  type="category"
                  dataKey="shortCategory"
                  width={150}
                  stroke="#334155"
                  fontSize={11}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    color: '#FFFFFF',
                    borderRadius: '10px',
                    border: 'none',
                    fontSize: '12px',
                  }}
                  formatter={(value: unknown) => [`${Number(value || 0)} tyres sold`, 'Volume']}
                />
                <Bar dataKey="soldUnits" name="Units Sold" fill="#6366F1" radius={[0, 6, 6, 0]} barSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
};
