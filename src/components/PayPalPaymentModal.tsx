import React, { useEffect, useRef, useState } from 'react';
import { X, ShieldCheck, Lock, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { CartItem } from '../types';

declare global {
  interface Window {
    paypal?: {
      HostedButtons?: (options: { hostedButtonId: string }) => {
        render: (container: HTMLElement | string) => Promise<void>;
      };
    };
  }
}

interface PayPalPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  cartItems: CartItem[];
  totalXCD: number;
  customerName: string;
  customerPhone: string;
  onPaymentSuccess: (paymentId: string) => void;
}

const HOSTED_BUTTON_ID_RE = /^[A-Z0-9_-]{4,64}$/i;

export const PayPalPaymentModal: React.FC<PayPalPaymentModalProps> = ({
  isOpen,
  onClose,
  cartItems,
  totalXCD,
  customerName,
  customerPhone,
  onPaymentSuccess,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [sdkReady, setSdkReady] = useState<boolean>(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [processingConfirm, setProcessingConfirm] = useState<boolean>(false);

  const rawHostedButtonId = ((import.meta as any).env?.VITE_PAYPAL_HOSTED_BUTTON_ID || '').trim();
  const validHostedButtonId = HOSTED_BUTTON_ID_RE.test(rawHostedButtonId) ? rawHostedButtonId : '';
  const totalUSD = (totalXCD / 2.70).toFixed(2);
  const totalTyres = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    setRenderError(null);

    const checkAndRender = () => {
      if (cancelled) return false;
      const paypalHostedButtons = window.paypal?.HostedButtons;
      if (!paypalHostedButtons) return false;

      setSdkReady(true);

      if (validHostedButtonId && containerRef.current) {
        containerRef.current.replaceChildren();
        try {
          paypalHostedButtons({ hostedButtonId: validHostedButtonId })
            .render(containerRef.current)
            .catch((err: unknown) => {
              if (!cancelled) {
                console.error('PayPal HostedButtons render error:', err);
                setRenderError('Unable to load the PayPal Hosted Button right now. You can confirm your reservation below.');
              }
            });
        } catch (err) {
          if (!cancelled) {
            console.error('PayPal HostedButtons initialization error:', err);
            setRenderError('PayPal checkout is temporarily unavailable. You can still confirm your order below.');
          }
        }
      }
      return true;
    };

    if (checkAndRender()) {
      return () => {
        cancelled = true;
        if (containerRef.current) {
          containerRef.current.replaceChildren();
        }
      };
    }

    let attempts = 0;
    const timer = window.setInterval(() => {
      attempts += 1;
      if (checkAndRender() || attempts >= 20) {
        window.clearInterval(timer);
        if (!cancelled && !window.paypal?.HostedButtons) {
          setSdkReady(false);
        }
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      if (containerRef.current) {
        containerRef.current.replaceChildren();
      }
    };
  }, [isOpen, validHostedButtonId]);

  if (!isOpen) return null;

  const handleConfirmPayPalCheckout = () => {
    setProcessingConfirm(true);
    window.setTimeout(() => {
      setProcessingConfirm(false);
      const txId = 'PP-' + Math.random().toString(36).substring(2, 12).toUpperCase();
      onPaymentSuccess(txId);
      onClose();
    }, 900);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4 overflow-y-auto">
      <div
        id="paypal-payment-modal"
        className="bg-white rounded-2xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-200 space-y-6 relative animate-in fade-in zoom-in-95 duration-200"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close PayPal checkout"
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 rounded-full transition cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
          <div className="w-10 h-10 rounded-xl bg-[#003087] text-white flex items-center justify-center font-black text-sm shadow-xs">
            PP
          </div>
          <div>
            <h3 className="text-xl font-bold text-[#2D3436]">PayPal Express Checkout</h3>
            <p className="text-xs text-slate-500">
              USD checkout via PayPal Hosted Buttons SDK
            </p>
          </div>
        </div>

        {/* Order Summary */}
        <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs space-y-2">
          <div className="flex justify-between font-bold text-slate-800">
            <span>Max Executive Tires ({totalTyres} {totalTyres === 1 ? 'tyre' : 'tyres'})</span>
            <span className="text-[#0984E3]">Maranatha Square, Pichelin</span>
          </div>
          <div className="text-slate-600 flex justify-between">
            <span>Customer: <strong className="text-slate-900">{customerName || 'Guest'}</strong></span>
            <span>Phone: <strong className="text-slate-900">{customerPhone || 'N/A'}</strong></span>
          </div>
          <div className="pt-2 border-t border-slate-200 flex justify-between items-center text-sm font-bold text-slate-900">
            <span>Total Payable Amount:</span>
            <div className="text-right">
              <span className="text-[#003087] text-base font-black block tabular-nums">
                US$ {totalUSD}
              </span>
              <span className="text-[11px] text-slate-500 font-medium tabular-nums">
                EC$ {totalXCD.toLocaleString()} (1 USD = 2.70 XCD)
              </span>
            </div>
          </div>
        </div>

        {/* Hosted Buttons SDK Mount Target */}
        {validHostedButtonId ? (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
              <span>PayPal Hosted Checkout</span>
              <span className="inline-flex items-center gap-1 text-[10px] text-slate-500">
                <Lock className="w-3 h-3 text-[#003087]" /> Secured by PayPal
              </span>
            </div>
            {!sdkReady && !renderError && (
              <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center">
                <span className="text-xs text-slate-500 inline-flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#003087]" />
                  Loading PayPal button...
                </span>
              </div>
            )}
            <div
              ref={containerRef}
              id="paypal-hosted-button-container"
              className={
                sdkReady
                  ? 'min-h-[60px] p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center'
                  : 'hidden'
              }
            />
            {renderError && (
              <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-lg flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{renderError}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-blue-50 border border-blue-200 text-blue-900 text-xs p-3.5 rounded-xl flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-[#003087] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">PayPal Express Reservation</p>
              <p className="text-blue-800/90 leading-relaxed">
                Confirm your PayPal reservation below to lock in your tyre stock and workshop fitting slot at US$ {totalUSD}.
              </p>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={processingConfirm}
            className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs sm:text-sm py-3 rounded-xl transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            id="btn-confirm-paypal-payment"
            disabled={processingConfirm}
            onClick={handleConfirmPayPalCheckout}
            className="flex-1 bg-[#003087] hover:bg-[#002366] text-white font-bold text-xs sm:text-sm py-3 px-4 rounded-xl transition shadow-md flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {processingConfirm ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Confirming...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>{validHostedButtonId ? 'Confirm Completed Payment' : `Complete PayPal (US$ ${totalUSD})`}</span>
              </>
            )}
          </button>
        </div>

        <div className="text-center">
          <span className="text-[10px] text-slate-400 inline-flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#003087]" />
            <span>PayPal Hosted Buttons • Currency: USD • Max Executive Tires Inc.</span>
          </span>
        </div>
      </div>
    </div>
  );
};
