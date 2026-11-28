import QRCode from 'qrcode';
import { jsPDF } from 'jspdf';
import { Tyre } from '../types';
import { getTyreBarcodeValue, generateTyreUpcA } from './barcodeGenerator';

// In-memory cache to prevent re-generating identical QR codes
const qrCache = new Map<string, string>();

export type QrStickerLayoutFormat = 'rack_2x4' | 'square_2x2' | 'heavy_bay_3x2' | 'thermal_roll';
export type QrPayloadFormatType = 'product_url' | 'direct_sku' | 'json_metadata';

export interface QrRackStickerConfig {
  layoutFormat: QrStickerLayoutFormat;
  payloadType: QrPayloadFormatType;
  rackZonePrefix: string;
  showPrice: boolean;
  showCondition: boolean;
  showTreadAndSpecs: boolean;
  showRackLocation: boolean;
  showCutGuides: boolean;
  errorCorrection: 'L' | 'M' | 'Q' | 'H';
}

export const DEFAULT_QR_RACK_STICKER_CONFIG: QrRackStickerConfig = {
  layoutFormat: 'rack_2x4',
  payloadType: 'product_url',
  rackZonePrefix: 'RACK-A',
  showPrice: true,
  showCondition: true,
  showTreadAndSpecs: true,
  showRackLocation: true,
  showCutGuides: true,
  errorCorrection: 'M',
};

/**
 * Returns the standardized SKU string for a tyre (e.g. "MET-2055516-T1")
 */
export function getTyreSkuCode(tyre: Pick<Tyre, 'id' | 'size' | 'barcode'>): string {
  const baseBarcode = getTyreBarcodeValue(tyre);
  const cleanId = (tyre.id || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return cleanId ? `${baseBarcode}-${cleanId}` : baseBarcode;
}

/**
 * Returns a deterministic stock rack bay/bin location code for a tyre SKU
 * e.g. "RACK-A • R16-B01"
 */
export function getTyreRackBayCode(tyre: Tyre, zonePrefix: string = 'RACK-A'): string {
  const prefix = (zonePrefix || 'RACK-A').trim().toUpperCase();
  const rim = tyre.rimDiameter || 16;
  const condCode = tyre.condition === 'new' ? 'N' : 'U';
  const cleanId = (tyre.id || '01').replace(/[^0-9A-Za-z]/g, '').toUpperCase().slice(-3);
  return `${prefix} • R${rim}-${condCode}${cleanId}`;
}

/**
 * Builds the encoded string payload for a tyre QR code according to the selected format.
 * All 3 formats are 100% compatible with matchTyreByQrOrSku() in the QR scanner.
 */
export function getFormattedQrPayload(
  tyre: Tyre,
  payloadType: QrPayloadFormatType = 'product_url'
): string {
  const sku = getTyreSkuCode(tyre);
  if (payloadType === 'direct_sku') {
    return sku;
  }
  if (payloadType === 'json_metadata') {
    return JSON.stringify({
      tyreId: tyre.id,
      sku,
      size: tyre.size,
      brand: tyre.brand,
      priceXCD: tyre.priceXCD,
    });
  }
  return getTyreProductUrl(tyre.id, sku);
}

/**
 * Generates a high-contrast QR code data URL for any arbitrary payload string
 */
export async function generateCustomQrDataUrl(
  payload: string,
  width: number = 220,
  errorCorrectionLevel: 'L' | 'M' | 'Q' | 'H' = 'M'
): Promise<string> {
  const cacheKey = `${payload}__${width}__${errorCorrectionLevel}`;
  if (qrCache.has(cacheKey)) {
    return qrCache.get(cacheKey)!;
  }

  try {
    const dataUrl = await QRCode.toDataURL(payload, {
      width,
      margin: 1,
      color: {
        dark: '#000000',
        light: '#ffffff',
      },
      errorCorrectionLevel,
    });
    qrCache.set(cacheKey, dataUrl);
    return dataUrl;
  } catch (err) {
    console.warn('Failed to generate custom QR code:', err);
    return '';
  }
}

/**
 * Generates a data URL for a QR code pointing directly to the tyre product details page
 * and embedding the tyre ID & SKU query parameters for instant QR scanner lookup.
 */
export async function generateTyreQrDataUrl(tyreId: string, sku?: string): Promise<string> {
  const url = getTyreProductUrl(tyreId, sku);
  return generateCustomQrDataUrl(url, 180, 'M');
}

/**
 * Returns the direct URL for a tyre details page
 */
export function getTyreProductUrl(tyreId: string, sku?: string): string {
  const baseUrl = typeof window !== 'undefined'
    ? `${window.location.origin}${window.location.pathname}`
    : 'https://maxexecutivetires.dm';
  const skuParam = sku ? `&sku=${encodeURIComponent(sku)}` : '';
  return `${baseUrl}?tyre=${encodeURIComponent(tyreId)}${skuParam}`;
}

/**
 * Helper to load a data URL into an HTMLImageElement for canvas drawing
 */
function loadImageFromDataUrl(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = dataUrl;
  });
}

