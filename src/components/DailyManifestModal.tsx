import React, { useState, useMemo } from 'react';
import {
  Printer,
  X,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Wrench,
  ShieldCheck,
  Download,
  Copy,
  Check,
  Eye,
  Layers,
  UserCheck,
  FileSpreadsheet,
  Sliders,
  Sparkles,
  CheckSquare,
  Square,
  ZoomIn,
  ZoomOut
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { AdminOrder } from './AdminOrdersModal';
import { DailyManifestPrintPreviewModal } from './DailyManifestPrintPreviewModal';
import { getTyreSkuCode } from '../utils/qrGenerator';

interface DailyManifestModalProps {
  isOpen: boolean;
  onClose: () => void;
  orders: AdminOrder[];
  servicePrices?: Record<string, number>;
  onOpenServiceSchedule?: () => void;
  onUpdateOrderStatus?: (orderId: string, status: 'Pending' | 'Ready for Fitting' | 'Completed' | 'Dispatched') => void;
  inline?: boolean;
}

interface ShopFloorCheckState {
  rackPulled: boolean;
  qcPassed: boolean;
  mountedTorqued: boolean;
  assignedBay: string;
}

export const DailyManifestModal: React.FC<DailyManifestModalProps> = ({
  isOpen,
  onClose,
  orders,
  servicePrices = { mounting: 20, valves: 15, shredding: 1 },
  onOpenServiceSchedule,
  onUpdateOrderStatus,
  inline = false
}) => {
  const [filterMode, setFilterMode] = useState<'all_active' | 'pending' | 'ready'>('all_active');
  const [viewMode, setViewMode] = useState<'a4_sheet' | 'interactive_table'>('a4_sheet');
  const [shiftLabel, setShiftLabel] = useState<string>('Full Day Shop Floor Manifest (08:00 – 17:30)');
  const [supervisorName, setSupervisorName] = useState<string>('Devon Pascal — Lead Bay Supervisor');
  const [densityMode, setDensityMode] = useState<'normal' | 'compact'>('normal');
  const [zoomScale, setZoomScale] = useState<number>(100);
  const [copied, setCopied] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);
  const [isPrintPreviewOpen, setIsPrintPreviewOpen] = useState(false);

  // Per-order interactive shop floor staging checklist state
  const [checklistState, setChecklistState] = useState<Record<string, ShopFloorCheckState>>({});

  const getOrderChecklist = (orderId: string, idx: number): ShopFloorCheckState => {
    return (
      checklistState[orderId] || {
        rackPulled: false,
        qcPassed: false,
        mountedTorqued: false,
        assignedBay: idx % 2 === 0 ? 'Bay #1 (Main Lift)' : 'Bay #2 (Fast-Lane)'
      }
    );
  };

  const toggleCheckItem = (orderId: string, idx: number, field: keyof Omit<ShopFloorCheckState, 'assignedBay'>) => {
    const current = getOrderChecklist(orderId, idx);
    setChecklistState((prev) => ({
      ...prev,
      [orderId]: {
        ...current,
        [field]: !current[field]
      }
    }));
  };

  const updateAssignedBay = (orderId: string, idx: number, assignedBay: string) => {
    const current = getOrderChecklist(orderId, idx);
    setChecklistState((prev) => ({
      ...prev,
      [orderId]: {
        ...current,
        assignedBay
      }
    }));
  };

  // Counts for filter tabs
  const filterCounts = useMemo(() => {
    let allPendingActive = 0;
    let strictlyPending = 0;
    let readyForFitting = 0;

    (orders || []).forEach((order) => {
      const status = order.dispatchStatus || 'Pending Dispatch';
      const isCompleted = status === 'Dispatched' || status === 'Completed';
      if (isCompleted) return;

      allPendingActive += 1;
      if (status === 'Pending' || status === 'Pending Dispatch' || order.paymentStatus === 'Pending') {
        strictlyPending += 1;
      }
      if (status === 'Ready for Fitting' || status === 'Scheduled') {
        readyForFitting += 1;
      }
    });

    return { allPendingActive, strictlyPending, readyForFitting };
  }, [orders]);

  // Compile pending orders needing shop floor attention
  const manifestOrders = useMemo(() => {
    return (orders || []).filter((order) => {
      const status = order.dispatchStatus || 'Pending Dispatch';
      const isCompleted = status === 'Dispatched' || status === 'Completed';
      if (isCompleted) return false;

      if (filterMode === 'pending') {
        return status === 'Pending' || status === 'Pending Dispatch' || order.paymentStatus === 'Pending';
      }
      if (filterMode === 'ready') {
        return status === 'Ready for Fitting' || status === 'Scheduled';
      }
      return true; // all_active (all pending/uncompleted orders on the shop floor)
    });
  }, [orders, filterMode]);

  // Comprehensive shop floor totals: Total Tyre Count & Total Services Requested
  const totals = useMemo(() => {
    let totalTyres = 0;
    let newTyresCount = 0;
    let usedTyresCount = 0;
    let totalMounting = 0;
    let totalValves = 0;
    let totalShredding = 0;
    let ordersWithServices = 0;
    let totalRevenueXCD = 0;
    let confirmedPaidXCD = 0;
    let dueAtCounterXCD = 0;

    const tyreSummaryMap: Record<
      string,
      { label: string; sku: string; size: string; condition: string; qty: number }
    > = {};

    manifestOrders.forEach((order) => {
      const orderTotal = order.totalXCD || 0;
      totalRevenueXCD += orderTotal;
      if (order.paymentStatus === 'Confirmed') {
        confirmedPaidXCD += orderTotal;
      } else {
        dueAtCounterXCD += orderTotal;
      }

      let orderHasService = false;

      (order.items || []).forEach((item) => {
        const qty = item.quantity || 1;
        totalTyres += qty;

        if (item.tyre?.condition === 'new') {
          newTyresCount += qty;
        } else {
          usedTyresCount += qty;
        }

        if (item.includeMounting) {
          totalMounting += qty;
          orderHasService = true;
        }
        if (item.includeNewValves) {
          totalValves += qty;
          orderHasService = true;
        }
        if (item.includeShredding) {
          totalShredding += qty;
          orderHasService = true;
        }

        const sku = item.tyre ? getTyreSkuCode(item.tyre) : 'SKU-STD';
        const brandModel = `${item.tyre?.brand || 'Tyre'} ${item.tyre?.modelName || ''}`.trim();
        const size = item.tyre?.size || 'Standard';
        const cond = item.tyre?.condition === 'new' ? 'NEW' : 'USED';
        const key = `${sku}_${size}_${cond}`;

        if (!tyreSummaryMap[key]) {
          tyreSummaryMap[key] = {
            label: `${brandModel} (${size}) [${cond}]`,
            sku,
            size,
            condition: cond,
            qty: 0
          };
        }
        tyreSummaryMap[key].qty += qty;
      });

      if (orderHasService) {
        ordersWithServices += 1;
      }
    });

    const totalServicesRequested = totalMounting + totalValves + totalShredding;
    const mountingRevenueXCD = totalMounting * (servicePrices.mounting ?? 20);
    const valvesRevenueXCD = totalValves * (servicePrices.valves ?? 15);
    const shreddingRevenueXCD = totalShredding * (servicePrices.shredding ?? 1);
    const totalServicesRevenueXCD = mountingRevenueXCD + valvesRevenueXCD + shreddingRevenueXCD;

    // Shop floor time estimation: ~15m per tyre mount/balance, ~5m per valve stem, ~3m per casing disposal
    const estimatedMinutes = totalMounting * 15 + totalValves * 5 + totalShredding * 3;

    return {
      totalOrders: manifestOrders.length,
      totalTyres,
      newTyresCount,
      usedTyresCount,
      totalMounting,
      totalValves,
      totalShredding,
      totalServicesRequested,
      ordersWithServices,
      totalServicesRevenueXCD,
      totalRevenueXCD,
      confirmedPaidXCD,
      dueAtCounterXCD,
      estimatedMinutes,
      tyreSummary: Object.values(tyreSummaryMap).sort((a, b) => b.qty - a.qty)
    };
  }, [manifestOrders, servicePrices]);

  if (!isOpen && !inline) return null;

  const showToast = (msg: string) => {
    setStatusFeedback(msg);
    setTimeout(() => setStatusFeedback(null), 3500);
  };

  // Trigger clean A4 browser print using @media print CSS rules
  const handlePrint = () => {
    document.body.classList.add('is-printing-manifest');
    window.print();
    setTimeout(() => {
      document.body.classList.remove('is-printing-manifest');
    }, 1000);
  };

  // Generate & Download Formatted A4 PDF Summary List
  const handleDownloadPdf = () => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const dateStr = new Date().toLocaleDateString('en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });

    // Header Banner
    doc.setFillColor(15, 23, 42);
    doc.rect(10, 10, 190, 20, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(255, 255, 255);
    doc.text('MAX EXECUTIVE TIRES — DAILY SHOP FLOOR MANIFEST (A4)', 14, 18);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(203, 213, 225);
    doc.text(
      `Maranatha Square, Pichelin, Dominica | Shift: ${shiftLabel} | Supervisor: ${supervisorName}`,
      14,
      23.5
    );
    doc.text(`Date: ${dateStr} | Generated: ${new Date().toLocaleTimeString()}`, 14, 27.5);

    // KPI Summary Bar (Total Pending Orders, Total Tyre Count, Total Services Requested)
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.rect(10, 33, 190, 16, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(`PENDING ORDERS: ${totals.totalOrders}`, 14, 39);
    doc.setTextColor(29, 78, 216);
    doc.text(
      `TOTAL TYRE COUNT: ${totals.totalTyres} (${totals.newTyresCount} New / ${totals.usedTyresCount} Used)`,
      58,
      39
    );
    doc.setTextColor(67, 56, 202);
    doc.text(`TOTAL SERVICES REQUESTED: ${totals.totalServicesRequested} Ops`, 132, 39);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `Service Breakdown: Mounting & Balancing: ${totals.totalMounting}  |  New Valve Stems: ${totals.totalValves}  |  Eco-Shredding: ${totals.totalShredding}  |  Est. Bay Time: ~${totals.estimatedMinutes} mins  |  Value: EC$ ${totals.totalRevenueXCD.toLocaleString()}`,
      14,
      45.5
    );

    // Orders Table Header
    let y = 54;
    doc.setFillColor(30, 41, 59);
    doc.rect(10, y, 190, 7, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(255, 255, 255);
    doc.text('#', 12, y + 4.8);
    doc.text('RES. CODE', 19, y + 4.8);
    doc.text('CUSTOMER & VEHICLE', 42, y + 4.8);
    doc.text('SLOT', 85, y + 4.8);
    doc.text('TYRES TO PULL & MOUNT', 105, y + 4.8);
    doc.text('SERVICES REQ.', 156, y + 4.8);
    doc.text('SIGN-OFF', 180, y + 4.8);
    y += 7;

    manifestOrders.forEach((order, idx) => {
      const itemLines = (order.items || []).map(
        (it) =>
          `${it.quantity}x ${it.tyre?.brand || 'Tyre'} ${it.tyre?.modelName || ''} (${it.tyre?.size || ''}) [${
            it.tyre?.condition === 'new' ? 'NEW' : 'USED'
          }]`
      );
      const rowHeight = Math.max(14, itemLines.length * 4.5 + 8);

      if (y + rowHeight > 255) {
        doc.addPage();
        y = 15;
      }

      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(10, y, 190, rowHeight, 'F');
      }
      doc.setDrawColor(203, 213, 225);
      doc.rect(10, y, 190, rowHeight, 'S');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(15, 23, 42);
      doc.text(String(idx + 1), 12, y + 5);
      doc.text(order.reservationCode, 19, y + 5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(100, 116, 139);
      doc.text((order.dispatchStatus || 'Pending').slice(0, 16), 19, y + 9);
      doc.text(`EC$ ${order.totalXCD}`, 19, y + 12.5);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(15, 23, 42);
      doc.text((order.customerName || '').slice(0, 22), 42, y + 5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(71, 85, 105);
      doc.text((order.customerPhone || '').slice(0, 20), 42, y + 9);
      doc.text((order.vehicleInfo || 'Standard').slice(0, 24), 42, y + 12.5);

      doc.setFontSize(7);
      doc.text((order.preferredDate || 'Today').slice(0, 14), 85, y + 5);

      // Tyres list
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(15, 23, 42);
      itemLines.forEach((line, lIdx) => {
        doc.text(line.slice(0, 34), 105, y + 5 + lIdx * 4.2);
      });

      // Services list
      const srvList: string[] = [];
      (order.items || []).forEach((it) => {
        const q = it.quantity || 1;
        if (it.includeMounting) srvList.push(`${q}x Mount`);
        if (it.includeNewValves) srvList.push(`${q}x Valves`);
        if (it.includeShredding) srvList.push(`${q}x Eco`);
      });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.8);
      doc.setTextColor(51, 65, 85);
      (srvList.length > 0 ? srvList : ['Tyres Only']).slice(0, 3).forEach((s, sIdx) => {
        doc.text(`• ${s}`, 156, y + 5 + sIdx * 3.8);
      });

      // Sign-off checkboxes
      doc.setFontSize(6.5);
      doc.text('[ ] Pulled', 180, y + 4.5);
      doc.text('[ ] QC OK', 180, y + 8.5);
      doc.text('[ ] Torqued', 180, y + 12.5);

      y += rowHeight;
    });

    // Totals Footer Row
    if (y + 35 > 280) {
      doc.addPage();
      y = 15;
    }

    y += 4;
    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(148, 163, 184);
    doc.rect(10, y, 190, 18, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    doc.text('WAREHOUSE RACK STAGING & SERVICES SUMMARY:', 13, y + 5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    const stagingLine = totals.tyreSummary
      .map((t) => `[ ] ${t.qty}x ${t.label}`)
      .join('   |   ')
      .slice(0, 115);
    doc.text(stagingLine || 'No pending tyres.', 13, y + 10);
    doc.setFont('helvetica', 'bold');
    doc.text(
      `TOTAL TYRES TO PULL: ${totals.totalTyres} Units   |   TOTAL SERVICES REQUESTED: ${totals.totalServicesRequested} (${totals.totalMounting} Mount, ${totals.totalValves} Valves, ${totals.totalShredding} Eco)`,
      13,
      y + 15
    );

    // Sign-off lines
    y += 26;
    doc.setDrawColor(15, 23, 42);
    doc.line(10, y, 65, y);
    doc.line(77, y, 132, y);
    doc.line(145, y, 200, y);
    doc.setFontSize(7);
    doc.text('1. Shift Supervisor Sign-Off', 10, y + 4);
    doc.text('2. Lead Fitting Technician Sign-Off', 77, y + 4);
    doc.text('3. Counter Cashier Verification', 145, y + 4);

    const fileDate = new Date().toISOString().slice(0, 10);
    doc.save(`MaxExecutiveTires_DailyManifest_${fileDate}.pdf`);
    showToast(`Downloaded A4 Daily Manifest PDF (${totals.totalOrders} orders, ${totals.totalTyres} tyres, ${totals.totalServicesRequested} services)`);
  };

  // Export CSV of Daily Manifest
  const handleDownloadCsv = () => {
    const headers = [
      'Manifest Line #',
      'Reservation Code',
      'Dispatch Status',
      'Customer Name',
      'Phone',
      'Vehicle',
      'Preferred Slot',
      'Tyre Count',
      'Tyre Details & SKUs',
      'Mounting Count',
      'Valves Count',
      'Eco Disposal Count',
      'Total Services Requested',
      'Payment Status',
      'Order Total (EC$)'
    ];

    const rows = manifestOrders.map((order, idx) => {
      let tyreQty = 0;
      let mountQty = 0;
      let valveQty = 0;
      let ecoQty = 0;

      const itemsDesc = (order.items || [])
        .map((it) => {
          const q = it.quantity || 1;
          tyreQty += q;
          if (it.includeMounting) mountQty += q;
          if (it.includeNewValves) valveQty += q;
          if (it.includeShredding) ecoQty += q;
          const sku = it.tyre ? getTyreSkuCode(it.tyre) : 'SKU';
          return `${q}x ${it.tyre?.brand || ''} ${it.tyre?.modelName || ''} (${it.tyre?.size || ''}) [${sku}]`;
        })
        .join('; ');

      const srvTotal = mountQty + valveQty + ecoQty;

      return [
        idx + 1,
        order.reservationCode,
        order.dispatchStatus || 'Pending',
        `"${(order.customerName || '').replace(/"/g, '""')}"`,
        `"${order.customerPhone || ''}"`,
        `"${(order.vehicleInfo || 'Standard').replace(/"/g, '""')}"`,
        `"${order.preferredDate || 'Today'}"`,
        tyreQty,
        `"${itemsDesc.replace(/"/g, '""')}"`,
        mountQty,
        valveQty,
        ecoQty,
        srvTotal,
        order.paymentStatus || 'Pending',
        order.totalXCD || 0
      ].join(',');
    });

    // Append summary footer row
    rows.push(
      [
        'TOTALS',
        `${totals.totalOrders} Orders`,
        filterMode.toUpperCase(),
        '""',
        '""',
        '""',
        '""',
        totals.totalTyres,
        `"${totals.newTyresCount} New / ${totals.usedTyresCount} Used"`,
        totals.totalMounting,
        totals.totalValves,
        totals.totalShredding,
        totals.totalServicesRequested,
        '""',
        totals.totalRevenueXCD
      ].join(',')
    );

    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `MaxExecutiveTires_DailyManifest_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Exported Daily Shop Floor Manifest CSV (${totals.totalOrders} orders)`);
  };

  const handleCopySummary = () => {
    const text = `MAX EXECUTIVE TIRES — DAILY SHOP FLOOR MANIFEST (${new Date().toLocaleDateString()})
Shift: ${shiftLabel} | Supervisor: ${supervisorName}
------------------------------------------------------------
• Pending Orders Compiled: ${totals.totalOrders}
• Total Tyre Count: ${totals.totalTyres} Tyres (${totals.newTyresCount} New / ${totals.usedTyresCount} Used)
• Total Services Requested: ${totals.totalServicesRequested} Services
  - Wheel Mounting & Balancing: ${totals.totalMounting}
  - New Valve Stems: ${totals.totalValves}
  - Eco-Shredding / Disposal: ${totals.totalShredding}
• Estimated Shop Floor Bay Time: ~${totals.estimatedMinutes} mins
------------------------------------------------------------
ORDERS TO STAGE & FIT:
${manifestOrders
  .map(
    (o, i) =>
      `${i + 1}. #${o.reservationCode} — ${o.customerName} (${o.customerPhone}) | Vehicle: ${o.vehicleInfo || 'Standard'} | Tyres: ${(
        o.items || []
      )
        .map((it) => `${it.quantity}x ${it.tyre?.brand} ${it.tyre?.size}`)
        .join(', ')} | Status: ${o.dispatchStatus || 'Pending'}`
  )
  .join('\n')}
`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    showToast('Copied Daily Manifest summary to clipboard');
    setTimeout(() => setCopied(false), 3000);
  };

  const containerContent = (
    <div
      id="daily-manifest-generator-container"
      data-testid="daily-manifest-generator"
      className={
        inline
          ? 'bg-white w-full rounded-3xl shadow-md border border-slate-200 overflow-hidden flex flex-col'
          : 'bg-white w-full max-w-6xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[95vh]'
      }
    >
      {/* Top Generator Header */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 text-white p-5 flex flex-wrap items-center justify-between gap-4 no-print">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-blue-500/20 text-blue-400 border border-blue-400/30 flex items-center justify-center shadow-inner">
            <Printer className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base sm:text-xl font-black tracking-tight">
                Daily Shop Floor Manifest Generator
              </h3>
              <span className="text-[10px] font-black uppercase tracking-wider bg-blue-500/20 text-blue-300 border border-blue-400/30 px-2.5 py-0.5 rounded-full">
                ISO A4 Printable Summary (210 × 297 mm)
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-0.5">
              Compiles all pending orders into a calibrated A4 shop floor summary with total tyre count, rack pull list, and total services requested.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {onOpenServiceSchedule && (
            <button
              id="manifest-open-service-schedule-btn"
              type="button"
              onClick={onOpenServiceSchedule}
              className="inline-flex items-center gap-1.5 text-xs font-bold bg-emerald-700 hover:bg-emerald-600 text-white px-3.5 py-2.5 rounded-xl transition shadow-xs cursor-pointer active:scale-95"
              title="Open Daily Service Schedule"
            >
              <Calendar className="w-4 h-4 text-emerald-200" />
              <span className="hidden sm:inline">Service Schedule</span>
            </button>
          )}

          <button
            id="manifest-open-a4-preview-top-btn"
            data-testid="manifest-open-a4-preview-top-btn"
            type="button"
            onClick={() => setIsPrintPreviewOpen(true)}
            className="inline-flex items-center gap-1.5 text-xs font-bold bg-slate-800 hover:bg-slate-700 text-blue-300 border border-slate-700 px-3.5 py-2.5 rounded-xl transition shadow-xs cursor-pointer active:scale-95"
            title="Open Full-Screen Calibrated A4 Print Preview"
          >
            <Eye className="w-4 h-4 text-blue-400" />
            <span>Full-Screen A4 Preview</span>
          </button>

          <button
            id="manifest-download-pdf-top-btn"
            data-testid="manifest-download-pdf-btn"
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 text-xs font-black bg-indigo-600 hover:bg-indigo-500 text-white px-3.5 py-2.5 rounded-xl transition shadow-sm cursor-pointer active:scale-95"
            title="Download formatted A4 Daily Manifest as PDF"
          >
            <Download className="w-4 h-4" />
            <span>Download A4 PDF</span>
          </button>

          <button
            id="manifest-print-a4-top-btn"
            data-testid="manifest-print-a4-btn"
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 text-xs font-black bg-blue-600 hover:bg-blue-500 text-white px-4 py-2.5 rounded-xl transition shadow-md cursor-pointer active:scale-95"
            title="Print formatted A4 Shop Floor Daily Manifest"
          >
            <Printer className="w-4 h-4" />
            <span>Print A4 Manifest</span>
          </button>

          {!inline && (
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white p-2 rounded-xl hover:bg-slate-800 transition cursor-pointer"
              title="Close Daily Manifest"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Feedback Banner */}
      {statusFeedback && (
        <div className="bg-emerald-950 text-emerald-200 px-5 py-2.5 text-xs font-bold flex items-center justify-between border-b border-emerald-800 no-print">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-400" />
            <span>{statusFeedback}</span>
          </div>
          <button onClick={() => setStatusFeedback(null)} className="text-emerald-400 hover:text-white">
            ✕
          </button>
        </div>
      )}

      {/* Generator Controls, Filter Scope & Executive KPI Summary Bar */}
      <div className="bg-slate-50 border-b border-slate-200 p-4 space-y-3.5 no-print">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Order Compilation Scope Tabs */}
          <div className="flex items-center gap-1.5 bg-white border border-slate-200 p-1 rounded-xl text-xs flex-wrap">
            <button
              id="manifest-filter-all-active-btn"
              type="button"
              onClick={() => setFilterMode('all_active')}
              className={`px-3 py-1.5 rounded-lg font-black transition cursor-pointer ${
                filterMode === 'all_active'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              All Pending Shop Floor Orders ({filterCounts.allPendingActive})
            </button>
            <button
              id="manifest-filter-pending-only-btn"
              type="button"
              onClick={() => setFilterMode('pending')}
              className={`px-3 py-1.5 rounded-lg font-black transition cursor-pointer ${
                filterMode === 'pending'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-amber-800 hover:bg-amber-50'
              }`}
            >
              Unstaged / Pending Only ({filterCounts.strictlyPending})
            </button>
            <button
              id="manifest-filter-ready-btn"
              type="button"
              onClick={() => setFilterMode('ready')}
              className={`px-3 py-1.5 rounded-lg font-black transition cursor-pointer ${
                filterMode === 'ready'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-blue-800 hover:bg-blue-50'
              }`}
            >
              Ready for Fitting ({filterCounts.readyForFitting})
            </button>
          </div>

          {/* View Mode Switcher & Secondary Export Controls */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center bg-white border border-slate-200 p-1 rounded-xl text-xs">
              <button
                id="manifest-view-a4-sheet-btn"
                type="button"
                onClick={() => setViewMode('a4_sheet')}
                className={`px-3 py-1.5 rounded-lg font-black transition cursor-pointer flex items-center gap-1.5 ${
                  viewMode === 'a4_sheet'
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Printable A4 Summary Sheet</span>
              </button>
              <button
                id="manifest-view-interactive-btn"
                type="button"
                onClick={() => setViewMode('interactive_table')}
                className={`px-3 py-1.5 rounded-lg font-black transition cursor-pointer flex items-center gap-1.5 ${
                  viewMode === 'interactive_table'
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <CheckSquare className="w-3.5 h-3.5" />
                <span>Interactive Staging Checklist</span>
              </button>
            </div>

            <button
              id="manifest-export-csv-btn"
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 px-3 py-2 rounded-xl transition cursor-pointer"
              title="Export Daily Manifest to CSV"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>CSV</span>
            </button>

            <button
              id="manifest-copy-summary-btn"
              type="button"
              onClick={handleCopySummary}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-300 px-3 py-2 rounded-xl transition cursor-pointer"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-slate-500" />
              )}
              <span>{copied ? 'Copied!' : 'Copy Text'}</span>
            </button>
          </div>
        </div>

        {/* Shift & Supervisor Customization Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
          <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-slate-200">
            <Clock className="w-4 h-4 text-blue-600 shrink-0" />
            <div className="flex-1 min-w-0">
              <label className="text-[10px] font-black uppercase text-slate-400 block">
                Shop Floor Shift Window
              </label>
              <select
                value={shiftLabel}
                onChange={(e) => setShiftLabel(e.target.value)}
                className="w-full text-xs font-bold text-slate-900 bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="Full Day Shop Floor Manifest (08:00 – 17:30)">
                  Full Day Shop Floor Manifest (08:00 – 17:30)
                </option>
                <option value="Morning Fitting Shift (08:00 – 12:30)">
                  Morning Fitting Shift (08:00 – 12:30)
                </option>
                <option value="Afternoon Fitting Shift (12:30 – 17:30)">
                  Afternoon Fitting Shift (12:30 – 17:30)
                </option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-slate-200">
            <UserCheck className="w-4 h-4 text-indigo-600 shrink-0" />
            <div className="flex-1 min-w-0">
              <label className="text-[10px] font-black uppercase text-slate-400 block">
                Shift Lead / Bay Supervisor
              </label>
              <input
                type="text"
                value={supervisorName}
                onChange={(e) => setSupervisorName(e.target.value)}
                className="w-full text-xs font-bold text-slate-900 bg-transparent focus:outline-none"
                placeholder="Enter supervisor name..."
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-xl border border-slate-200">
            <div className="flex items-center gap-1.5">
              <Sliders className="w-4 h-4 text-slate-500" />
              <span className="text-[10px] font-black uppercase text-slate-500">A4 Layout:</span>
              <button
                type="button"
                onClick={() => setDensityMode(densityMode === 'normal' ? 'compact' : 'normal')}
                className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-800 transition cursor-pointer"
              >
                {densityMode === 'normal' ? 'Standard Spacing' : 'Compact Dense'}
              </button>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setZoomScale((z) => Math.max(75, z - 10))}
                className="p-1 rounded hover:bg-slate-100 text-slate-600 cursor-pointer"
                title="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] font-mono font-bold text-slate-700 w-9 text-center">
                {zoomScale}%
              </span>
              <button
                type="button"
                onClick={() => setZoomScale((z) => Math.min(120, z + 10))}
                className="p-1 rounded hover:bg-slate-100 text-slate-600 cursor-pointer"
                title="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Highlighted Shop Floor KPIs: Pending Orders, Total Tyre Count, Total Services Requested */}
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 text-xs">
          <div
            data-testid="manifest-kpi-pending-orders"
            className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs"
          >
            <span className="text-[10px] text-slate-500 font-black uppercase tracking-wider block">
              Pending Orders
            </span>
            <span className="text-xl font-black text-slate-900">{totals.totalOrders}</span>
            <span className="text-[10px] text-slate-400 block mt-0.5"> Compiled for Shop Floor</span>
          </div>

          <div
            data-testid="manifest-kpi-total-tyres"
            className="bg-blue-50/80 p-3 rounded-xl border border-blue-200 shadow-2xs"
          >
            <span className="text-[10px] text-blue-800 font-black uppercase tracking-wider block">
              Total Tyre Count
            </span>
            <span className="text-xl font-black text-blue-700">{totals.totalTyres} Tyres</span>
            <span className="text-[10px] text-blue-600 font-bold block mt-0.5">
              {totals.newTyresCount} New • {totals.usedTyresCount} Used
            </span>
          </div>

          <div
            data-testid="manifest-kpi-total-services"
            className="bg-indigo-50/80 p-3 rounded-xl border border-indigo-200 shadow-2xs"
          >
            <span className="text-[10px] text-indigo-800 font-black uppercase tracking-wider block">
              Total Services Req.
            </span>
            <span className="text-xl font-black text-indigo-700">
              {totals.totalServicesRequested} Services
            </span>
            <span className="text-[10px] text-indigo-600 font-bold block mt-0.5">
              Est. ~{totals.estimatedMinutes} mins bay time
            </span>
          </div>

          <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
            <span className="text-[10px] text-slate-500 font-black uppercase tracking-wider block">
              Mount & Balance
            </span>
            <span className="text-lg font-black text-emerald-700">{totals.totalMounting}</span>
            <span className="text-[10px] text-slate-400 block mt-0.5">Wheel units to balance</span>
          </div>

          <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
            <span className="text-[10px] text-slate-500 font-black uppercase tracking-wider block">
              New Valve Stems
            </span>
            <span className="text-lg font-black text-purple-700">{totals.totalValves}</span>
            <span className="text-[10px] text-slate-400 block mt-0.5">High-pressure stems</span>
          </div>

          <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
            <span className="text-[10px] text-slate-500 font-black uppercase tracking-wider block">
              Eco-Disposal
            </span>
            <span className="text-lg font-black text-amber-700">{totals.totalShredding}</span>
            <span className="text-[10px] text-slate-400 block mt-0.5">Casings to shred</span>
          </div>
        </div>
      </div>

      {/* Main Body: Printable A4 Sheet View OR Interactive Staging Table */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-100">
        {viewMode === 'interactive_table' ? (
          <div className="space-y-4 max-w-5xl mx-auto no-print">
            <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
              <div>
                <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-blue-600" />
                  <span>Interactive Shop Floor Staging & Bay Assignment</span>
                </h4>
                <p className="text-xs text-slate-500">
                  Check off rack pulling, rim inspection, and torque verification below. All checkmarks sync directly onto the printable A4 manifest sheet.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewMode('a4_sheet')}
                className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition cursor-pointer flex items-center gap-1.5"
              >
                <FileText className="w-3.5 h-3.5 text-blue-400" />
                <span>View Formatted A4 Sheet</span>
              </button>
            </div>

            {manifestOrders.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 text-center py-16 space-y-2">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
                <p className="font-bold text-slate-800">All caught up! No pending orders match this filter.</p>
                <p className="text-xs text-slate-400">All pending orders have been completed or dispatched.</p>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-900 text-white font-bold text-[11px] uppercase tracking-wider">
                      <th className="p-3 w-10">#</th>
                      <th className="p-3">Order & Bay</th>
                      <th className="p-3">Customer & Vehicle</th>
                      <th className="p-3">Tyres Required ({totals.totalTyres})</th>
                      <th className="p-3">Services Requested ({totals.totalServicesRequested})</th>
                      <th className="p-3">Shop Floor Checklist</th>
                      {onUpdateOrderStatus && <th className="p-3 text-right">Quick Status</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {manifestOrders.map((order, idx) => {
                      const check = getOrderChecklist(order.id, idx);
                      const dispatchStatus = order.dispatchStatus || 'Pending';

                      return (
                        <tr key={order.id} className="hover:bg-slate-50/80 transition">
                          <td className="p-3 font-black text-slate-400">{idx + 1}</td>
                          <td className="p-3 space-y-1.5">
                            <span className="font-mono font-black text-xs bg-blue-50 text-[#0984E3] px-2 py-0.5 rounded border border-blue-200 block w-max">
                              #{order.reservationCode}
                            </span>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border inline-block ${
                                dispatchStatus === 'Ready for Fitting'
                                  ? 'bg-blue-100 text-blue-800 border-blue-300'
                                  : 'bg-amber-100 text-amber-800 border-amber-300'
                              }`}
                            >
                              {dispatchStatus}
                            </span>
                            <div>
                              <select
                                value={check.assignedBay}
                                onChange={(e) => updateAssignedBay(order.id, idx, e.target.value)}
                                className="text-[10px] font-bold bg-slate-100 border border-slate-300 rounded px-1.5 py-0.5 text-slate-700"
                              >
                                <option value="Bay #1 (Main Lift)">Bay #1 (Main Lift)</option>
                                <option value="Bay #2 (Fast-Lane)">Bay #2 (Fast-Lane)</option>
                                <option value="Roadside Mobile Van">Roadside Mobile Van</option>
                              </select>
                            </div>
                          </td>

                          <td className="p-3 space-y-0.5">
                            <div className="font-extrabold text-slate-900">{order.customerName}</div>
                            <div className="text-slate-600 font-mono text-[11px]">{order.customerPhone}</div>
                            <div className="text-[11px] text-slate-500 font-semibold">
                              🚗 {order.vehicleInfo || 'Standard Vehicle'}
                            </div>
                            <div className="text-[10px] text-blue-700 font-bold">
                              Slot: {order.preferredDate || 'Today'}
                            </div>
                          </td>

                          <td className="p-3 space-y-1">
                            {(order.items || []).map((it, itIdx) => (
                              <div key={itIdx} className="text-slate-800 text-[11px]">
                                <strong className="text-blue-700 font-black">{it.quantity}x</strong>{' '}
                                <span className="font-bold">
                                  {it.tyre?.brand} {it.tyre?.modelName}
                                </span>{' '}
                                <span className="font-mono text-slate-600">({it.tyre?.size})</span>{' '}
                                <span
                                  className={`text-[9px] font-black px-1.5 py-0.2 rounded uppercase ${
                                    it.tyre?.condition === 'new'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-amber-100 text-amber-800'
                                  }`}
                                >
                                  {it.tyre?.condition === 'new' ? 'NEW' : 'USED'}
                                </span>
                              </div>
                            ))}
                          </td>

                          <td className="p-3 space-y-1">
                            {(order.items || []).map((it, iIdx) => {
                              const q = it.quantity || 1;
                              return (
                                <div key={iIdx} className="flex flex-wrap gap-1">
                                  {it.includeMounting && (
                                    <span className="text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200 px-1.5 py-0.5 rounded">
                                      {q}x Mounting
                                    </span>
                                  )}
                                  {it.includeNewValves && (
                                    <span className="text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200 px-1.5 py-0.5 rounded">
                                      {q}x Valves
                                    </span>
                                  )}
                                  {it.includeShredding && (
                                    <span className="text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 px-1.5 py-0.5 rounded">
                                      {q}x Eco-Disposal
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </td>

                          <td className="p-3 space-y-1.5 text-[11px]">
                            <button
                              type="button"
                              onClick={() => toggleCheckItem(order.id, idx, 'rackPulled')}
                              className="flex items-center gap-1.5 text-slate-700 hover:text-slate-950 font-semibold cursor-pointer"
                            >
                              {check.rackPulled ? (
                                <CheckSquare className="w-4 h-4 text-emerald-600" />
                              ) : (
                                <Square className="w-4 h-4 text-slate-400" />
                              )}
                              <span className={check.rackPulled ? 'line-through text-slate-400' : ''}>
                                Rack Pulled
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleCheckItem(order.id, idx, 'qcPassed')}
                              className="flex items-center gap-1.5 text-slate-700 hover:text-slate-950 font-semibold cursor-pointer"
                            >
                              {check.qcPassed ? (
                                <CheckSquare className="w-4 h-4 text-emerald-600" />
                              ) : (
                                <Square className="w-4 h-4 text-slate-400" />
                              )}
                              <span className={check.qcPassed ? 'line-through text-slate-400' : ''}>
                                Tread & Bead QC
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleCheckItem(order.id, idx, 'mountedTorqued')}
                              className="flex items-center gap-1.5 text-slate-700 hover:text-slate-950 font-semibold cursor-pointer"
                            >
                              {check.mountedTorqued ? (
                                <CheckSquare className="w-4 h-4 text-emerald-600" />
                              ) : (
                                <Square className="w-4 h-4 text-slate-400" />
                              )}
                              <span className={check.mountedTorqued ? 'line-through text-slate-400' : ''}>
                                Mounted & Torqued
                              </span>
                            </button>
                          </td>

                          {onUpdateOrderStatus && (
                            <td className="p-3 text-right space-y-1">
                              {dispatchStatus !== 'Ready for Fitting' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onUpdateOrderStatus(order.id, 'Ready for Fitting');
                                    showToast(`Order #${order.reservationCode} marked Ready for Fitting`);
                                  }}
                                  className="block ml-auto px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-black transition cursor-pointer"
                                >
                                  ⚡ Mark Ready
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  onUpdateOrderStatus(order.id, 'Completed');
                                  showToast(`Order #${order.reservationCode} marked Completed`);
                                }}
                                className="block ml-auto px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black transition cursor-pointer"
                              >
                                ✓ Complete Order
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : null}

        {/* Calibrated ISO A4 Printable Sheet (Always in DOM so window.print() prints A4 cleanly!) */}
        <div
          className={`flex flex-col items-center overflow-x-auto ${
            viewMode === 'interactive_table' ? 'print-only' : ''
          }`}
        >
          <div
            id="daily-manifest-print-sheet"
            data-testid="daily-manifest-a4-sheet"
            className="daily-manifest-a4-sheet bg-white text-slate-900 shadow-2xl rounded-xs border border-slate-300 origin-top transition-transform flex flex-col justify-between"
            style={{
              width: '210mm',
              minHeight: '297mm',
              padding: '10mm',
              transform: `scale(${zoomScale / 100})`,
              transformOrigin: 'top center',
              boxSizing: 'border-box'
            }}
          >
            <div>
              {/* Official A4 Manifest Header */}
              <div className="header border-b-2 border-slate-900 pb-2.5 mb-3 flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="bg-slate-900 text-white font-black text-[9.5px] px-2 py-0.5 rounded tracking-wider uppercase">
                      Official A4 Shop Floor Daily Manifest
                    </span>
                    <span className="text-[9.5px] text-slate-500 font-mono font-bold">
                      DOC-A4-MANIFEST-{new Date().toISOString().slice(0, 10)}
                    </span>
                  </div>
                  <h1 className="text-xl font-black uppercase tracking-tight text-slate-900 mt-1">
                    MAX EXECUTIVE TIRES — SHOP FLOOR DAILY MANIFEST
                  </h1>
                  <p className="text-[10px] text-slate-600 font-medium leading-tight">
                    Maranatha Square, Main Highway, Pichelin, Dominica • Workshop Fitting Bays & Rack Staging • Tel: (767) 616-0155
                  </p>
                  <div className="text-[9.5px] text-slate-700 mt-1 flex items-center gap-4">
                    <span>
                      <strong>Shift:</strong> {shiftLabel}
                    </span>
                    <span>
                      <strong>Supervisor:</strong> {supervisorName}
                    </span>
                  </div>
                </div>

                <div className="text-right text-[10px] text-slate-600 shrink-0">
                  <div className="font-black text-slate-900 text-[11px]">
                    {new Date().toLocaleDateString('en-GB', {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric'
                    })}
                  </div>
                  <div>Generated: {new Date().toLocaleTimeString()}</div>
                  <div className="text-[9px] text-slate-500 mt-0.5">
                    Scope: <strong className="uppercase">{filterMode.replace('_', ' ')}</strong>
                  </div>
                </div>
              </div>

              {/* A4 Summary KPI Strip (Pending Orders, Total Tyre Count, Total Services Requested, Service Breakdown) */}
              <div className="kpis grid grid-cols-6 gap-2 mb-3">
                <div className="kpi bg-slate-50 border border-slate-300 p-2 rounded text-center">
                  <div className="text-[8px] font-black uppercase text-slate-500 tracking-wider">
                    Pending Orders
                  </div>
                  <div className="text-base font-black text-slate-900 leading-tight">
                    {totals.totalOrders}
                  </div>
                  <div className="text-[7.5px] text-slate-500">To Stage & Fit</div>
                </div>

                <div className="kpi bg-blue-50/70 border border-blue-300 p-2 rounded text-center">
                  <div className="text-[8px] font-black uppercase text-blue-900 tracking-wider">
                    Total Tyre Count
                  </div>
                  <div className="text-base font-black text-blue-900 leading-tight">
                    {totals.totalTyres}
                  </div>
                  <div className="text-[7.5px] text-blue-700 font-semibold">
                    {totals.newTyresCount} New / {totals.usedTyresCount} Used
                  </div>
                </div>

                <div className="kpi bg-indigo-50/70 border border-indigo-300 p-2 rounded text-center">
                  <div className="text-[8px] font-black uppercase text-indigo-900 tracking-wider">
                    Total Services Req.
                  </div>
                  <div className="text-base font-black text-indigo-900 leading-tight">
                    {totals.totalServicesRequested}
                  </div>
                  <div className="text-[7.5px] text-indigo-700 font-semibold">
                    ~{totals.estimatedMinutes} mins bay time
                  </div>
                </div>

                <div className="kpi bg-slate-50 border border-slate-300 p-2 rounded text-center">
                  <div className="text-[8px] font-black uppercase text-slate-500 tracking-wider">
                    Mount & Balance
                  </div>
                  <div className="text-base font-black text-slate-900 leading-tight">
                    {totals.totalMounting}
                  </div>
                  <div className="text-[7.5px] text-slate-500">Wheel units</div>
                </div>

                <div className="kpi bg-slate-50 border border-slate-300 p-2 rounded text-center">
                  <div className="text-[8px] font-black uppercase text-slate-500 tracking-wider">
                    Valve Stems
                  </div>
                  <div className="text-base font-black text-slate-900 leading-tight">
                    {totals.totalValves}
                  </div>
                  <div className="text-[7.5px] text-slate-500">New stems</div>
                </div>

                <div className="kpi bg-slate-50 border border-slate-300 p-2 rounded text-center">
                  <div className="text-[8px] font-black uppercase text-slate-500 tracking-wider">
                    Eco-Shredding
                  </div>
                  <div className="text-base font-black text-emerald-900 leading-tight">
                    {totals.totalShredding}
                  </div>
                  <div className="text-[7.5px] text-slate-500">Old casings</div>
                </div>
              </div>

              {/* Main Pending Orders Table on A4 Sheet */}
              <table className="w-full border-collapse border border-slate-300 mb-3.5 text-[9.5px]">
                <thead>
                  <tr className="bg-slate-900 text-white uppercase text-[8px] tracking-wider">
                    <th className="border border-slate-900 p-1.5 text-center w-[24px]">#</th>
                    <th className="border border-slate-900 p-1.5 text-left w-[76px]">Order & Bay</th>
                    <th className="border border-slate-900 p-1.5 text-left w-[125px]">Customer & Vehicle</th>
                    <th className="border border-slate-900 p-1.5 text-left w-[68px]">Slot</th>
                    <th className="border border-slate-900 p-1.5 text-left">
                      Tyres to Pull & Mount (Brand, Size, SKU)
                    </th>
                    <th className="border border-slate-900 p-1.5 text-left w-[85px]">Services Req.</th>
                    <th className="border border-slate-900 p-1.5 text-left w-[68px]">Payment</th>
                    <th className="border border-slate-900 p-1.5 text-left w-[122px]">
                      Shop Floor Sign-Off
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {manifestOrders.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-6 text-center text-slate-500 font-medium">
                        No pending shop floor orders match the selected filter.
                      </td>
                    </tr>
                  ) : (
                    manifestOrders.map((order, idx) => {
                      const isPaid = order.paymentStatus === 'Confirmed';
                      const status = order.dispatchStatus || 'Pending';
                      const check = getOrderChecklist(order.id, idx);

                      const orderServices: string[] = [];
                      let orderServiceCount = 0;
                      (order.items || []).forEach((i) => {
                        const q = i.quantity || 1;
                        if (i.includeMounting) {
                          orderServices.push(`${q}x Mounting`);
                          orderServiceCount += q;
                        }
                        if (i.includeNewValves) {
                          orderServices.push(`${q}x Valves`);
                          orderServiceCount += q;
                        }
                        if (i.includeShredding) {
                          orderServices.push(`${q}x Eco-Shred`);
                          orderServiceCount += q;
                        }
                      });

                      const padClass = densityMode === 'compact' ? 'py-1 px-1.5' : 'py-1.5 px-1.5';

                      return (
                        <tr
                          key={order.id}
                          className={`border-b border-slate-300 avoid-break ${
                            idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'
                          }`}
                        >
                          <td className={`border border-slate-300 font-black text-center align-top ${padClass}`}>
                            {idx + 1}
                          </td>

                          <td className={`border border-slate-300 align-top ${padClass}`}>
                            <div className="font-mono font-black text-slate-900 text-[10px]">
                              {order.reservationCode}
                            </div>
                            <span
                              className={`inline-block text-[7.5px] font-black uppercase px-1 py-0.5 rounded mt-0.5 ${
                                status.includes('Ready')
                                  ? 'bg-blue-100 text-blue-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {status}
                            </span>
                            <div className="text-[7.5px] text-slate-500 font-bold mt-0.5">
                              {check.assignedBay}
                            </div>
                          </td>

                          <td className={`border border-slate-300 align-top leading-tight ${padClass}`}>
                            <div className="font-bold text-slate-900">{order.customerName}</div>
                            <div className="text-slate-600 text-[8.5px] font-mono">{order.customerPhone}</div>
                            <div className="text-slate-600 text-[8.5px] font-medium mt-0.5">
                              🚗 {order.vehicleInfo || 'Standard'}
                            </div>
                          </td>

                          <td className={`border border-slate-300 align-top text-[9px] font-semibold text-slate-800 ${padClass}`}>
                            {order.preferredDate || 'Today'}
                          </td>

                          <td className={`border border-slate-300 align-top leading-tight ${padClass}`}>
                            <div className="space-y-0.5">
                              {(order.items || []).map((it, itemIdx) => {
                                const sku = it.tyre ? getTyreSkuCode(it.tyre) : 'SKU-STD';
                                return (
                                  <div key={itemIdx} className="text-slate-900">
                                    <span className="font-black text-blue-900">{it.quantity}x</span>{' '}
                                    <span className="font-bold">{it.tyre?.brand}</span>{' '}
                                    {it.tyre?.modelName || ''}{' '}
                                    <span className="font-mono font-bold text-slate-800">
                                      ({it.tyre?.size})
                                    </span>{' '}
                                    <span className="text-[8px] font-mono text-slate-500">[{sku}]</span>{' '}
                                    <span className="text-[8px] font-bold uppercase text-slate-600">
                                      ({it.tyre?.condition || 'Used'})
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </td>

                          <td className={`border border-slate-300 align-top text-[8.5px] font-semibold text-slate-700 ${padClass}`}>
                            {orderServices.length > 0 ? (
                              <div className="space-y-0.5">
                                {orderServices.map((s, si) => (
                                  <div key={si}>• {s}</div>
                                ))}
                                <div className="text-[7.5px] font-black text-indigo-800 pt-0.5">
                                  ({orderServiceCount} ops)
                                </div>
                              </div>
                            ) : (
                              <span className="text-slate-400">Tyres Only</span>
                            )}
                          </td>

                          <td className={`border border-slate-300 align-top ${padClass}`}>
                            <span
                              className={`inline-block text-[7.5px] font-black uppercase px-1 py-0.5 rounded leading-none ${
                                isPaid ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                              }`}
                            >
                              {isPaid ? 'CONFIRMED' : 'DUE AT SHOP'}
                            </span>
                            <div className="font-black text-slate-900 mt-1 text-[10px]">
                              EC$ {order.totalXCD}
                            </div>
                          </td>

                          <td className={`border border-slate-300 align-top text-[8px] text-slate-700 space-y-0.5 ${padClass}`}>
                            <div className="flex items-center gap-1.5">
                              <span className="inline-flex items-center justify-center w-3 h-3 border border-slate-500 rounded-2xs bg-white font-bold text-[8px]">
                                {check.rackPulled ? '✓' : ''}
                              </span>
                              <span>Rack Pulled</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className="inline-flex items-center justify-center w-3 h-3 border border-slate-500 rounded-2xs bg-white font-bold text-[8px]">
                                {check.qcPassed ? '✓' : ''}
                              </span>
                              <span>Bead & Rim QC</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className="inline-flex items-center justify-center w-3 h-3 border border-slate-500 rounded-2xs bg-white font-bold text-[8px]">
                                {check.mountedTorqued ? '✓' : ''}
                              </span>
                              <span>Torqued (100 lb·ft)</span>
                            </div>
                            <div className="text-[7.5px] text-slate-500 pt-0.5 border-t border-slate-200">
                              Tech: ____________
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                {manifestOrders.length > 0 && (
                  <tfoot>
                    <tr className="bg-slate-900 text-white font-black text-[9px] avoid-break">
                      <td colSpan={4} className="border border-slate-900 p-1.5 text-right uppercase tracking-wider">
                        SHOP FLOOR TOTALS ({totals.totalOrders} Pending Orders):
                      </td>
                      <td className="border border-slate-900 p-1.5 text-blue-200">
                        TOTAL TYRE COUNT: {totals.totalTyres} Tyres ({totals.newTyresCount} New / {totals.usedTyresCount} Used)
                      </td>
                      <td className="border border-slate-900 p-1.5 text-emerald-200">
                        {totals.totalServicesRequested} Services
                      </td>
                      <td className="border border-slate-900 p-1.5 text-amber-200">
                        EC$ {totals.totalRevenueXCD.toLocaleString()}
                      </td>
                      <td className="border border-slate-900 p-1.5 text-[8px] text-slate-300">
                        Est. Bay Time: ~{totals.estimatedMinutes}m
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>

              {/* Two-Column Shop Floor Summary: 1) Rack Puller Tyre Staging List & 2) Total Services Requested Breakdown */}
              <div className="grid grid-cols-2 gap-3 mb-4 avoid-break">
                {/* Left Box: Warehouse Rack Puller Tyre Summary */}
                <div className="tyre-summary-box border border-slate-300 bg-slate-50 p-2.5 rounded text-[9px]">
                  <div className="font-black uppercase tracking-wider text-slate-900 text-[8.5px] mb-1.5 flex items-center justify-between border-b border-slate-200 pb-1">
                    <span className="flex items-center gap-1">
                      <Layers className="w-3 h-3 text-blue-700" />
                      <span>1. Rack Puller Tyre Staging Summary</span>
                    </span>
                    <span className="text-blue-900 font-mono">
                      Total Tyre Count: {totals.totalTyres} Units
                    </span>
                  </div>
                  {totals.tyreSummary.length === 0 ? (
                    <div className="text-slate-400 italic">No tyres to pull.</div>
                  ) : (
                    <div className="space-y-1 text-slate-800">
                      {totals.tyreSummary.map((item, i) => (
                        <div key={i} className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="inline-block w-2.5 h-2.5 border border-slate-400 rounded-2xs bg-white shrink-0" />
                            <span className="font-black text-blue-900">{item.qty}x</span>
                            <span className="font-semibold truncate">{item.label}</span>
                          </div>
                          <span className="font-mono text-[8px] text-slate-500 shrink-0">
                            {item.sku}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Right Box: Total Services Requested Breakdown */}
                <div className="tyre-summary-box border border-slate-300 bg-slate-50 p-2.5 rounded text-[9px]">
                  <div className="font-black uppercase tracking-wider text-slate-900 text-[8.5px] mb-1.5 flex items-center justify-between border-b border-slate-200 pb-1">
                    <span className="flex items-center gap-1">
                      <Wrench className="w-3 h-3 text-indigo-700" />
                      <span>2. Shop Floor Services Requested Summary</span>
                    </span>
                    <span className="text-indigo-900 font-mono">
                      Total Services: {totals.totalServicesRequested} Ops
                    </span>
                  </div>
                  <div className="space-y-1 text-slate-700">
                    <div className="flex items-center justify-between">
                      <span>• Wheel Mounting & Dynamic Spin Balancing:</span>
                      <strong className="font-black text-slate-900">
                        {totals.totalMounting} Tyres
                      </strong>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>• New High-Pressure Valve Stems Installed:</span>
                      <strong className="font-black text-slate-900">
                        {totals.totalValves} Stems
                      </strong>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>• Eco-Tyre Shredding & Old Casing Disposal:</span>
                      <strong className="font-black text-slate-900">
                        {totals.totalShredding} Casings
                      </strong>
                    </div>
                    <div className="flex items-center justify-between pt-1 mt-1 border-t border-slate-200 font-black text-slate-900">
                      <span>TOTAL SERVICES REQUESTED ({totals.ordersWithServices} Orders):</span>
                      <span className="text-indigo-800">
                        {totals.totalServicesRequested} Services (~{totals.estimatedMinutes} mins)
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Official 3-Tier Workshop Sign-Off Footer */}
            <div className="signoff-section border-t border-dashed border-slate-400 pt-3 mt-auto">
              <div className="grid grid-cols-3 gap-6 text-[9px]">
                <div>
                  <div className="font-bold text-slate-900">
                    1. Shift Lead / Workshop Supervisor:
                  </div>
                  <div className="mt-6 border-b border-slate-800 w-full" />
                  <div className="text-[7.5px] text-slate-500 mt-1">
                    {supervisorName} • Signature & Time
                  </div>
                </div>

                <div>
                  <div className="font-bold text-slate-900">
                    2. Lead Tyre Fitting Technician:
                  </div>
                  <div className="mt-6 border-b border-slate-800 w-full" />
                  <div className="text-[7.5px] text-slate-500 mt-1">
                    Wheel Balancer & Torque Wrench Verification (90–110 lb·ft)
                  </div>
                </div>

                <div>
                  <div className="font-bold text-slate-900">
                    3. Front Desk / Counter Cashier:
                  </div>
                  <div className="mt-6 border-b border-slate-800 w-full" />
                  <div className="text-[7.5px] text-slate-500 mt-1">
                    Payment Clearance & Customer Key Release
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-[7.5px] text-slate-400 mt-3 pt-1.5 border-t border-slate-200">
                <span>Max Executive Tires • Maranatha Square, Pichelin, Dominica</span>
                <span>
                  Summary: {totals.totalOrders} Pending Orders • {totals.totalTyres} Tyres • {totals.totalServicesRequested} Services Requested
                </span>
                <span>ISO A4 Standard (210mm × 297mm)</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Action Footer */}
      <div className="bg-slate-50 border-t border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            Compiled <strong>{totals.totalOrders} pending orders</strong> •{' '}
            <strong className="text-blue-700">{totals.totalTyres} total tyres</strong> •{' '}
            <strong className="text-indigo-700">
              {totals.totalServicesRequested} total services requested
            </strong>
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {!inline && (
            <button
              type="button"
              onClick={onClose}
              className="text-xs font-bold bg-slate-200 hover:bg-slate-300 text-slate-800 px-4 py-2 rounded-xl transition cursor-pointer"
            >
              Close
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsPrintPreviewOpen(true)}
            className="inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs px-4 py-2 rounded-xl shadow-xs transition cursor-pointer"
          >
            <Eye className="w-4 h-4 text-blue-400" />
            <span>A4 Print Preview</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs px-4 py-2 rounded-xl shadow-xs transition cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download A4 PDF</span>
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs px-5 py-2 rounded-xl shadow-md transition cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print A4 Manifest</span>
          </button>
        </div>
      </div>

      {/* Dedicated Full-Screen A4 Print Preview Modal */}
      <DailyManifestPrintPreviewModal
        isOpen={isPrintPreviewOpen}
        onClose={() => setIsPrintPreviewOpen(false)}
        orders={orders}
        servicePrices={servicePrices}
      />
    </div>
  );

  if (inline) {
    return containerContent;
  }

  return (
    <div
      id="daily-manifest-modal-backdrop"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-200"
    >
      {containerContent}
    </div>
  );
};
