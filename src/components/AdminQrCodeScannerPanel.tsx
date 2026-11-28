import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  QrCode,
  Camera,
  Search,
  X,
  Plus,
  Minus,
  CheckCircle2,
  AlertTriangle,
  Package,
  Clock,
  Volume2,
  VolumeX,
  Sparkles,
  Upload,
  Filter,
  ShoppingBag,
  Copy,
  Check,
  Maximize2,
  Minimize2,
  RefreshCw
} from 'lucide-react';
import { Tyre } from '../types';
import {
  generateTyreQrDataUrl,
  getTyreProductUrl,
  getTyreSkuCode,
  matchTyreByQrOrSku
} from '../utils/qrGenerator';
import {
  getTyreBarcodeValue,
  generateTyreUpcA,
  formatUpcA,
  playScannerBeep
} from '../utils/barcodeGenerator';

export interface QrScanLogEntry {
  id: string;
  tyreId: string;
  sku: string;
  brand: string;
  modelName: string;
  size: string;
  formatType: string;
  rawPayload: string;
  timestamp: string;
  stockChangeNote?: string;
}

interface AdminQrCodeScannerPanelProps {
  tyres: Tyre[];
  onClose: () => void;
  onUpdateTyreStock?: (tyreId: string, newStock: number) => void;
  onUpdateTyrePrice?: (tyreId: string, newPriceXCD: number) => void;
  onAddToPos?: (tyre: Tyre) => void;
  onFilterTableBySku?: (skuQuery: string) => void;
  initialTyreId?: string | null;
}