/**
 * Renders a high-resolution (300 DPI print-grade) custom stock rack sticker PNG
 * for a specific tyre SKU using HTML5 Canvas.
 */
export async function renderTyreQrRackStickerCanvas(
  tyre: Tyre,
  configPartial?: Partial<QrRackStickerConfig>,
  customRackLocation?: string
): Promise<string> {
  const config: QrRackStickerConfig = {
    ...DEFAULT_QR_RACK_STICKER_CONFIG,
    ...configPartial,
  };

  const sku = getTyreSkuCode(tyre);
  const rackCode = customRackLocation || getTyreRackBayCode(tyre, config.rackZonePrefix);
  const payload = getFormattedQrPayload(tyre, config.payloadType);
  const qrDataUrl = await generateCustomQrDataUrl(payload, 320, config.errorCorrection);

  const canvas = document.createElement('canvas');
  const isSquare = config.layoutFormat === 'square_2x2';
  // High-DPI dimensions for crisp sticker printing
  canvas.width = isSquare ? 600 : 960;
  canvas.height = isSquare ? 600 : 480;

  const ctx = canvas.getContext('2d');
  if (!ctx) return qrDataUrl;

  // 1. White Sticker Background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // 2. Outer Cut Border
  if (config.showCutGuides) {
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);
  }

  // 3. Top Header Banner
  const headerH = isSquare ? 64 : 68;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(10, 10, canvas.width - 20, headerH);

  ctx.fillStyle = '#ffffff';
  ctx.font = isSquare ? '900 20px Inter, Arial, sans-serif' : '900 24px Inter, Arial, sans-serif';
  ctx.fillText('MAX EXECUTIVE TIRES', 28, isSquare ? 38 : 42);

  ctx.fillStyle = '#38bdf8';
  ctx.font = isSquare ? '700 13px Inter, Arial, sans-serif' : '700 14px Inter, Arial, sans-serif';
  ctx.fillText('PICHELIN, DOMINICA • STOCK RACK SKU STICKER', 28, isSquare ? 56 : 62);

  // Condition Badge on Top Right of Header
  if (config.showCondition) {
    const condText = tyre.condition === 'new' ? 'BRAND NEW' : 'INSPECTED USED';
    const badgeW = isSquare ? 150 : 185;
    const badgeX = canvas.width - badgeW - 24;
    ctx.fillStyle = tyre.condition === 'new' ? '#0284c7' : '#f59e0b';
    ctx.fillRect(badgeX, 22, badgeW, 42);
    ctx.fillStyle = tyre.condition === 'new' ? '#ffffff' : '#0f172a';
    ctx.font = isSquare ? '900 14px Inter, Arial, sans-serif' : '900 16px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(condText, badgeX + badgeW / 2, 49);
    ctx.textAlign = 'left';
  }

  // 4. Draw QR Code Image
  if (qrDataUrl) {
    try {
      const qrImg = await loadImageFromDataUrl(qrDataUrl);
      if (isSquare) {
        const qrSize = 250;
        const qrX = (canvas.width - qrSize) / 2;
        const qrY = 90;
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2;
        ctx.strokeRect(qrX - 6, qrY - 6, qrSize + 12, qrSize + 12);
        ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
      } else {
        const qrSize = 310;
        const qrX = 28;
        const qrY = 96;
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2;
        ctx.strokeRect(qrX - 6, qrY - 6, qrSize + 12, qrSize + 12);
        ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
      }
    } catch {
      // Fallback if image load fails
    }
  }

  // 5. Draw Tyre SKU Details
  if (isSquare) {
    const centerX = canvas.width / 2;
    ctx.textAlign = 'center';

    // SKU Code Pill
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(40, 355, canvas.width - 80, 42);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.strokeRect(40, 355, canvas.width - 80, 42);

    ctx.fillStyle = '#0f172a';
    ctx.font = '900 22px monospace';
    ctx.fillText(`SKU: ${sku}`, centerX, 383);

    // Tyre Size
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 44px Inter, Arial, sans-serif';
    ctx.fillText(tyre.size, centerX, 445);

    // Brand & Model
    ctx.fillStyle = '#334155';
    ctx.font = '800 22px Inter, Arial, sans-serif';
    ctx.fillText(`${tyre.brand.toUpperCase()} ${tyre.modelName}`.slice(0, 28), centerX, 480);

    // Rack Location & Price Footer
    const footerParts: string[] = [];
    if (config.showRackLocation) footerParts.push(rackCode);
    if (config.showPrice) footerParts.push(`EC$ ${tyre.priceXCD} (US$ ${(tyre.priceXCD / 2.7).toFixed(0)})`);

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(24, 510, canvas.width - 48, 62);
    ctx.fillStyle = '#34d399';
    ctx.font = '900 22px monospace';
    ctx.fillText(footerParts.join('  |  ') || `STOCK: ${tyre.stockCount} UNITS`, centerX, 549);

    ctx.textAlign = 'left';
  } else {
    const infoX = 366;
    const rightEdge = canvas.width - 32;

    // SKU Pill Banner
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(infoX, 94, rightEdge - infoX, 50);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.strokeRect(infoX, 94, rightEdge - infoX, 50);

    ctx.fillStyle = '#475569';
    ctx.font = '800 15px Inter, Arial, sans-serif';
    ctx.fillText('TYRE SKU:', infoX + 14, 125);

    ctx.fillStyle = '#0f172a';
    ctx.font = '900 25px monospace';
    ctx.fillText(sku, infoX + 108, 127);

    // Prominent Tyre Size
    ctx.fillStyle = '#64748b';
    ctx.font = '800 15px Inter, Arial, sans-serif';
    ctx.fillText('SIZE SPECIFICATION:', infoX, 174);

    ctx.fillStyle = '#0f172a';
    ctx.font = '900 58px Inter, Arial, sans-serif';
    ctx.fillText(tyre.size, infoX, 232);

    // Brand & Model
    ctx.fillStyle = '#1e293b';
    ctx.font = '900 26px Inter, Arial, sans-serif';
    ctx.fillText(`${tyre.brand.toUpperCase()} ${tyre.modelName}`.slice(0, 26), infoX, 272);

    // Technical Specs Row
    if (config.showTreadAndSpecs) {
      ctx.fillStyle = '#475569';
      ctx.font = '700 16px Inter, Arial, sans-serif';
      const specsText = `Rim: ${tyre.rimDiameter}" • Cat: ${tyre.category} • Load/Speed: ${tyre.loadIndex || '91'} ${tyre.speedRating || 'H'}`;
      ctx.fillText(specsText.slice(0, 48), infoX, 304);
    }

    // Rack Location Box & Price Box
    const boxY = 326;
    const boxH = 86;

    if (config.showRackLocation) {
      const rackBoxW = config.showPrice ? 310 : rightEdge - infoX;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(infoX, boxY, rackBoxW, boxH);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '800 13px Inter, Arial, sans-serif';
      ctx.fillText('STOCK RACK BAY LOCATION', infoX + 16, boxY + 26);

      ctx.fillStyle = '#38bdf8';
      ctx.font = '900 24px monospace';
      ctx.fillText(rackCode, infoX + 16, boxY + 64);
    }

    if (config.showPrice) {
      const priceBoxX = config.showRackLocation ? infoX + 324 : infoX;
      const priceBoxW = rightEdge - priceBoxX;
      ctx.fillStyle = '#ecfdf5';
      ctx.fillRect(priceBoxX, boxY, priceBoxW, boxH);
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 3;
      ctx.strokeRect(priceBoxX, boxY, priceBoxW, boxH);

      ctx.fillStyle = '#047857';
      ctx.font = '800 13px Inter, Arial, sans-serif';
      ctx.fillText('RETAIL PRICE', priceBoxX + 16, boxY + 25);

      ctx.fillStyle = '#065f46';
      ctx.font = '900 30px Inter, Arial, sans-serif';
      ctx.fillText(`EC$ ${tyre.priceXCD}`, priceBoxX + 16, boxY + 58);

      ctx.fillStyle = '#059669';
      ctx.font = '700 14px Inter, Arial, sans-serif';
      ctx.fillText(`≈ US$ ${(tyre.priceXCD / 2.7).toFixed(0)}`, priceBoxX + 16, boxY + 78);
    }

    // Bottom Strip under QR & Details
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(20, 424, canvas.width - 40, 40);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(20, 424, canvas.width - 40, 40);

    ctx.fillStyle = '#334155';
    ctx.font = '700 15px monospace';
    ctx.fillText(`SCAN QR FOR INSTANT SKU LOOKUP & STOCK UPDATE • ID: ${tyre.id}`, 34, 449);

    ctx.textAlign = 'right';
    ctx.fillStyle = tyre.stockCount < 3 ? '#dc2626' : '#059669';
    ctx.font = '900 16px Inter, Arial, sans-serif';
    ctx.fillText(`LIVE STOCK: ${tyre.stockCount} UNITS`, rightEdge, 449);
    ctx.textAlign = 'left';
  }

  return canvas.toDataURL('image/png');
}

