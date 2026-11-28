import React, { useState, useEffect, useMemo } from 'react';
import {
  QrCode,
  Download,
  Printer,
  Search,
  CheckSquare,
  Square,
  Plus,
  Minus,
  Layers,
  Tag,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Sliders,
  Eye,
  Grid,
  MapPin,
  Copy,
  Check,
  RefreshCw,
  Package,
  X,
  FileDown,
  Image as ImageIcon,
  Camera
} from 'lucide-react';
import { Tyre } from '../types';
import {
  getTyreSkuCode,
  getTyreRackBayCode,
  getFormattedQrPayload,
  generateCustomQrDataUrl,
  renderTyreQrRackStickerCanvas,
  downloadTyreQrStickerPng,
  generateQrRackStickersPdf,
  QrRackStickerConfig,
  QrStickerLayoutFormat,
  QrPayloadFormatType,
  DEFAULT_QR_RACK_STICKER_CONFIG,
} from '../utils/qrGenerator';
import { printHtmlViaIframe } from '../utils/printHelper';
import { playPrinterFeedSound } from '../utils/hardwareAudio';

export interface AdminQrRackLabelUtilityProps {
  tyres: Tyre[];
  initialSelectedTyre?: Tyre | null;
  initialSelectedIds?: string[];
  onClose?: () => void;
  onOpenQrScanner?: (tyreId?: string) => void;
  isModal?: boolean;
}