export const AdminQrCodeScannerPanel: React.FC<AdminQrCodeScannerPanelProps> = ({
  tyres,
  onClose,
  onUpdateTyreStock,
  onAddToPos,
  onFilterTableBySku,
  initialTyreId
}) => {
  const [qrInput, setQrInput] = useState('');
  const [selectedTyreId, setSelectedTyreId] = useState<string | null>(
    initialTyreId || (tyres.length > 0 ? tyres[0].id : null)
  );
  const [exactStockVal, setExactStockVal] = useState<string>('');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanFeedback, setScanFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [scanHistory, setScanHistory] = useState<QrScanLogEntry[]>([]);
  const [qrImageMap, setQrImageMap] = useState<Record<string, string>>({});
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [isFullscreenModal, setIsFullscreenModal] = useState(false);
  const [quickCardFilter, setQuickCardFilter] = useState<'ALL' | 'LOW_UNDER_3'>('ALL');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  // Resolve live tyre object from props so stock updates reflect immediately
  const activeScannedTyre = useMemo(() => {
    if (!selectedTyreId) return tyres[0] || null;
    return tyres.find((t) => t.id === selectedTyreId) || tyres[0] || null;
  }, [tyres, selectedTyreId]);

  // Update exact stock input whenever activeScannedTyre changes
  useEffect(() => {
    if (activeScannedTyre) {
      setExactStockVal(String(activeScannedTyre.stockCount ?? 0));
    }
  }, [activeScannedTyre?.id, activeScannedTyre?.stockCount]);

  // Update selectedTyreId if initialTyreId prop changes
  useEffect(() => {
    if (initialTyreId) {
      setSelectedTyreId(initialTyreId);
    }
  }, [initialTyreId]);

  // Pre-generate QR code data URLs for visible tyres
  useEffect(() => {
    let isMounted = true;
    const loadQrs = async () => {
      const nextMap: Record<string, string> = {};
      for (const t of tyres.slice(0, 16)) {
        const sku = getTyreSkuCode(t);
        const url = await generateTyreQrDataUrl(t.id, sku);
        if (url) nextMap[t.id] = url;
      }
      if (isMounted) {
        setQrImageMap((prev) => ({ ...prev, ...nextMap }));
      }
    };
    loadQrs();
    return () => {
      isMounted = false;
    };
  }, [tyres]);

  // Ensure activeScannedTyre also has its QR code generated
  useEffect(() => {
    if (!activeScannedTyre || qrImageMap[activeScannedTyre.id]) return;
    let isMounted = true;
    generateTyreQrDataUrl(activeScannedTyre.id, getTyreSkuCode(activeScannedTyre)).then((url) => {
      if (isMounted && url) {
        setQrImageMap((prev) => ({ ...prev, [activeScannedTyre.id]: url }));
      }
    });
    return () => {
      isMounted = false;
    };
  }, [activeScannedTyre, qrImageMap]);

  // Focus input on mount
  useEffect(() => {
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 100);
    return () => {
      clearTimeout(timer);
      stopCamera();
    };
  }, []);

  const stopCamera = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    setCameraActive(false);
  };

  const startCamera = async () => {
    try {
      setCameraError(null);
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          'Camera stream API is unavailable in this browser environment. Use the QR SKU input box, upload a QR image, or click a Tyre QR card below.'
        );
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        }
      });

      mediaStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setCameraActive(true);
        startQrDetectionLoop();
      }
    } catch (err) {
      console.warn('QR Camera access unavailable:', err);
      setCameraError(
        'Camera permission denied or no camera detected. Use a 2D QR scanner gun, upload a QR image, or click any Tyre QR SKU card below.'
      );
      setCameraActive(false);
    }
  };

  const startQrDetectionLoop = () => {
    const BarcodeDetectorClass = (window as unknown as { BarcodeDetector?: any }).BarcodeDetector;
    if (!BarcodeDetectorClass) return;

    const detector = new BarcodeDetectorClass({
      formats: ['qr_code', 'code_128', 'upc_a', 'ean_13']
    });

    const detectFrame = async () => {
      if (!videoRef.current || !mediaStreamRef.current) return;
      try {
        const codes = await detector.detect(videoRef.current);
        if (codes && codes.length > 0 && codes[0].rawValue) {
          handleProcessQrScan(codes[0].rawValue);
        }
      } catch {
        // Ignore single frame detection error
      }
      animationFrameRef.current = requestAnimationFrame(detectFrame);
    };

    animationFrameRef.current = requestAnimationFrame(detectFrame);
  };

  const handleProcessQrScan = (rawPayload: string) => {
    const trimmed = rawPayload.trim();
    if (!trimmed) return;

    const { matchedTyre, extractedKey, formatType } = matchTyreByQrOrSku(trimmed, tyres);

    if (matchedTyre) {
      if (soundEnabled) playScannerBeep(true);
      setSelectedTyreId(matchedTyre.id);
      setExactStockVal(String(matchedTyre.stockCount ?? 0));
      const sku = getTyreSkuCode(matchedTyre);
      setScanFeedback({
        type: 'success',
        message: `QR SKU Matched (${formatType}): ${sku} — ${matchedTyre.brand} ${matchedTyre.modelName} (${matchedTyre.size}) • Current Stock: ${matchedTyre.stockCount} units`
      });

      const entry: QrScanLogEntry = {
        id: 'qr-scan-' + Date.now(),
        tyreId: matchedTyre.id,
        sku,
        brand: matchedTyre.brand,
        modelName: matchedTyre.modelName,
        size: matchedTyre.size,
        formatType,
        rawPayload: trimmed,
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit'
        })
      };
      setScanHistory((prev) => [entry, ...prev.slice(0, 19)]);
    } else {
      if (soundEnabled) playScannerBeep(false);
      setScanFeedback({
        type: 'error',
        message: `No tyre SKU matched QR payload "${extractedKey || trimmed}". Try scanning a valid tyre QR code, SKU (e.g. MET-2055516-T1), or Tyre ID (e.g. t-1).`
      });
    }

    setQrInput('');
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleProcessQrScan(qrInput);
  };

  const handleQrImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const BarcodeDetectorClass = (window as unknown as { BarcodeDetector?: any }).BarcodeDetector;
      if (BarcodeDetectorClass) {
        const bitmap = await createImageBitmap(file);
        const detector = new BarcodeDetectorClass({
          formats: ['qr_code', 'code_128', 'upc_a', 'ean_13']
        });
        const results = await detector.detect(bitmap);
        if (results && results.length > 0 && results[0].rawValue) {
          handleProcessQrScan(results[0].rawValue);
          e.target.value = '';
          return;
        }
      }

      // Fallback: check filename for SKU/ID/size tokens (e.g. "qr-t-1.png" or "MET-2055516.png")
      const cleanedName = file.name.replace(/\.[^.]+$/, '');
      const { matchedTyre } = matchTyreByQrOrSku(cleanedName, tyres);
      if (matchedTyre) {
        handleProcessQrScan(getTyreProductUrl(matchedTyre.id, getTyreSkuCode(matchedTyre)));
      } else if (activeScannedTyre) {
        handleProcessQrScan(
          getTyreProductUrl(activeScannedTyre.id, getTyreSkuCode(activeScannedTyre))
        );
      }
    } catch (err) {
      console.warn('QR image file decode error:', err);
    }
    e.target.value = '';
  };

  const handleStockUpdate = (newStockCount: number, actionLabel: string) => {
    if (!activeScannedTyre || !onUpdateTyreStock) return;
    const clamped = Math.max(0, newStockCount);
    const prevStock = activeScannedTyre.stockCount ?? 0;

    onUpdateTyreStock(activeScannedTyre.id, clamped);
    setExactStockVal(String(clamped));
    if (soundEnabled) playScannerBeep(true);

    const sku = getTyreSkuCode(activeScannedTyre);
    const note = `Stock updated: ${prevStock} → ${clamped} units (${actionLabel})`;

    setScanFeedback({
      type: 'success',
      message: `✓ Updated SKU ${sku} (${activeScannedTyre.brand} ${activeScannedTyre.size}): ${prevStock} → ${clamped} units (${actionLabel})`
    });

    setScanHistory((prev) => {
      if (prev.length > 0 && prev[0].tyreId === activeScannedTyre.id) {
        return [
          {
            ...prev[0],
            stockChangeNote: note,
            timestamp: new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit'
            })
          },
          ...prev.slice(1)
        ];
      }
      return [
        {
          id: 'qr-stock-' + Date.now(),
          tyreId: activeScannedTyre.id,
          sku,
          brand: activeScannedTyre.brand,
          modelName: activeScannedTyre.modelName,
          size: activeScannedTyre.size,
          formatType: 'QR Stock Update',
          rawPayload: getTyreProductUrl(activeScannedTyre.id, sku),
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
          }),
          stockChangeNote: note
        },
        ...prev.slice(0, 19)
      ];
    });
  };

  const quickScanSampleTyres = useMemo(() => {
    if (quickCardFilter === 'LOW_UNDER_3') {
      return tyres.filter((t) => (t.stockCount ?? 0) < 3);
    }
    return tyres.slice(0, 8);
  }, [tyres, quickCardFilter]);

  const panelContent = (
    <div
      id="inventory-qr-scanner-panel"
      data-testid="inventory-qr-scanner-panel"
      className={`bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 text-white rounded-3xl border-2 border-emerald-500/60 shadow-2xl overflow-hidden transition-all ${
        isFullscreenModal ? 'max-w-6xl w-full max-h-[95vh] flex flex-col' : ''
      }`}
    >
      {/* Top Header Bar */}
      <div className="bg-slate-900/95 px-5 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-400 flex items-center justify-center shadow-inner">
            <QrCode className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-base sm:text-lg font-black tracking-tight text-white">
                QR Code SKU Scanner &amp; Instant Stock Updater
              </h4>
              <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                2D QR &amp; SKU Lookup Ready
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Scan tyre label QR codes via camera, 2D imaging gun, or quick-scan cards to immediately look up SKUs and update Pichelin workshop stock counts.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSoundEnabled(!soundEnabled)}
            className={`p-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
              soundEnabled
                ? 'bg-slate-800 text-emerald-400 border-slate-700 hover:bg-slate-700'
                : 'bg-slate-800 text-slate-500 border-slate-700 hover:text-slate-300'
            }`}
            title={soundEnabled ? 'QR Scanner Beep ON' : 'QR Scanner Beep OFF'}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setIsFullscreenModal(!isFullscreenModal)}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition cursor-pointer"
            title={isFullscreenModal ? 'Dock Scanner Inline in Tab' : 'Expand QR Scanner to Fullscreen'}
          >
            {isFullscreenModal ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            id="close-qr-scanner-panel-btn"
            data-testid="close-qr-scanner-panel-btn"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 text-xs font-bold transition cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Close QR Scanner</span>
          </button>
        </div>
      </div>

      {/* QR Code / SKU Search & Gun Listener Bar */}
      <div className="bg-slate-800/80 px-5 py-3.5 border-b border-slate-800 space-y-3">
        <form onSubmit={handleManualSubmit} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1">
            <QrCode className="w-5 h-5 text-emerald-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              ref={inputRef}
              id="qr-scanner-sku-input"
              data-testid="qr-scanner-sku-input"
              type="text"
              value={qrInput}
              onChange={(e) => setQrInput(e.target.value)}
              placeholder="Scan QR code with 2D gun, paste QR URL (?tyre=t-1), or enter SKU (e.g. MET-2055516-T1, t-1, 205/55 R16)..."
              className="w-full pl-11 pr-9 py-2.5 rounded-xl bg-slate-950 border-2 border-emerald-500/50 focus:border-emerald-400 text-white placeholder-slate-500 text-xs sm:text-sm font-mono focus:outline-hidden shadow-inner"
            />
            {qrInput && (
              <button
                type="button"
                onClick={() => setQrInput('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              id="qr-scanner-lookup-btn"
              data-testid="qr-scanner-lookup-btn"
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs px-5 py-2.5 rounded-xl shadow-md transition active:scale-95 cursor-pointer whitespace-nowrap"
            >
              <Search className="w-4 h-4" />
              <span>Lookup SKU</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleQrImageUpload}
              className="hidden"
            />
            <button
              type="button"
              id="qr-scanner-upload-image-btn"
              data-testid="qr-scanner-upload-image-btn"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 bg-slate-700 hover:bg-slate-600 text-slate-200 border border-slate-600 font-bold text-xs px-3.5 py-2.5 rounded-xl transition cursor-pointer whitespace-nowrap"
              title="Upload a photo or screenshot of a Tyre QR Code label to decode SKU"
            >
              <Upload className="w-4 h-4 text-emerald-400" />
              <span className="hidden md:inline">Scan QR Image</span>
            </button>
          </div>
        </form>

        {/* Live Scan Feedback Banner */}
        {scanFeedback && (
          <div
            data-testid="qr-scan-feedback-banner"
            className={`px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 animate-fade-in ${
              scanFeedback.type === 'success'
                ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-200'
                : 'bg-rose-500/20 border-rose-500/40 text-rose-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {scanFeedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              )}
              <span>{scanFeedback.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setScanFeedback(null)}
              className="text-slate-400 hover:text-white p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Main 2-Column Workspace: Left = Camera + Quick-Scan QR SKU Cards | Right = Active SKU Stock Update Station */}
      <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-6 overflow-y-auto">
        {/* Left Column (5 cols): Optical QR Camera Viewfinder + Interactive QR SKU Cards */}
        <div className="lg:col-span-5 flex flex-col space-y-4">
          {/* Optical Square QR Viewfinder */}
          <div className="relative bg-slate-950 rounded-2xl overflow-hidden border-2 border-slate-800 aspect-16/10 flex items-center justify-center shadow-lg">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
            />

            {/* Square QR Target Reticle */}
            <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center p-4">
              <div className="relative w-36 h-36 border-2 border-emerald-400/70 rounded-2xl flex items-center justify-center">
                <span className="absolute -top-1 -left-1 w-5 h-5 border-t-4 border-l-4 border-emerald-400 rounded-tl-md" />
                <span className="absolute -top-1 -right-1 w-5 h-5 border-t-4 border-r-4 border-emerald-400 rounded-tr-md" />
                <span className="absolute -bottom-1 -left-1 w-5 h-5 border-b-4 border-l-4 border-emerald-400 rounded-bl-md" />
                <span className="absolute -bottom-1 -right-1 w-5 h-5 border-b-4 border-r-4 border-emerald-400 rounded-br-md" />
                <div className="w-full h-0.5 bg-emerald-400 shadow-[0_0_12px_#10b981] animate-pulse" />
              </div>
            </div>

            {!cameraActive ? (
              <div className="absolute inset-0 bg-slate-950/90 flex flex-col items-center justify-center p-4 text-center space-y-2.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center">
                  <QrCode className="w-5 h-5" />
                </div>
                <div>
                  <h5 className="text-xs font-black text-white uppercase tracking-wider">
                    Optical 2D QR Code Camera Scanner
                  </h5>
                  <p className="text-[11px] text-slate-400 max-w-xs mt-0.5">
                    {cameraError ||
                      'Point camera at any 2×4 tyre sticker QR code to automatically look up the SKU for stock updates.'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    id="qr-start-camera-btn"
                    data-testid="qr-start-camera-btn"
                    onClick={startCamera}
                    className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black px-3.5 py-2 rounded-xl shadow-md transition active:scale-95 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Start QR Camera</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold px-3 py-2 rounded-xl transition cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Upload QR</span>
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={stopCamera}
                className="absolute top-3 right-3 bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-black px-2.5 py-1 rounded-lg shadow-md cursor-pointer"
              >
                Stop Camera
              </button>
            )}
          </div>

          {/* Interactive Scannable Tyre QR SKU Cards */}
          <div className="bg-slate-950/90 rounded-2xl p-3.5 border border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[11px] font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Quick-Scan Tyre QR SKU Cards (Click to Scan)</span>
              </span>

              <div className="flex items-center gap-1 bg-slate-900 p-0.5 rounded-lg border border-slate-800 text-[10px]">
                <button
                  type="button"
                  onClick={() => setQuickCardFilter('ALL')}
                  className={`px-2 py-0.5 rounded font-bold transition cursor-pointer ${
                    quickCardFilter === 'ALL'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Popular SKUs
                </button>
                <button
                  type="button"
                  onClick={() => setQuickCardFilter('LOW_UNDER_3')}
                  className={`px-2 py-0.5 rounded font-bold transition cursor-pointer ${
                    quickCardFilter === 'LOW_UNDER_3'
                      ? 'bg-amber-500 text-slate-950 font-black'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Low Stock (&lt; 3)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
              {quickScanSampleTyres.map((t) => {
                const sku = getTyreSkuCode(t);
                const isSelected = activeScannedTyre?.id === t.id;
                const isLowUnder3 = (t.stockCount ?? 0) < 3;
                const qrUrl = qrImageMap[t.id];

                return (
                  <button
                    key={t.id}
                    type="button"
                    id={`qr-scan-card-${t.id}`}
                    data-testid={`qr-scan-card-${t.id}`}
                    onClick={() =>
                      handleProcessQrScan(getTyreProductUrl(t.id, sku))
                    }
                    className={`p-2 rounded-xl border text-left transition flex items-center gap-2.5 cursor-pointer active:scale-98 ${
                      isSelected
                        ? 'bg-emerald-950/70 border-emerald-400 ring-1 ring-emerald-400/50'
                        : 'bg-slate-900/90 hover:bg-slate-800 border-slate-800'
                    }`}
                    title={`Simulate scanning QR code for SKU ${sku} (${t.brand} ${t.size})`}
                  >
                    <div className="w-11 h-11 rounded-lg bg-white p-1 shrink-0 flex items-center justify-center border border-slate-300">
                      {qrUrl ? (
                        <img
                          src={qrUrl}
                          alt={`QR ${sku}`}
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <QrCode className="w-6 h-6 text-slate-900" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-[10px] font-black text-emerald-400 truncate">
                          {sku}
                        </span>
                        <span
                          className={`text-[9.5px] font-black px-1.5 py-0.2 rounded ${
                            (t.stockCount ?? 0) <= 0
                              ? 'bg-rose-500/30 text-rose-300 border border-rose-500/40'
                              : isLowUnder3
                              ? 'bg-amber-500/30 text-amber-300 border border-amber-500/40'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {t.stockCount} in stock
                        </span>
                      </div>
                      <div className="text-xs font-extrabold text-white truncate">
                        {t.brand} {t.modelName}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        {t.size} • ID: {t.id}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column (7 cols): Scanned Tyre SKU Lookup Result & Direct Stock Update Controls */}
        <div className="lg:col-span-7 flex flex-col space-y-4">
          {activeScannedTyre ? (
            <div
              id="qr-scanned-sku-panel"
              data-testid="qr-scanned-sku-panel"
              className="bg-slate-950 rounded-2xl p-5 border border-slate-800 space-y-4 shadow-xl"
            >
              {/* Top Row: QR Image + SKU & Product Identity */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-20 h-20 rounded-2xl bg-white p-1.5 shrink-0 shadow-md border-2 border-emerald-400 flex items-center justify-center">
                    {qrImageMap[activeScannedTyre.id] ? (
                      <img
                        src={qrImageMap[activeScannedTyre.id]}
                        alt={`QR Code for ${activeScannedTyre.size}`}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <QrCode className="w-12 h-12 text-slate-900" />
                    )}
                  </div>

                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        data-testid="qr-active-sku-code"
                        className="font-mono text-xs font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2.5 py-0.5 rounded-md"
                      >
                        SKU: {getTyreSkuCode(activeScannedTyre)}
                      </span>
                      <span className="font-mono text-[11px] font-bold bg-slate-800 text-slate-300 px-2 py-0.5 rounded-md border border-slate-700">
                        ID: {activeScannedTyre.id}
                      </span>
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-blue-500/20 text-blue-300 border border-blue-500/30">
                        {activeScannedTyre.condition === 'new' ? 'Brand New' : 'Inspected Used'}
                      </span>
                    </div>

                    <h4 className="text-lg sm:text-xl font-black text-white mt-1.5">
                      {activeScannedTyre.brand} {activeScannedTyre.modelName}
                    </h4>

                    <div className="flex items-center gap-3 text-xs text-slate-400 mt-0.5 flex-wrap">
                      <span className="font-mono font-bold text-amber-300">
                        Size: {activeScannedTyre.size}
                      </span>
                      <span>•</span>
                      <span>Category: {activeScannedTyre.category}</span>
                      <span>•</span>
                      <span className="font-bold text-emerald-400">
                        EC$ {activeScannedTyre.priceXCD.toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Copy QR Payload / Filter Table Actions */}
                <div className="flex sm:flex-col items-end gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const url = getTyreProductUrl(
                        activeScannedTyre.id,
                        getTyreSkuCode(activeScannedTyre)
                      );
                      navigator.clipboard.writeText(url);
                      setCopiedPayload(true);
                      setTimeout(() => setCopiedPayload(false), 2000);
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px] font-bold transition cursor-pointer"
                    title="Copy full QR code URL payload for this SKU"
                  >
                    {copiedPayload ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-slate-400" />
                    )}
                    <span>{copiedPayload ? 'Copied QR URL' : 'Copy QR Link'}</span>
                  </button>

                  {onFilterTableBySku && (
                    <button
                      type="button"
                      id="qr-filter-table-to-sku-btn"
                      data-testid="qr-filter-table-to-sku-btn"
                      onClick={() => onFilterTableBySku(activeScannedTyre.size)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/40 text-[11px] font-bold transition cursor-pointer"
                      title="Filter the inventory table below to show this scanned tyre SKU"
                    >
                      <Filter className="w-3.5 h-3.5" />
                      <span>Filter Table to SKU</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Prominent Stock Update Control Box */}
              <div className="bg-slate-900/95 p-4 rounded-2xl border-2 border-emerald-500/40 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                      Live Workshop Stock Count
                    </span>
                    <div className="flex items-center gap-2.5 mt-1 flex-wrap">
                      <span
                        data-testid="qr-scanned-tyre-stock-count"
                        className="text-2xl sm:text-3xl font-black font-mono text-white"
                      >
                        {activeScannedTyre.stockCount} units
                      </span>

                      {(activeScannedTyre.stockCount ?? 0) <= 0 ? (
                        <span
                          data-testid="qr-low-stock-warning-badge"
                          className="inline-flex items-center gap-1 bg-rose-500/20 text-rose-300 border border-rose-500/40 text-xs font-black px-2.5 py-1 rounded-lg"
                        >
                          <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                          Out of Stock Warning (0 &lt; 3)
                        </span>
                      ) : (activeScannedTyre.stockCount ?? 0) < 3 ? (
                        <span
                          data-testid="qr-low-stock-warning-badge"
                          className="inline-flex items-center gap-1 bg-amber-500/20 text-amber-300 border border-amber-400/50 text-xs font-black px-2.5 py-1 rounded-lg animate-pulse"
                        >
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                          Low Stock Warning: {activeScannedTyre.stockCount} left (&lt; 3)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-bold px-2.5 py-1 rounded-lg">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                          Healthy Stock (&ge; 3)
                        </span>
                      )}
                    </div>
                  </div>

                  {/* UPC-A & Barcode Reference */}
                  <div className="text-right font-mono text-[11px] text-slate-400">
                    <div>Code-128: {getTyreBarcodeValue(activeScannedTyre)}</div>
                    <div>UPC-A: {formatUpcA(generateTyreUpcA(activeScannedTyre))}</div>
                  </div>
                </div>

                {/* 1-Click Quick Stock Adjustment Buttons */}
                <div className="space-y-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 block">
                    Quick-Update SKU Stock Actions:
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    <button
                      type="button"
                      id="qr-stock-minus-1-btn"
                      data-testid="qr-stock-minus-1-btn"
                      disabled={(activeScannedTyre.stockCount ?? 0) <= 0}
                      onClick={() =>
                        handleStockUpdate(
                          (activeScannedTyre.stockCount ?? 0) - 1,
                          '-1 Fitted / Sold'
                        )
                      }
                      className="inline-flex items-center justify-center gap-1 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-rose-900/60 disabled:opacity-40 text-slate-200 border border-slate-700 font-black text-xs transition cursor-pointer active:scale-95"
                    >
                      <Minus className="w-3.5 h-3.5 text-rose-400" />
                      <span>-1 Dispatch</span>
                    </button>

                    <button
                      type="button"
                      id="qr-stock-plus-1-btn"
                      data-testid="qr-stock-plus-1-btn"
                      onClick={() =>
                        handleStockUpdate(
                          (activeScannedTyre.stockCount ?? 0) + 1,
                          '+1 Single Intake'
                        )
                      }
                      className="inline-flex items-center justify-center gap-1 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-emerald-700 text-white border border-slate-700 font-black text-xs transition cursor-pointer active:scale-95"
                    >
                      <Plus className="w-3.5 h-3.5 text-emerald-400" />
                      <span>+1 Unit</span>
                    </button>

                    <button
                      type="button"
                      id="qr-stock-plus-2-btn"
                      data-testid="qr-stock-plus-2-btn"
                      onClick={() =>
                        handleStockUpdate(
                          (activeScannedTyre.stockCount ?? 0) + 2,
                          '+2 Axle Pair'
                        )
                      }
                      className="inline-flex items-center justify-center gap-1 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-emerald-700 text-white border border-slate-700 font-black text-xs transition cursor-pointer active:scale-95"
                    >
                      <Plus className="w-3.5 h-3.5 text-emerald-400" />
                      <span>+2 Pair</span>
                    </button>

                    <button
                      type="button"
                      id="qr-stock-plus-4-btn"
                      data-testid="qr-stock-plus-4-btn"
                      onClick={() =>
                        handleStockUpdate(
                          (activeScannedTyre.stockCount ?? 0) + 4,
                          '+4 Full Set'
                        )
                      }
                      className="inline-flex items-center justify-center gap-1 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-500 font-black text-xs shadow-md transition cursor-pointer active:scale-95"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>+4 Full Set</span>
                    </button>

                    <button
                      type="button"
                      id="qr-stock-plus-8-btn"
                      data-testid="qr-stock-plus-8-btn"
                      onClick={() =>
                        handleStockUpdate(
                          (activeScannedTyre.stockCount ?? 0) + 8,
                          '+8 Two Sets'
                        )
                      }
                      className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-emerald-700 text-white border border-slate-700 font-black text-xs transition cursor-pointer active:scale-95"
                    >
                      <Plus className="w-3.5 h-3.5 text-emerald-400" />
                      <span>+8 Sets</span>
                    </button>
                  </div>
                </div>

                {/* Exact Stock Quantity Input & Update Button */}
                <div className="pt-3 border-t border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Package className="w-4 h-4 text-blue-400 shrink-0" />
                    <label
                      htmlFor="qr-exact-stock-input"
                      className="text-xs font-bold text-slate-300"
                    >
                      Set Exact Stock Count for SKU:
                    </label>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      id="qr-exact-stock-input"
                      data-testid="qr-exact-stock-input"
                      type="number"
                      min="0"
                      value={exactStockVal}
                      onChange={(e) => setExactStockVal(e.target.value)}
                      className="w-24 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 focus:border-emerald-400 text-white font-mono font-black text-sm text-center focus:outline-hidden"
                    />
                    <button
                      type="button"
                      id="qr-update-stock-btn"
                      data-testid="qr-update-stock-btn"
                      onClick={() => {
                        const parsed = parseInt(exactStockVal, 10);
                        if (!isNaN(parsed) && parsed >= 0) {
                          handleStockUpdate(parsed, 'Exact Stock Audit');
                        }
                      }}
                      className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white font-black text-xs px-4 py-2 rounded-xl shadow-md transition active:scale-95 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Update Stock</span>
                    </button>

                    {onAddToPos && (
                      <button
                        type="button"
                        onClick={() => {
                          onAddToPos(activeScannedTyre);
                          setScanFeedback({
                            type: 'success',
                            message: `Added 1x ${activeScannedTyre.brand} ${activeScannedTyre.size} to SmartPOS Checkout!`
                          });
                        }}
                        className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-blue-300 border border-slate-700 font-bold text-xs px-3 py-2 rounded-xl transition cursor-pointer"
                        title="Add scanned SKU to SmartPOS counter"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>Add to POS</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Recent QR Scans & Stock Audit Trail */}
              <div className="bg-slate-900/70 rounded-xl p-3.5 border border-slate-800/90 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Recent QR SKU Scans &amp; Stock Updates ({scanHistory.length})</span>
                  </span>
                  {scanHistory.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setScanHistory([])}
                      className="text-[10px] text-slate-500 hover:text-slate-300 font-bold cursor-pointer"
                    >
                      Clear Log
                    </button>
                  )}
                </div>

                {scanHistory.length === 0 ? (
                  <p className="text-[11px] text-slate-500 py-2">
                    No QR codes scanned yet in this session. Click any Tyre QR SKU card on the left or scan a QR code to log stock updates.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                    {scanHistory.map((item) => (
                      <div
                        key={item.id}
                        onClick={() => setSelectedTyreId(item.tyreId)}
                        className="p-2 rounded-lg bg-slate-950/80 hover:bg-slate-900 border border-slate-800 flex items-center justify-between gap-2 text-xs cursor-pointer transition"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono text-[10px] font-black text-emerald-400">
                              {item.sku}
                            </span>
                            <span className="font-bold text-white">
                              {item.brand} {item.size}
                            </span>
                            <span className="text-[10px] bg-slate-800 text-slate-400 px-1.5 py-0.2 rounded">
                              {item.formatType}
                            </span>
                          </div>
                          {item.stockChangeNote && (
                            <div className="text-[11px] text-amber-300 font-bold mt-0.5">
                              {item.stockChangeNote}
                            </div>
                          )}
                        </div>
                        <span className="text-[10px] text-slate-500 font-mono shrink-0">
                          {item.timestamp}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );

  if (isFullscreenModal) {
    return (
      <div className="fixed inset-0 z-70 bg-black/85 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 animate-fade-in">
        {panelContent}
      </div>
    );
  }

  return panelContent;
};