/**
 * Triggers a browser download of a single tyre SKU's custom QR rack sticker PNG
 */
export async function downloadTyreQrStickerPng(
  tyre: Tyre,
  configPartial?: Partial<QrRackStickerConfig>,
  customRackLocation?: string
): Promise<string> {
  const sku = getTyreSkuCode(tyre);
  const dataUrl = await renderTyreQrRackStickerCanvas(tyre, configPartial, customRackLocation);
  const filename = `qr-rack-sticker-${sku.toLowerCase()}.png`;

  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  return filename;
}

/**
 * Generates and downloads a multi-sticker PDF sheet for stock rack QR labels
 */
export async function generateQrRackStickersPdf(
  items: Array<{ tyre: Tyre; copies: number; rackLocation?: string }>,
  configPartial?: Partial<QrRackStickerConfig>,
  customFilename?: string
): Promise<{ filename: string; totalStickers: number; pageCount: number }> {
  const config: QrRackStickerConfig = {
    ...DEFAULT_QR_RACK_STICKER_CONFIG,
    ...configPartial,
  };

  // Expand items according to copies
  const expanded: Array<{ tyre: Tyre; rackLocation: string; qrDataUrl: string; sku: string }> = [];
  for (const entry of items) {
    if (!entry.tyre || entry.copies <= 0) continue;
    const sku = getTyreSkuCode(entry.tyre);
    const rackLocation = entry.rackLocation || getTyreRackBayCode(entry.tyre, config.rackZonePrefix);
    const payload = getFormattedQrPayload(entry.tyre, config.payloadType);
    const qrDataUrl = await generateCustomQrDataUrl(payload, 240, config.errorCorrection);
    for (let c = 0; c < entry.copies; c++) {
      expanded.push({ tyre: entry.tyre, rackLocation, qrDataUrl, sku });
    }
  }

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'in',
    format: 'letter',
  });

  // Determine grid geometry based on layoutFormat
  let cols = 2;
  let rows = 5;
  let labelW = 4.0;
  let labelH = 2.0;
  let leftMargin = 0.15625;
  let topMargin = 0.5;
  let colGap = 0.1875;
  let rowGap = 0.0;

  if (config.layoutFormat === 'square_2x2') {
    cols = 4;
    rows = 5;
    labelW = 1.9;
    labelH = 1.9;
    leftMargin = 0.25;
    topMargin = 0.5;
    colGap = 0.13;
    rowGap = 0.1;
  } else if (config.layoutFormat === 'heavy_bay_3x2') {
    cols = 2;
    rows = 4;
    labelW = 4.0;
    labelH = 2.4;
    leftMargin = 0.15625;
    topMargin = 0.5;
    colGap = 0.1875;
    rowGap = 0.08;
  } else if (config.layoutFormat === 'thermal_roll') {
    cols = 3;
    rows = 7;
    labelW = 2.5;
    labelH = 1.35;
    leftMargin = 0.35;
    topMargin = 0.5;
    colGap = 0.15;
    rowGap = 0.08;
  }

  const perPage = cols * rows;
  const totalPages = Math.max(1, Math.ceil(expanded.length / perPage));

  for (let p = 0; p < totalPages; p++) {
    if (p > 0) {
      doc.addPage('letter', 'portrait');
    }

    const pageItems = expanded.slice(p * perPage, (p + 1) * perPage);

    pageItems.forEach((item, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = leftMargin + col * (labelW + colGap);
      const y = topMargin + row * (labelH + rowGap);
      const { tyre, rackLocation, qrDataUrl, sku } = item;

      // Sticker Border
      if (config.showCutGuides) {
        doc.setDrawColor(148, 163, 184);
        doc.setLineWidth(0.01);
        doc.roundedRect(x, y, labelW, labelH, 0.04, 0.04, 'S');
      }

      if (config.layoutFormat === 'square_2x2') {
        // 2x2 Square Sticker Layout
        doc.setFillColor(15, 23, 42);
        doc.rect(x + 0.04, y + 0.04, labelW - 0.08, 0.22, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.5);
        doc.setTextColor(255, 255, 255);
        doc.text('MAX EXECUTIVE RACK QR', x + labelW / 2, y + 0.18, { align: 'center' });

        if (qrDataUrl) {
          doc.addImage(qrDataUrl, 'PNG', x + (labelW - 0.88) / 2, y + 0.29, 0.88, 0.88);
        }

        doc.setFont('courier', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(15, 23, 42);
        doc.text(sku, x + labelW / 2, y + 1.28, { align: 'center' });

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12);
        doc.text(tyre.size, x + labelW / 2, y + 1.47, { align: 'center' });

        doc.setFontSize(6.5);
        doc.setTextColor(71, 85, 105);
        doc.text(`${tyre.brand.toUpperCase()} ${tyre.modelName}`.slice(0, 22), x + labelW / 2, y + 1.60, {
          align: 'center',
        });

        doc.setFillColor(241, 245, 249);
        doc.rect(x + 0.06, y + 1.65, labelW - 0.12, 0.19, 'F');
        doc.setFont('courier', 'bold');
        doc.setFontSize(6.5);
        doc.setTextColor(15, 23, 42);
        const footerStr = config.showPrice
          ? `${rackLocation} • EC$${tyre.priceXCD}`
          : rackLocation;
        doc.text(footerStr, x + labelW / 2, y + 1.78, { align: 'center' });
      } else {
        // Horizontal Rack Label (2x4, 3x2, or thermal_roll)
        const qrSize = Math.min(labelH - 0.42, labelW * 0.34);

        // Top Bar
        doc.setFillColor(15, 23, 42);
        doc.rect(x + 0.05, y + 0.05, labelW - 0.1, 0.23, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7);
        doc.setTextColor(255, 255, 255);
        doc.text('MAX EXECUTIVE TIRES • PICHELIN STOCK RACK', x + 0.12, y + 0.20);

        if (config.showCondition) {
          const condLabel = tyre.condition === 'new' ? 'NEW' : 'USED';
          doc.setTextColor(56, 189, 248);
          doc.text(condLabel, x + labelW - 0.12, y + 0.20, { align: 'right' });
        }

        // QR Code on Left
        if (qrDataUrl) {
          doc.addImage(qrDataUrl, 'PNG', x + 0.1, y + 0.33, qrSize, qrSize);
        }

        const textX = x + qrSize + 0.2;
        const rightEdge = x + labelW - 0.12;

        // SKU Code
        doc.setFont('courier', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(15, 23, 42);
        doc.text(`SKU: ${sku}`, textX, y + 0.48);

        // Tyre Size
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(config.layoutFormat === 'thermal_roll' ? 12 : 16);
        doc.setTextColor(15, 23, 42);
        doc.text(tyre.size, textX, y + 0.74);

        // Brand & Model
        doc.setFontSize(8);
        doc.setTextColor(51, 65, 85);
        doc.text(`${tyre.brand.toUpperCase()} ${tyre.modelName}`.slice(0, 26), textX, y + 0.92);

        // Rack Bay Location
        if (config.showRackLocation) {
          doc.setFont('courier', 'bold');
          doc.setFontSize(8);
          doc.setTextColor(2, 132, 199);
          doc.text(`BAY: ${rackLocation}`, textX, y + 1.12);
        }

        // Retail Price
        if (config.showPrice) {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(11);
          doc.setTextColor(4, 120, 87);
          doc.text(`EC$ ${tyre.priceXCD}`, rightEdge, y + 0.74, { align: 'right' });

          doc.setFontSize(6.5);
          doc.setTextColor(100, 116, 139);
          doc.text(`≈ US$ ${(tyre.priceXCD / 2.7).toFixed(0)}`, rightEdge, y + 0.88, { align: 'right' });
        }

        // Specs & Stock Footer
        if (config.showTreadAndSpecs && labelH >= 1.8) {
          doc.setDrawColor(226, 232, 240);
          doc.setLineWidth(0.006);
          doc.line(x + 0.1, y + labelH - 0.26, rightEdge, y + labelH - 0.26);

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(6.5);
          doc.setTextColor(100, 116, 139);
          doc.text(
            `Scan QR to Lookup SKU & Update Stock • Rim ${tyre.rimDiameter}"`,
            x + 0.1,
            y + labelH - 0.12
          );
          doc.text(`Stock: ${tyre.stockCount}`, rightEdge, y + labelH - 0.12, { align: 'right' });
        }
      }
    });
  }

  const dateStr = new Date().toISOString().split('T')[0];
  const filename = customFilename || `max-executive-qr-rack-stickers-${dateStr}.pdf`;
  doc.save(filename);

  return {
    filename,
    totalStickers: expanded.length,
    pageCount: totalPages,
  };
}