export const AdminQrRackLabelUtility: React.FC<AdminQrRackLabelUtilityProps> = ({
  tyres,
  initialSelectedTyre,
  initialSelectedIds,
  onClose,
  onOpenQrScanner,
  isModal = false,
}) => {
  // Configuration state
  const [config, setConfig] = useState<QrRackStickerConfig>(DEFAULT_QR_RACK_STICKER_CONFIG);

  // Per-tyre copy count map: tyreId -> number of stickers
  const [itemCopies, setItemCopies] = useState<Record<string, number>>({});

  // Per-tyre custom rack location override: tyreId -> rack bay string
  const [customRackMap, setCustomRackMap] = useState<Record<string, string>>({});

  // Search and filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'ALL' | 'new' | 'used' | 'low_stock'>('ALL');

  // Preview mode: 'sheet' (printable multi-sticker sheet) vs 'single' (high-DPI single sticker inspector)
  const [previewTab, setPreviewTab] = useState<'sheet' | 'single'>('sheet');
  const [activePreviewTyreId, setActivePreviewTyreId] = useState<string>(
    initialSelectedTyre?.id || tyres[0]?.id || ''
  );

  // Generated QR code URLs map for all tyres
  const [qrMap, setQrMap] = useState<Record<string, string>>({});

  // High-DPI single sticker canvas preview data URL
  const [singleStickerPreviewUrl, setSingleStickerPreviewUrl] = useState<string>('');
  const [isRenderingSingle, setIsRenderingSingle] = useState(false);

  // Action feedback state
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [downloadingSkuId, setDownloadingSkuId] = useState<string | null>(null);
  const [copiedSkuId, setCopiedSkuId] = useState<string | null>(null);

  const showNotification = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => {
      setStatusMessage((prev) => (prev === msg ? null : prev));
    }, 4500);
  };

  // Initialize selection and default copies
  useEffect(() => {
    const initialCopies: Record<string, number> = {};
    if (initialSelectedTyre) {
      tyres.forEach((t) => {
        initialCopies[t.id] = t.id === initialSelectedTyre.id ? 2 : 0;
      });
      setActivePreviewTyreId(initialSelectedTyre.id);
    } else if (initialSelectedIds && initialSelectedIds.length > 0) {
      tyres.forEach((t) => {
        initialCopies[t.id] = initialSelectedIds.includes(t.id) ? 1 : 0;
      });
      setActivePreviewTyreId(initialSelectedIds[0]);
    } else {
      tyres.forEach((t) => {
        initialCopies[t.id] = 1;
      });
      if (tyres[0]) setActivePreviewTyreId(tyres[0].id);
    }
    setItemCopies(initialCopies);
  }, [initialSelectedTyre, initialSelectedIds, tyres]);

  // Generate QR data URLs for all tyres whenever payloadType or errorCorrection changes
  useEffect(() => {
    let isMounted = true;
    async function buildAllQrCodes() {
      const nextMap: Record<string, string> = {};
      for (const tyre of tyres) {
        const payload = getFormattedQrPayload(tyre, config.payloadType);
        const url = await generateCustomQrDataUrl(payload, 200, config.errorCorrection);
        nextMap[tyre.id] = url;
      }
      if (isMounted) {
        setQrMap(nextMap);
      }
    }
    buildAllQrCodes();
    return () => {
      isMounted = false;
    };
  }, [tyres, config.payloadType, config.errorCorrection]);

  const activePreviewTyre = useMemo(() => {
    return tyres.find((t) => t.id === activePreviewTyreId) || tyres[0] || null;
  }, [tyres, activePreviewTyreId]);

  // Render high-DPI single sticker preview whenever activePreviewTyre or config changes
  useEffect(() => {
    let isMounted = true;
    if (!activePreviewTyre) return;

    setIsRenderingSingle(true);
    const customLoc =
      customRackMap[activePreviewTyre.id] ||
      getTyreRackBayCode(activePreviewTyre, config.rackZonePrefix);

    renderTyreQrRackStickerCanvas(activePreviewTyre, config, customLoc)
      .then((dataUrl) => {
        if (isMounted) {
          setSingleStickerPreviewUrl(dataUrl);
          setIsRenderingSingle(false);
        }
      })
      .catch(() => {
        if (isMounted) setIsRenderingSingle(false);
      });

    return () => {
      isMounted = false;
    };
  }, [activePreviewTyre, config, customRackMap]);

  // Filtered tyres list
  const filteredTyres = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return tyres.filter((t) => {
      if (filterMode === 'new' && t.condition !== 'new') return false;
      if (filterMode === 'used' && t.condition !== 'used') return false;
      if (filterMode === 'low_stock' && (t.stockCount ?? 0) >= 3) return false;

      if (!q) return true;
      const sku = getTyreSkuCode(t).toLowerCase();
      const rack = (
        customRackMap[t.id] || getTyreRackBayCode(t, config.rackZonePrefix)
      ).toLowerCase();

      return (
        t.size.toLowerCase().includes(q) ||
        t.brand.toLowerCase().includes(q) ||
        t.modelName.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q) ||
        sku.includes(q) ||
        rack.includes(q)
      );
    });
  }, [tyres, searchQuery, filterMode, customRackMap, config.rackZonePrefix]);

  // Expanded list of queued stickers to print/download
  const queuedStickerItems = useMemo(() => {
    const list: Array<{ tyre: Tyre; rackLocation: string; sku: string; qrUrl: string }> = [];
    tyres.forEach((tyre) => {
      const count = itemCopies[tyre.id] || 0;
      if (count <= 0) return;
      const sku = getTyreSkuCode(tyre);
      const rackLocation =
        customRackMap[tyre.id] || getTyreRackBayCode(tyre, config.rackZonePrefix);
      const qrUrl = qrMap[tyre.id] || '';
      for (let i = 0; i < count; i++) {
        list.push({ tyre, rackLocation, sku, qrUrl });
      }
    });
    return list;
  }, [tyres, itemCopies, customRackMap, config.rackZonePrefix, qrMap]);

  const selectedSkusCount = useMemo(() => {
    return Object.values(itemCopies).filter((c) => c > 0).length;
  }, [itemCopies]);

  const getRackLocationForTyre = (tyre: Tyre) => {
    return customRackMap[tyre.id] || getTyreRackBayCode(tyre, config.rackZonePrefix);
  };

  // Batch quantity presets
  const handleSetAllCopies = (count: number) => {
    const next: Record<string, number> = {};
    tyres.forEach((t) => {
      next[t.id] = count;
    });
    setItemCopies(next);
    showNotification(
      count > 0
        ? `Set ${count} custom rack sticker(s) for all ${tyres.length} tyre SKUs.`
        : 'Cleared all sticker selections.'
    );
  };

  const handleMatchStockQuantities = () => {
    const next: Record<string, number> = {};
    tyres.forEach((t) => {
      next[t.id] = Math.max(1, t.stockCount || 1);
    });
    setItemCopies(next);
    showNotification('Matched sticker quantities to live physical tyre stock counts!');
  };

  const handleSelectLowStockOnly = () => {
    const next: Record<string, number> = {};
    tyres.forEach((t) => {
      next[t.id] = (t.stockCount ?? 0) < 3 ? 2 : 0;
    });
    setItemCopies(next);
    showNotification('Selected low-stock SKUs (< 3 units) with 2 rack stickers each.');
  };

  const handleToggleSingleTyre = (tyreId: string) => {
    setItemCopies((prev) => ({
      ...prev,
      [tyreId]: (prev[tyreId] || 0) > 0 ? 0 : 1,
    }));
  };

  const handleAdjustCopyCount = (tyreId: string, delta: number) => {
    setItemCopies((prev) => ({
      ...prev,
      [tyreId]: Math.max(0, (prev[tyreId] || 0) + delta),
    }));
  };

  // Download single tyre SKU custom PNG sticker
  const handleDownloadSinglePng = async (tyre: Tyre) => {
    try {
      setDownloadingSkuId(tyre.id);
      const rackLoc = getRackLocationForTyre(tyre);
      const filename = await downloadTyreQrStickerPng(tyre, config, rackLoc);
      showNotification(`Downloaded high-DPI custom rack sticker PNG: ${filename}`);
    } catch (err) {
      console.error('Failed to download PNG sticker:', err);
    } finally {
      setDownloadingSkuId(null);
    }
  };

  // Download single tyre SKU PDF label
  const handleDownloadSinglePdf = async (tyre: Tyre) => {
    try {
      setDownloadingSkuId(tyre.id);
      const sku = getTyreSkuCode(tyre);
      const rackLoc = getRackLocationForTyre(tyre);
      const res = await generateQrRackStickersPdf(
        [{ tyre, copies: Math.max(1, itemCopies[tyre.id] || 1), rackLocation: rackLoc }],
        config,
        `qr-rack-label-${sku.toLowerCase()}.pdf`
      );
      showNotification(`Downloaded custom PDF label (${res.totalStickers} sticker) for ${sku}!`);
    } catch (err) {
      console.error('Failed to generate single SKU PDF:', err);
    } finally {
      setDownloadingSkuId(null);
    }
  };

  // Download batch PDF sheet for all selected tyre SKUs
  const handleDownloadBatchPdf = async () => {
    if (queuedStickerItems.length === 0) {
      showNotification('Please select at least 1 tyre SKU to generate a downloadable PDF sheet.');
      return;
    }

    try {
      setIsGeneratingPdf(true);
      const batchInput = tyres
        .filter((t) => (itemCopies[t.id] || 0) > 0)
        .map((tyre) => ({
          tyre,
          copies: itemCopies[tyre.id] || 1,
          rackLocation: getRackLocationForTyre(tyre),
        }));

      const result = await generateQrRackStickersPdf(batchInput, config);
      showNotification(
        `Downloaded ${result.filename} (${result.totalStickers} QR rack stickers across ${result.pageCount} page(s))!`
      );
    } catch (err) {
      console.error('Failed to generate batch QR rack PDF:', err);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  // Export QR SKU & Stock Rack Mapping to CSV
  const handleExportRackManifestCsv = () => {
    const headers = [
      'Standardized Tyre SKU',
      'Tyre ID',
      'Stock Rack Bay Location',
      'Tyre Size',
      'Brand',
      'Model Name',
      'Condition',
      'Retail Price (EC$)',
      'Retail Price (US$ Approx)',
      'Live Stock Count',
      'Sticker Copies Queued',
      'QR Code Encoded Payload',
    ];

    const escapeCsv = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;

    const rows = tyres.map((t) => {
      const sku = getTyreSkuCode(t);
      const rack = getRackLocationForTyre(t);
      const payload = getFormattedQrPayload(t, config.payloadType);
      return [
        escapeCsv(sku),
        escapeCsv(t.id),
        escapeCsv(rack),
        escapeCsv(t.size),
        escapeCsv(t.brand),
        escapeCsv(t.modelName),
        escapeCsv(t.condition === 'new' ? 'Brand New' : 'Inspected Used'),
        escapeCsv(t.priceXCD.toFixed(2)),
        escapeCsv((t.priceXCD / 2.7).toFixed(2)),
        escapeCsv(t.stockCount),
        escapeCsv(itemCopies[t.id] || 0),
        escapeCsv(payload),
      ].join(',');
    });

    const csvContent = [headers.map((h) => `"${h}"`).join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStr = new Date().toISOString().split('T')[0];
    const filename = `max-executive-qr-stock-rack-manifest-${dateStr}.csv`;
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showNotification(`Exported QR Stock Rack SKU Manifest (${tyres.length} SKUs) to ${filename}!`);
  };

  // Print custom stickers sheet via isolated print iframe
  const handlePrintStickersSheet = async () => {
    if (queuedStickerItems.length === 0) {
      showNotification('Please select at least one tyre SKU sticker to print.');
      return;
    }

    playPrinterFeedSound();

    const gridCols =
      config.layoutFormat === 'square_2x2'
        ? 'repeat(4, 1.9in)'
        : config.layoutFormat === 'thermal_roll'
        ? 'repeat(3, 2.5in)'
        : 'repeat(2, 4.0in)';

    const cardHeight =
      config.layoutFormat === 'square_2x2'
        ? '1.9in'
        : config.layoutFormat === 'heavy_bay_3x2'
        ? '2.35in'
        : config.layoutFormat === 'thermal_roll'
        ? '1.35in'
        : '2.0in';

    const cardsHtml = queuedStickerItems
      .map(({ tyre, rackLocation, sku, qrUrl }) => {
        const isSquare = config.layoutFormat === 'square_2x2';
        const condBadge =
          tyre.condition === 'new'
            ? `<span style="background:#0284c7;color:#fff;padding:2px 6px;border-radius:3px;font-size:8px;font-weight:900;">BRAND NEW</span>`
            : `<span style="background:#f59e0b;color:#0f172a;padding:2px 6px;border-radius:3px;font-size:8px;font-weight:900;">USED</span>`;

        if (isSquare) {
          return `
            <div class="qr-sticker-card" style="height:${cardHeight};display:flex;flex-direction:column;justify-content:space-between;align-items:center;text-align:center;padding:0.08in;box-sizing:border-box;border:${
              config.showCutGuides ? '1.5px dashed #334155' : 'none'
            };border-radius:6px;background:#fff;page-break-inside:avoid;">
              <div style="width:100%;background:#0f172a;color:#fff;font-size:7.5px;font-weight:900;padding:3px 4px;border-radius:3px;">
                MAX EXECUTIVE RACK QR
              </div>
              ${
                qrUrl
                  ? `<img src="${qrUrl}" alt="${sku}" style="width:0.86in;height:0.86in;object-fit:contain;margin:2px auto;" />`
                  : ''
              }
              <div style="font-family:monospace;font-size:8.5px;font-weight:900;color:#0f172a;background:#f1f5f9;padding:1px 6px;border-radius:3px;border:1px solid #cbd5e1;">
                ${sku}
              </div>
              <div style="font-size:14px;font-weight:900;color:#0f172a;line-height:1;">
                ${tyre.size}
              </div>
              <div style="font-size:7.5px;font-weight:800;color:#475569;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                ${tyre.brand.toUpperCase()} ${tyre.modelName}
              </div>
              <div style="width:100%;background:#0f172a;color:#34d399;font-family:monospace;font-size:7.5px;font-weight:900;padding:2px 4px;border-radius:3px;">
                ${config.showRackLocation ? rackLocation : sku}${
                  config.showPrice ? ` • EC$${tyre.priceXCD}` : ''
                }
              </div>
            </div>
          `;
        }

        return `
          <div class="qr-sticker-card" style="height:${cardHeight};display:flex;flex-direction:column;justify-content:space-between;padding:0.1in 0.12in;box-sizing:border-box;border:${
            config.showCutGuides ? '1.5px dashed #334155' : 'none'
          };border-radius:6px;background:#fff;page-break-inside:avoid;">
            <div style="background:#0f172a;color:#fff;padding:4px 8px;border-radius:4px;display:flex;align-items:center;justify-content:space-between;">
              <div>
                <span style="font-size:8.5px;font-weight:900;letter-spacing:0.4px;">MAX EXECUTIVE TIRES</span>
                <span style="font-size:7px;color:#38bdf8;font-weight:700;margin-left:6px;">• STOCK RACK STICKER</span>
              </div>
              ${config.showCondition ? condBadge : ''}
            </div>

            <div style="display:flex;align-items:center;gap:0.12in;flex:1;padding:4px 0;">
              ${
                qrUrl
                  ? `<div style="border:1px solid #cbd5e1;padding:3px;border-radius:4px;background:#fff;flex-shrink:0;">
                      <img src="${qrUrl}" alt="${sku}" style="width:1.15in;height:1.15in;display:block;" />
                    </div>`
                  : ''
              }
              <div style="flex:1;min-width:0;display:flex;flex-direction:column;justify-content:space-between;">
                <div style="background:#f1f5f9;border:1px solid #cbd5e1;padding:2px 6px;border-radius:3px;font-family:monospace;font-size:9.5px;font-weight:900;color:#0f172a;">
                  SKU: ${sku}
                </div>
                <div style="display:flex;align-items:baseline;justify-content:space-between;margin-top:3px;">
                  <div>
                    <div style="font-size:19px;font-weight:900;color:#0f172a;line-height:1;">${tyre.size}</div>
                    <div style="font-size:9px;font-weight:800;color:#334155;margin-top:2px;">
                      ${tyre.brand.toUpperCase()} ${tyre.modelName}
                    </div>
                  </div>
                  ${
                    config.showPrice
                      ? `<div style="text-align:right;background:#ecfdf5;border:1px solid #10b981;padding:2px 6px;border-radius:4px;">
                          <div style="font-size:12px;font-weight:900;color:#065f46;line-height:1;">EC$ ${tyre.priceXCD}</div>
                          <div style="font-size:7px;font-weight:700;color:#047857;">≈ US$ ${(tyre.priceXCD / 2.7).toFixed(0)}</div>
                        </div>`
                      : ''
                  }
                </div>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;margin-top:4px;">
                  ${
                    config.showRackLocation
                      ? `<span style="background:#0f172a;color:#38bdf8;font-family:monospace;font-size:8.5px;font-weight:900;padding:2px 6px;border-radius:3px;">
                          BAY: ${rackLocation}
                        </span>`
                      : ''
                  }
                  <span style="font-size:7.5px;font-weight:800;color:#475569;">
                    Stock: ${tyre.stockCount} • Rim ${tyre.rimDiameter}"
                  </span>
                </div>
              </div>
            </div>

            <div style="border-top:1px solid #e2e8f0;padding-top:2px;display:flex;justify-content:space-between;font-size:6.5px;font-family:monospace;color:#64748b;font-weight:700;">
              <span>SCAN QR TO LOOKUP SKU & UPDATE STOCK</span>
              <span>PICHELIN, DOMINICA</span>
            </div>
          </div>
        `;
      })
      .join('');

    const htmlDocument = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Max Executive Tires - Custom Stock Rack QR Stickers (${queuedStickerItems.length})</title>
          <style>
            @page {
              size: 8.5in 11in portrait;
              margin: 0.4in 0.2in;
            }
            body {
              margin: 0;
              padding: 0;
              background: #ffffff;
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            .sticker-sheet-grid {
              display: grid;
              grid-template-columns: ${gridCols};
              gap: 0.12in;
              justify-content: center;
              align-content: start;
            }
          </style>
        </head>
        <body>
          <div class="sticker-sheet-grid">
            ${cardsHtml}
          </div>
        </body>
      </html>
    `;

    await printHtmlViaIframe(
      htmlDocument,
      `Max Executive Tires - Stock Rack QR Stickers (${queuedStickerItems.length})`
    );
    showNotification(
      `Sent ${queuedStickerItems.length} custom QR rack sticker(s) to the workshop printer queue!`
    );
  };

  return (
    <div
      data-testid="admin-qr-rack-label-utility"
      className={`bg-white ${
        isModal
          ? 'rounded-3xl border-2 border-slate-300 shadow-2xl overflow-hidden'
          : 'rounded-2xl border border-slate-200 shadow-sm'
      } flex flex-col`}
    >
      {/* Top Utility Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white px-5 py-4 flex flex-wrap items-center justify-between gap-4 border-b border-slate-800">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-indigo-500/20 border border-indigo-400/40 flex items-center justify-center text-indigo-300 shadow-inner shrink-0">
            <QrCode className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base sm:text-lg font-black tracking-tight text-white">
                QR Code Stock Rack Label & Sticker Generator Utility
              </h3>
              <span className="text-[10px] font-black uppercase tracking-wider bg-indigo-500 text-white px-2.5 py-0.5 rounded-md shadow-2xs">
                300 DPI Custom Rack Stickers
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-md">
                {selectedSkusCount} SKUs • {queuedStickerItems.length} Stickers Queued
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-0.5">
              Generate downloadable PNG & PDF QR code labels for each tyre SKU with custom rack bay coordinates, pricing, and instant scanner compatibility.
            </p>
          </div>
        </div>

        {/* Top Header Quick Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          {onOpenQrScanner && (
            <button
              type="button"
              onClick={() => onOpenQrScanner(activePreviewTyre?.id)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs transition shadow-xs cursor-pointer active:scale-95"
              title="Open QR Code SKU Scanner to test scanning generated rack stickers"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Test in QR Scanner</span>
            </button>
          )}

          <button
            type="button"
            id="qr-utility-export-csv-btn"
            onClick={handleExportRackManifestCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold text-xs transition cursor-pointer"
            title="Download CSV manifest mapping each Tyre SKU to its Stock Rack Bay Location and QR Payload"
          >
            <FileText className="w-3.5 h-3.5 text-sky-400" />
            <span>Export Rack CSV</span>
          </button>

          <button
            type="button"
            id="qr-utility-download-all-pdf-btn"
            data-testid="qr-utility-download-all-pdf-btn"
            onClick={handleDownloadBatchPdf}
            disabled={isGeneratingPdf || queuedStickerItems.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-black text-xs transition shadow-md cursor-pointer active:scale-95"
            title="Download multi-label printable PDF sheet containing custom QR rack stickers for all selected tyre SKUs"
          >
            <Download className="w-4 h-4" />
            <span>
              {isGeneratingPdf
                ? 'Generating PDF...'
                : `Download Stickers PDF (${queuedStickerItems.length})`}
            </span>
          </button>

          <button
            type="button"
            id="qr-utility-print-sheet-btn"
            data-testid="qr-utility-print-sheet-btn"
            onClick={handlePrintStickersSheet}
            disabled={queuedStickerItems.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0984E3] hover:bg-blue-500 disabled:opacity-50 text-white font-black text-xs transition shadow-md cursor-pointer active:scale-95"
            title="Print custom QR code stock rack stickers sheet"
          >
            <Printer className="w-4 h-4" />
            <span>Print Rack Stickers ({queuedStickerItems.length})</span>
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition cursor-pointer"
              title="Close QR Label Utility"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Status Toast Banner */}
      {statusMessage && (
        <div className="bg-emerald-950 text-emerald-200 border-b border-emerald-700/60 px-5 py-2.5 text-xs font-bold flex items-center justify-between gap-2 animate-fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{statusMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-emerald-400 hover:text-white text-xs font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* Main 12-Column Workspace */}
      <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 bg-slate-50/60">
        {/* LEFT 5 COLUMNS: Tyre SKU List, Rack Bay Assignment & Individual Label Download */}
        <div className="lg:col-span-5 flex flex-col space-y-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
            <div>
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-indigo-600" />
                <span>1. Select Tyre SKUs & Assign Rack Bays ({filteredTyres.length})</span>
              </h4>
              <p className="text-[11px] text-slate-500">
                Download individual SKU stickers (.PNG / .PDF) or queue multiple SKUs for batch sheet printing.
              </p>
            </div>
          </div>

          {/* Search & Filter Controls */}
          <div className="space-y-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search SKU (MET-2055516), size (205/55R16), brand, or rack bay..."
                className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Filter & Batch Quantity Bar */}
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex items-center gap-1 flex-wrap">
                {(
                  [
                    { id: 'ALL', label: `All (${tyres.length})` },
                    { id: 'new', label: 'Brand New' },
                    { id: 'used', label: 'Used' },
                    { id: 'low_stock', label: '⚠️ Low (< 3)' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilterMode(tab.id)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase transition cursor-pointer ${
                      filterMode === tab.id
                        ? 'bg-indigo-600 text-white shadow-2xs'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleSetAllCopies(1)}
                  className="px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[10px] transition cursor-pointer"
                  title="Queue 1 sticker for every tyre SKU"
                >
                  1x All
                </button>
                <button
                  type="button"
                  onClick={handleMatchStockQuantities}
                  className="px-2 py-1 rounded-md bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-bold text-[10px] transition cursor-pointer"
                  title="Match sticker count to each tyre's physical stock count"
                >
                  Match Stock
                </button>
                <button
                  type="button"
                  onClick={handleSelectLowStockOnly}
                  className="px-2 py-1 rounded-md bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-bold text-[10px] transition cursor-pointer"
                  title="Select only low-stock SKUs (< 3 units)"
                >
                  Low &lt;3 Only
                </button>
                <button
                  type="button"
                  onClick={() => handleSetAllCopies(0)}
                  className="px-2 py-1 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[10px] transition cursor-pointer"
                  title="Clear all sticker quantities"
                >
                  Clear
                </button>
              </div>
            </div>
          </div>

          {/* Scrollable List of Tyre SKUs with Individual Downloadable Label Actions */}
          <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
            {filteredTyres.map((tyre) => {
              const sku = getTyreSkuCode(tyre);
              const copies = itemCopies[tyre.id] || 0;
              const isSelected = copies > 0;
              const isPreviewActive = activePreviewTyre?.id === tyre.id;
              const rackLocation = getRackLocationForTyre(tyre);
              const qrUrl = qrMap[tyre.id] || '';
              const isLowUnder3 = (tyre.stockCount ?? 0) < 3;

              return (
                <div
                  key={tyre.id}
                  data-testid={`qr-utility-sku-row-${tyre.id}`}
                  className={`p-3 rounded-xl border transition flex flex-col gap-2.5 ${
                    isPreviewActive
                      ? 'bg-indigo-50/70 border-indigo-500 ring-2 ring-indigo-500/20 shadow-xs'
                      : isSelected
                      ? 'bg-white border-slate-300 hover:border-indigo-300'
                      : 'bg-slate-50/60 border-slate-200 opacity-80 hover:opacity-100'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    {/* Checkbox + Mini QR Code Preview */}
                    <div className="flex items-start gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => handleToggleSingleTyre(tyre.id)}
                        className="mt-1 text-slate-500 hover:text-indigo-600 cursor-pointer shrink-0"
                        title={isSelected ? 'Remove SKU from batch sheet' : 'Include SKU in batch sheet'}
                      >
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 text-indigo-600" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-400" />
                        )}
                      </button>

                      {/* Mini QR Code Thumbnail (Click to inspect high-res) */}
                      <button
                        type="button"
                        onClick={() => {
                          setActivePreviewTyreId(tyre.id);
                          setPreviewTab('single');
                        }}
                        className="w-12 h-12 rounded-lg bg-white border border-slate-300 p-1 shrink-0 flex items-center justify-center hover:border-indigo-500 transition cursor-pointer shadow-2xs"
                        title="Click to inspect high-DPI custom rack sticker"
                      >
                        {qrUrl ? (
                          <img src={qrUrl} alt={sku} className="w-full h-full object-contain" />
                        ) : (
                          <QrCode className="w-6 h-6 text-slate-400" />
                        )}
                      </button>

                      {/* SKU, Size, Brand & Stock Info */}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono font-black text-[11px] bg-slate-900 text-white px-2 py-0.5 rounded">
                            {sku}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(sku);
                              setCopiedSkuId(tyre.id);
                              setTimeout(() => setCopiedSkuId(null), 1800);
                            }}
                            className="text-slate-400 hover:text-slate-700 p-0.5 rounded cursor-pointer"
                            title="Copy SKU code"
                          >
                            {copiedSkuId === tyre.id ? (
                              <Check className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                          <span
                            className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded ${
                              tyre.condition === 'new'
                                ? 'bg-blue-100 text-blue-900'
                                : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {tyre.condition === 'new' ? 'NEW' : 'USED'}
                          </span>
                          {isLowUnder3 && (
                            <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-200 text-amber-950 border border-amber-400">
                              ⚠️ Stock: {tyre.stockCount} (&lt;3)
                            </span>
                          )}
                        </div>

                        <div className="flex items-baseline gap-2 mt-1">
                          <span className="text-sm font-black text-slate-900 font-mono">
                            {tyre.size}
                          </span>
                          <span className="text-xs font-bold text-slate-700 truncate">
                            {tyre.brand} {tyre.modelName}
                          </span>
                        </div>

                        <div className="text-[11px] text-slate-500 font-semibold flex items-center gap-2 mt-0.5">
                          <span className="text-emerald-700 font-black">EC$ {tyre.priceXCD}</span>
                          <span>•</span>
                          <span>Stock: {tyre.stockCount} units</span>
                        </div>
                      </div>
                    </div>

                    {/* Copy Count Stepper */}
                    <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleAdjustCopyCount(tyre.id, -1)}
                        className="w-6 h-6 rounded bg-white hover:bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-xs transition cursor-pointer"
                        title="Decrease sticker copies"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-6 text-center font-mono font-black text-xs text-slate-900">
                        {copies}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleAdjustCopyCount(tyre.id, 1)}
                        className="w-6 h-6 rounded bg-white hover:bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-xs transition cursor-pointer"
                        title="Increase sticker copies"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {/* Bottom Row: Custom Rack Bay Coordinate Input + Direct Single SKU Download Buttons */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
                    <div className="flex items-center gap-1.5 flex-1 min-w-[160px]">
                      <MapPin className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                      <span className="text-[10px] font-black uppercase text-slate-500 shrink-0">
                        Rack Bay:
                      </span>
                      <input
                        type="text"
                        value={rackLocation}
                        onChange={(e) =>
                          setCustomRackMap((prev) => ({
                            ...prev,
                            [tyre.id]: e.target.value,
                          }))
                        }
                        placeholder="e.g. RACK-A • R16-01"
                        className="w-full px-2 py-1 rounded-md border border-slate-300 bg-white font-mono text-[11px] font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-600"
                        title="Customize physical stock rack bay or shelf bin label for this tyre SKU"
                      />
                    </div>

                    {/* Direct Per-SKU Downloadable Sticker Buttons */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        id={`download-sku-qr-png-${tyre.id}`}
                        data-testid={`download-sku-qr-png-${tyre.id}`}
                        onClick={() => handleDownloadSinglePng(tyre)}
                        disabled={downloadingSkuId === tyre.id}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-black text-[10px] transition shadow-2xs cursor-pointer active:scale-95"
                        title={`Download custom high-DPI PNG sticker for ${sku}`}
                      >
                        <Download className="w-3 h-3" />
                        <span>Download PNG</span>
                      </button>

                      <button
                        type="button"
                        id={`download-sku-qr-pdf-${tyre.id}`}
                        data-testid={`download-sku-qr-pdf-${tyre.id}`}
                        onClick={() => handleDownloadSinglePdf(tyre)}
                        disabled={downloadingSkuId === tyre.id}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold text-[10px] transition cursor-pointer active:scale-95"
                        title={`Download printable PDF label for ${sku}`}
                      >
                        <FileDown className="w-3 h-3 text-sky-400" />
                        <span>PDF</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setActivePreviewTyreId(tyre.id);
                          setPreviewTab('single');
                        }}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg font-bold text-[10px] transition cursor-pointer ${
                          isPreviewActive && previewTab === 'single'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                        }`}
                        title="Inspect & customize high-res sticker preview"
                      >
                        <Eye className="w-3 h-3" />
                        <span>Preview</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT 7 COLUMNS: Custom Rack Sticker Configuration & Live Printable Preview */}
        <div className="lg:col-span-7 flex flex-col space-y-4">
          {/* Sticker Layout & Content Customization Panel */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-indigo-600" />
                <span>2. Stock Rack Sticker Format & QR Encoding Options</span>
              </h4>
              <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                ✓ Compatible with Admin QR Code SKU Scanner
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Sticker Physical Dimension Preset */}
              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-600 block">
                  Sticker Size & Sheet Layout:
                </label>
                <select
                  value={config.layoutFormat}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      layoutFormat: e.target.value as QrStickerLayoutFormat,
                    }))
                  }
                  data-testid="qr-sticker-layout-select"
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                >
                  <option value="rack_2x4">4&quot; × 2&quot; Stock Rack Label (10/sheet)</option>
                  <option value="square_2x2">2&quot; × 2&quot; Square QR Rack Sticker (20/sheet)</option>
                  <option value="heavy_bay_3x2">4&quot; × 2.4&quot; Heavy-Duty Bay Tag (8/sheet)</option>
                  <option value="thermal_roll">2.5&quot; × 1.35&quot; Thermal Roll Sticker (21/sheet)</option>
                </select>
              </div>

              {/* QR Payload Format */}
              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-600 block">
                  QR Code Encoded Data:
                </label>
                <select
                  value={config.payloadType}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      payloadType: e.target.value as QrPayloadFormatType,
                    }))
                  }
                  data-testid="qr-sticker-payload-select"
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                >
                  <option value="product_url">Product &amp; Scanner URL (?tyre=ID&amp;sku=SKU)</option>
                  <option value="direct_sku">Direct SKU Code (e.g. MET-2055516-T1)</option>
                  <option value="json_metadata">JSON SKU Metadata (ID + SKU + Size + Price)</option>
                </select>
              </div>

              {/* Default Rack Zone Prefix */}
              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-600 block">
                  Default Rack Zone Prefix:
                </label>
                <input
                  type="text"
                  value={config.rackZonePrefix}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      rackZonePrefix: e.target.value,
                    }))
                  }
                  placeholder="RACK-A"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 font-mono text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>
            </div>

            {/* Sticker Field Visibility Toggles */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200/70 px-2.5 py-1.5 rounded-lg cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={config.showRackLocation}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, showRackLocation: e.target.checked }))
                  }
                  className="rounded text-indigo-600"
                />
                <span>Rack Bay Location</span>
              </label>

              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200/70 px-2.5 py-1.5 rounded-lg cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={config.showPrice}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, showPrice: e.target.checked }))
                  }
                  className="rounded text-indigo-600"
                />
                <span>Retail Price (EC$ / US$)</span>
              </label>

              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200/70 px-2.5 py-1.5 rounded-lg cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={config.showCondition}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, showCondition: e.target.checked }))
                  }
                  className="rounded text-indigo-600"
                />
                <span>Condition Badge</span>
              </label>

              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200/70 px-2.5 py-1.5 rounded-lg cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={config.showTreadAndSpecs}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, showTreadAndSpecs: e.target.checked }))
                  }
                  className="rounded text-indigo-600"
                />
                <span>Rim &amp; Load Specs</span>
              </label>

              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200/70 px-2.5 py-1.5 rounded-lg cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={config.showCutGuides}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, showCutGuides: e.target.checked }))
                  }
                  className="rounded text-indigo-600"
                />
                <span>Scissor Cut Guides</span>
              </label>
            </div>
          </div>

          {/* Preview Mode Switcher & Live Sticker Canvas / Sheet Preview */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs flex-1 flex flex-col overflow-hidden">
            <div className="px-4 py-3 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewTab('sheet')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer ${
                    previewTab === 'sheet'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <Grid className="w-3.5 h-3.5" />
                  <span>Printable Sticker Sheet ({queuedStickerItems.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPreviewTab('single')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer ${
                    previewTab === 'single'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>
                    Single SKU High-Res Sticker (
                    {activePreviewTyre ? getTyreSkuCode(activePreviewTyre) : 'SKU'})
                  </span>
                </button>
              </div>

              {activePreviewTyre && (
                <button
                  type="button"
                  id="qr-utility-download-single-png-btn"
                  data-testid="qr-utility-download-single-png-btn"
                  onClick={() => handleDownloadSinglePng(activePreviewTyre)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs transition cursor-pointer active:scale-95"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download {getTyreSkuCode(activePreviewTyre)} (.PNG)</span>
                </button>
              )}
            </div>

            {/* Preview Body */}
            {previewTab === 'single' && activePreviewTyre ? (
              <div className="p-5 bg-slate-100 flex-1 flex flex-col items-center justify-center space-y-4">
                <div className="w-full max-w-xl bg-white p-4 rounded-2xl border border-slate-300 shadow-lg flex flex-col items-center space-y-3">
                  <div className="w-full flex items-center justify-between text-xs text-slate-500 font-bold border-b border-slate-100 pb-2">
                    <span>
                      300 DPI Custom Rack Sticker Preview —{' '}
                      <strong className="text-slate-900">
                        {activePreviewTyre.brand} {activePreviewTyre.modelName} ({activePreviewTyre.size})
                      </strong>
                    </span>
                    <span className="font-mono text-indigo-700 font-black">
                      {getTyreSkuCode(activePreviewTyre)}
                    </span>
                  </div>

                  {isRenderingSingle ? (
                    <div className="py-16 text-xs font-bold text-slate-500 flex items-center gap-2">
                      <RefreshCw className="w-4 h-4 animate-spin text-indigo-600" />
                      <span>Rendering high-DPI sticker canvas...</span>
                    </div>
                  ) : singleStickerPreviewUrl ? (
                    <img
                      src={singleStickerPreviewUrl}
                      alt={`QR Rack Sticker for ${getTyreSkuCode(activePreviewTyre)}`}
                      data-testid="single-qr-sticker-canvas-img"
                      className="w-full max-h-[320px] object-contain rounded-lg border border-slate-200 shadow-sm"
                    />
                  ) : null}

                  <div className="w-full bg-slate-50 p-3 rounded-xl border border-slate-200 text-[11px] flex flex-wrap items-center justify-between gap-2">
                    <div className="truncate max-w-full">
                      <span className="font-bold text-slate-500 uppercase mr-1.5">Encoded QR Payload:</span>
                      <code className="font-mono font-bold text-indigo-900 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                        {getFormattedQrPayload(activePreviewTyre, config.payloadType)}
                      </code>
                    </div>
                  </div>

                  {/* Single Sticker Actions */}
                  <div className="w-full flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleDownloadSinglePng(activePreviewTyre)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs shadow-sm transition cursor-pointer active:scale-95"
                      >
                        <Download className="w-4 h-4" />
                        <span>Download Custom Sticker (.PNG)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDownloadSinglePdf(activePreviewTyre)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow-sm transition cursor-pointer active:scale-95"
                      >
                        <FileDown className="w-4 h-4 text-sky-400" />
                        <span>Download Label (.PDF)</span>
                      </button>
                    </div>

                    {onOpenQrScanner && (
                      <button
                        type="button"
                        onClick={() => onOpenQrScanner(activePreviewTyre.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 font-black text-xs transition cursor-pointer"
                      >
                        <QrCode className="w-4 h-4 text-emerald-600" />
                        <span>Simulate Scan in QR Scanner</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              /* Printable Multi-Sticker Sheet Preview */
              <div className="p-4 bg-slate-100 flex-1 overflow-y-auto max-h-[540px]">
                {queuedStickerItems.length === 0 ? (
                  <div className="bg-white rounded-2xl p-12 text-center border border-slate-200 space-y-3">
                    <QrCode className="w-10 h-10 text-slate-300 mx-auto" />
                    <p className="text-sm font-black text-slate-700">
                      No Tyre SKUs Selected for the Sticker Sheet
                    </p>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                      Check one or more tyre SKUs on the left or click &ldquo;1x All&rdquo; to populate your custom stock rack sticker sheet.
                    </p>
                    <button
                      type="button"
                      onClick={() => handleSetAllCopies(1)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white font-black text-xs shadow-sm hover:bg-indigo-500 transition cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Populate All Tyre SKUs (1 Sticker Each)</span>
                    </button>
                  </div>
                ) : (
                  <div
                    className={`bg-white p-4 sm:p-5 rounded-2xl border border-slate-300 shadow-inner grid gap-3 ${
                      config.layoutFormat === 'square_2x2'
                        ? 'grid-cols-2 sm:grid-cols-3'
                        : 'grid-cols-1 sm:grid-cols-2'
                    }`}
                  >
                    {queuedStickerItems.map(({ tyre, rackLocation, sku, qrUrl }, idx) => {
                      const isSquare = config.layoutFormat === 'square_2x2';
                      return (
                        <div
                          key={`${tyre.id}-${idx}`}
                          onClick={() => {
                            setActivePreviewTyreId(tyre.id);
                          }}
                          className={`bg-white rounded-xl p-3 transition cursor-pointer hover:shadow-md flex flex-col justify-between ${
                            config.showCutGuides
                              ? 'border-2 border-dashed border-slate-400'
                              : 'border border-slate-200'
                          } ${
                            activePreviewTyre?.id === tyre.id ? 'ring-2 ring-indigo-500' : ''
                          }`}
                        >
                          {/* Sticker Top Header */}
                          <div className="bg-slate-900 text-white px-2.5 py-1 rounded-md flex items-center justify-between gap-1">
                            <div className="truncate">
                              <span className="text-[9px] font-black tracking-wider uppercase">
                                MAX EXECUTIVE TIRES
                              </span>
                              {!isSquare && (
                                <span className="text-[8px] text-sky-400 font-bold ml-1.5">
                                  • RACK SKU
                                </span>
                              )}
                            </div>
                            {config.showCondition && (
                              <span
                                className={`text-[8px] font-black uppercase px-1.5 py-0.2 rounded shrink-0 ${
                                  tyre.condition === 'new'
                                    ? 'bg-sky-600 text-white'
                                    : 'bg-amber-400 text-slate-950'
                                }`}
                              >
                                {tyre.condition === 'new' ? 'NEW' : 'USED'}
                              </span>
                            )}
                          </div>

                          {/* Sticker Body */}
                          {isSquare ? (
                            <div className="flex flex-col items-center text-center py-2 space-y-1">
                              {qrUrl && (
                                <img
                                  src={qrUrl}
                                  alt={sku}
                                  className="w-20 h-20 object-contain border border-slate-200 rounded p-0.5"
                                />
                              )}
                              <span className="font-mono font-black text-[10px] bg-slate-100 text-slate-900 px-2 py-0.5 rounded border border-slate-300">
                                {sku}
                              </span>
                              <div className="text-base font-black text-slate-950 leading-none">
                                {tyre.size}
                              </div>
                              <div className="text-[10px] font-bold text-slate-600 truncate max-w-full">
                                {tyre.brand} {tyre.modelName}
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2.5 py-2">
                              {qrUrl && (
                                <div className="w-20 h-20 shrink-0 border border-slate-200 rounded-lg p-1 bg-white flex items-center justify-center">
                                  <img
                                    src={qrUrl}
                                    alt={sku}
                                    className="w-full h-full object-contain"
                                  />
                                </div>
                              )}
                              <div className="flex-1 min-w-0 space-y-1">
                                <div className="font-mono font-black text-[10px] bg-slate-100 text-slate-900 px-2 py-0.5 rounded border border-slate-300 truncate">
                                  SKU: {sku}
                                </div>
                                <div className="flex items-baseline justify-between gap-1">
                                  <span className="text-base font-black text-slate-950 font-mono leading-none">
                                    {tyre.size}
                                  </span>
                                  {config.showPrice && (
                                    <span className="text-xs font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                                      EC$ {tyre.priceXCD}
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] font-extrabold text-slate-700 truncate">
                                  {tyre.brand.toUpperCase()} {tyre.modelName}
                                </div>
                                {config.showRackLocation && (
                                  <div className="inline-block bg-slate-900 text-sky-300 font-mono font-black text-[9px] px-2 py-0.5 rounded">
                                    BAY: {rackLocation}
                                  </div>
                                )}
                              </div>
                            </div>
                          )}

                          {/* Sticker Footer with Quick Single Download */}
                          <div className="border-t border-slate-200 pt-1.5 flex items-center justify-between text-[9px] text-slate-500 font-mono">
                            <span>Stock: {tyre.stockCount}</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDownloadSinglePng(tyre);
                              }}
                              className="text-indigo-600 hover:text-indigo-800 font-sans font-black flex items-center gap-0.5 cursor-pointer"
                              title={`Download PNG sticker for ${sku}`}
                            >
                              <Download className="w-2.5 h-2.5" />
                              <span>PNG</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