/**
 * Decodes any scanned QR code payload, URL, JSON, SKU, Barcode, UPC-A, or Size string
 * and resolves the matching Tyre from the inventory list.
 */
export function matchTyreByQrOrSku(
  rawPayload: string,
  tyres: Tyre[]
): { matchedTyre: Tyre | null; extractedKey: string; formatType: string } {
  const raw = (rawPayload || '').trim();
  if (!raw || !tyres || tyres.length === 0) {
    return { matchedTyre: null, extractedKey: raw, formatType: 'empty' };
  }

  let candidateId = '';
  let candidateSku = '';
  let formatType = 'Direct SKU / Code';

  // 1. Check if payload is JSON (e.g. {"tyreId":"t-1","sku":"MET-2055516"})
  if (raw.startsWith('{') && raw.endsWith('}')) {
    try {
      const parsed = JSON.parse(raw);
      candidateId = String(parsed.tyreId || parsed.id || '').trim();
      candidateSku = String(parsed.sku || parsed.barcode || parsed.size || '').trim();
      formatType = 'QR JSON Payload';
    } catch {
      // Not valid JSON, continue
    }
  }

  // 2. Check if payload is a URL or query string with ?tyre=... or ?sku=...
  if (!candidateId && (raw.includes('?tyre=') || raw.includes('&tyre=') || raw.includes('?sku=') || raw.includes('&sku=') || /^https?:\/\//i.test(raw))) {
    try {
      const urlObj = raw.startsWith('http')
        ? new URL(raw)
        : new URL(raw.startsWith('?') ? `https://maxexecutivetires.dm/${raw}` : `https://maxexecutivetires.dm/?${raw}`);
      const tParam = urlObj.searchParams.get('tyre') || urlObj.searchParams.get('id');
      const sParam = urlObj.searchParams.get('sku') || urlObj.searchParams.get('barcode');
      if (tParam) candidateId = tParam.trim();
      if (sParam) candidateSku = sParam.trim();
      formatType = 'Product QR URL';
    } catch {
      const tyreMatch = raw.match(/[?&]tyre=([^&#\s]+)/i);
      const skuMatch = raw.match(/[?&]sku=([^&#\s]+)/i);
      if (tyreMatch) candidateId = decodeURIComponent(tyreMatch[1]);
      if (skuMatch) candidateSku = decodeURIComponent(skuMatch[1]);
      if (tyreMatch || skuMatch) formatType = 'Product QR URL';
    }
  }

  // 3. Check if payload starts with prefixes like "SKU:" or "MET-QR:"
  const prefixMatch = raw.match(/^(?:SKU|QR|TYRE|ID)[:=]\s*(.+)$/i);
  const lookupToken = (candidateId || candidateSku || (prefixMatch ? prefixMatch[1] : raw)).trim();
  const normalizedToken = lookupToken.toLowerCase().replace(/[\s/_-]/g, '');

  const matched = tyres.find((t) => {
    const idLower = t.id.toLowerCase();
    const skuLower = getTyreSkuCode(t).toLowerCase();
    const barcodeLower = getTyreBarcodeValue(t).toLowerCase();
    const upcLower = generateTyreUpcA(t).toLowerCase();
    const sizeLower = t.size.toLowerCase();

    // Exact matches on candidateId or candidateSku
    if (candidateId && idLower === candidateId.toLowerCase()) return true;
    if (candidateSku && (skuLower === candidateSku.toLowerCase() || barcodeLower === candidateSku.toLowerCase())) return true;

    // Direct matches on lookupToken
    if (idLower === lookupToken.toLowerCase()) {
      formatType = 'Tyre ID';
      return true;
    }
    if (skuLower === lookupToken.toLowerCase() || skuLower.replace(/[\s/_-]/g, '') === normalizedToken) {
      formatType = 'QR SKU Code';
      return true;
    }
    if (barcodeLower === lookupToken.toLowerCase() || barcodeLower.replace(/[\s/_-]/g, '') === normalizedToken) {
      formatType = 'Code-128 Barcode';
      return true;
    }
    if (upcLower === lookupToken.toLowerCase() || upcLower.replace(/\D/g, '') === lookupToken.replace(/\D/g, '') && lookupToken.replace(/\D/g, '').length === 12) {
      formatType = 'UPC-A 12-Digit';
      return true;
    }
    if (sizeLower === lookupToken.toLowerCase() || sizeLower.replace(/[\s/_-]/g, '') === normalizedToken) {
      formatType = 'Tyre Size Spec';
      return true;
    }

    // Partial size or brand+model match if token is at least 4 chars
    if (normalizedToken.length >= 4) {
      const brandModelSize = `${t.brand} ${t.modelName} ${t.size}`.toLowerCase().replace(/[\s/_-]/g, '');
      if (brandModelSize.includes(normalizedToken) || sizeLower.replace(/[\s/_-]/g, '').includes(normalizedToken)) {
        formatType = 'SKU / Model Search';
        return true;
      }
    }

    return false;
  });

  return {
    matchedTyre: matched || null,
    extractedKey: candidateSku || candidateId || lookupToken,
    formatType
  };
}

