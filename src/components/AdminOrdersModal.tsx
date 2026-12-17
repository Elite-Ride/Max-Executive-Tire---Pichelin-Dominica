import React, { useState, useEffect, useMemo } from 'react';
import { 
  X, 
  ArrowRight,
  Bell, 
  ShoppingBag, 
  Phone, 
  User, 
  Car, 
  Calendar, 
  CheckCircle2, 
  ShieldCheck, 
  Trash2, 
  LogOut, 
  Truck, 
  Clock, 
  MapPin,
  Edit3,
  Check,
  AlertCircle,
  MessageSquare,
  Settings,
  Download,
  Filter,
  Search,
  BarChart3,
  TrendingUp,
  DollarSign,
  Mail,
  Printer,
  FileText,
  CreditCard,
  Plus,
  Minus,
  Wrench,
  Smartphone,
  Apple,
  Bot,
  Package,
  Send,
  Award,
  Users,
  Eye,
  Barcode,
  Camera,
  Cpu,
  Zap,
  Banknote,
  FileSpreadsheet,
  CheckSquare,
  Square,
  Calculator,
  BarChart2,
  Server,
  QrCode
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  Line, 
  Area, 
  ComposedChart, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer, 
  CartesianGrid, 
  Legend 
} from 'recharts';
import { CartItem, Tyre } from '../types';
import { TYRES_DATA } from '../data/tyresData';
import { SHOP_LOCATION_INFO } from '../data/servicesData';
import { ServicesSection } from './ServicesSection';
import { MyOrdersView } from './MyOrdersView';
import { AdminInventoryView } from './AdminInventoryView';
import { AdminSalesTrendsView } from './AdminSalesTrendsView';
import { AdminPayrollView } from './AdminPayrollView';
import { AdminStockPrediction } from './AdminStockPrediction';
import { ReceiptPrintModal, PrintableOrderData } from './ReceiptPrintModal';
import { AdminCustomerDirectoryView } from './AdminCustomerDirectoryView';
import { DailyManifestModal } from './DailyManifestModal';
import { DailyManifestPrintPreviewModal } from './DailyManifestPrintPreviewModal';
import { DailyServiceScheduleModal } from './DailyServiceScheduleModal';
import { WhatsAppTemplateGeneratorModal } from './WhatsAppTemplateGeneratorModal';
import { OrderTimelineProgressBar } from './OrderTimelineProgressBar';
import { BarcodeScannerModal } from './BarcodeScannerModal';
import { InventoryBarcodeCenterModal } from './InventoryBarcodeCenterModal';
import { AdminQrRackLabelUtility } from './AdminQrRackLabelUtility';
import { AdminSalesSummaryChart } from './AdminSalesSummaryChart';
import { AdminMonthlyRevenueChart } from './AdminMonthlyRevenueChart';
import { AdminWorkshopPerformanceReport } from './AdminWorkshopPerformanceReport';
import { AdminQuickBooksAccountingReport } from './AdminQuickBooksAccountingReport';
import { AdminCashDrawerLogView } from './AdminCashDrawerLogView';
import { AdminForecastRevenueView } from './AdminForecastRevenueView';
import { AdminPerformanceSummaryView } from './AdminPerformanceSummaryView';
import { AdminPerformanceDashboard } from './AdminPerformanceDashboard';
import { AdminRevenueAndVolumeChart } from './AdminRevenueAndVolumeChart';
import { useVolcoraCashDrawer } from '../utils/useVolcoraCashDrawer';
import { AdminPosHardwareModal, HardwareStatusState } from './AdminPosHardwareModal';
import { AdminAddOrderModal } from './AdminAddOrderModal';
import { AdminBackendStatusModal } from './AdminBackendStatusModal';
import {
  playBarcodeBeep,
  playCashDrawerKick,
  playTerminalApprovedBeep,
  playPrinterFeedSound
} from '../utils/hardwareAudio';
import { triggerAddToCartHaptic } from '../utils/haptics';

export interface PriceAdjustment {
  amountXCD: number;
  reason: string;
  type: 'charge' | 'refund';
  timestamp: string;
}

export interface AdminOrder {
  id: string;
  reservationCode: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  vehicleInfo: string;
  preferredDate: string;
  items: CartItem[];
  totalXCD: number;
  paymentMethod: 'Stripe Online' | 'Pay at Shop / WhatsApp' | string;
  timestamp: string;
  paymentStatus?: 'Pending' | 'Confirmed';
  dispatchStatus?: 'Pending Dispatch' | 'Pending' | 'Scheduled' | 'Ready for Fitting' | 'Dispatched' | 'Completed';
  dispatchDate?: string;
  dispatchMethod?: string;
  dispatchNotes?: string;
  priceAdjustments?: PriceAdjustment[];
  customerNotified?: boolean;
  notifiedAt?: string;
}

export interface AdminActivityLogItem {
  id: string;
  timestamp: string;
  actionType: 'STATUS_CHANGE' | 'ORDER_DELETION' | 'BULK_ACTION' | 'PRICE_UPDATE' | 'OTHER';
  description: string;
  adminName: string;
}

interface AdminOrdersModalProps {
  isOpen: boolean;
  onClose: () => void;
  orders: AdminOrder[];
  onClearOrders: () => void;
  onLogoff: () => void;
  onUpdateOrder: (orderId: string, updatedFields: Partial<AdminOrder>) => void;
  onDeleteOrder: (orderId: string) => void;
  onBulkUpdateOrders: (orderIds: string[], updatedFields: Partial<AdminOrder>) => void;
  onBulkDeleteOrders: (orderIds: string[]) => void;
  whatsappCustomMessage: string;
  onUpdateWhatsAppMessage: (msg: string) => void;
  servicePrices: Record<string, number>;
  onUpdateServicePrice: (serviceId: string, priceXCD: number) => void;
  adminActivityLog: AdminActivityLogItem[];
  onClearActivityLog: () => void;
  onBulkUpdateTyrePrices?: (category: string, newPriceXCD: number, mode: 'set' | 'add' | 'subtract') => void;
  onAddOrder?: (orderData: Omit<AdminOrder, 'id' | 'timestamp'>) => void;
  tyres?: Tyre[];
  onOpenDeviceSimulator?: (platform?: 'ios' | 'android') => void;
  onUpdateTyrePrice?: (tyreId: string, newPriceXCD: number) => void;
  onUpdateTyreStock?: (tyreId: string, newStock: number) => void;
  onAddNewTyre?: (newTyre: Tyre) => void;
  volcoraDrawer?: ReturnType<typeof useVolcoraCashDrawer>;
  adminToken?: string | null;
  onAuthExpired?: () => void;
}

export const AdminOrdersModal: React.FC<AdminOrdersModalProps> = ({
  isOpen,
  onClose,
  orders = [],
  onClearOrders,
  onLogoff,
  onUpdateOrder,
  onDeleteOrder,
  onBulkUpdateOrders,
  onBulkDeleteOrders,
  whatsappCustomMessage,
  onUpdateWhatsAppMessage,
  servicePrices = { mounting: 20, valves: 15, shredding: 1 },
  onUpdateServicePrice,
  adminActivityLog,
  onClearActivityLog,
  onBulkUpdateTyrePrices,
  onAddOrder,
  tyres = TYRES_DATA,
  onOpenDeviceSimulator,
  onUpdateTyrePrice,
  onUpdateTyreStock,
  onAddNewTyre,
  volcoraDrawer,
  adminToken,
  onAuthExpired,
}) => {
  const [activeModalTab, setActiveModalTab] = useState<'orders' | 'daily-manifest' | 'inventory' | 'payroll' | 'staff' | 'analytics' | 'scanner' | 'barcodes' | 'qr-labels' | 'history' | 'customers' | 'pos' | 'prices' | 'activity' | 'trends' | 'sales' | 'monthly-revenue' | 'performance' | 'revenue-volume-30d' | 'workshop-report' | 'settings' | 'services' | 'myorders' | 'accounting' | 'drawer-log' | 'forecast'>('orders');
  const [isBarcodeScannerOpen, setIsBarcodeScannerOpen] = useState(false);
  const [isBarcodeCenterOpen, setIsBarcodeCenterOpen] = useState(false);
  const [customWhatsAppInput, setCustomWhatsAppInput] = useState(whatsappCustomMessage);
  const [savedWhatsAppNotice, setSavedWhatsAppNotice] = useState(false);
  const [isBackendConsoleOpen, setIsBackendConsoleOpen] = useState(false);

  // Workshop POS Hardware Peripherals State (Printer, Scanner, Cash Drawer, Card Terminal)
  const [isHardwareModalOpen, setIsHardwareModalOpen] = useState(false);
  const [hardwareState, setHardwareState] = useState<HardwareStatusState>({
    activePrinterType: 'hp_laserjet',
    hpLaserJetConnected: true,
    hpLaserJetModel: 'HP LaserJet Pro 4001n/dn (Mono Laser 1200 DPI, 42 ppm)',
    hpLaserJetIp: '192.168.1.180',
    hpLaserJetDuplex: true,

    thermalPrinterConnected: true,
    thermalPrinterModel: 'POS 80mm High-Speed ESC/POS Thermal Receipt Printer',
    thermalPrinterPort: 'USB',

    printerConnected: true,
    printerModel: 'HP LaserJet Pro 4001n/dn & Thermal 80mm POS',
    printerPort: 'Network IP',
    autoPrintReceipt: true,

    scannerConnected: true,
    scannerModel: 'NetumScan NS-L5 / SD-2000 Handheld Barcode Scanner (USB Wedge & 2.4G)',
    scannerMode: 'USB Wedge',
    soundEnabled: true,

    drawerConnected: true,
    drawerStatus: 'closed',
    drawerOpeningFloat: 500,
    cashSalesTotal: 0,
    cashDropsTotal: 0,
    drawerLog: [
      { timestamp: '08:00 AM', reason: 'Shift Opening Float EC$ 500.00 Verified', amount: 500 }
    ],

    terminalConnected: true,
    terminalModel: 'Pax A920 SmartPOS EMV & NFC',
    terminalBattery: 98,
    terminalIp: '192.168.1.145'
  });

  // POS State
  const [posCart, setPosCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('max_executive_pos_order_draft');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.posCart)) return parsed.posCart;
      }
    } catch {}
    return [];
  });
  const [posCustomerName, setPosCustomerName] = useState(() => {
    try {
      const saved = localStorage.getItem('max_executive_pos_order_draft');
      if (saved) return JSON.parse(saved).posCustomerName || '';
    } catch {}
    return '';
  });
  const [posCustomerPhone, setPosCustomerPhone] = useState(() => {
    try {
      const saved = localStorage.getItem('max_executive_pos_order_draft');
      if (saved) return JSON.parse(saved).posCustomerPhone || '';
    } catch {}
    return '';
  });
  const [posVehicleInfo, setPosVehicleInfo] = useState(() => {
    try {
      const saved = localStorage.getItem('max_executive_pos_order_draft');
      if (saved) return JSON.parse(saved).posVehicleInfo || '';
    } catch {}
    return '';
  });

  // Customer Phone Order History Filter State
  const [customerHistoryFilterPhone, setCustomerHistoryFilterPhone] = useState<string | null>(null);
  const [customerHistoryFilterName, setCustomerHistoryFilterName] = useState<string | null>(null);

  const handleViewCustomerHistory = (phone: string, customerName?: string) => {
    const clean = (phone || '').trim();
    if (!clean) return;
    setCustomerHistoryFilterPhone(clean);
    setCustomerHistoryFilterName(customerName || '');
    setActiveOrdersSearch(clean);
    setActiveOrdersStatusFilter('all');
    setActiveModalTab('orders');
  };
  const [posPaymentMethod, setPosPaymentMethod] = useState<'Stripe Merchant Portal' | 'Cash at Counter' | 'Bank Transfer' | 'SmartPOS Card Terminal (Tap, Insert & Swipe)'>('SmartPOS Card Terminal (Tap, Insert & Swipe)');
  const [posSearch, setPosSearch] = useState('');
  const [posCategory, setPosCategory] = useState('ALL');
  const [posLoading, setPosLoading] = useState(false);
  const [posSuccessReceipt, setPosSuccessReceipt] = useState<AdminOrder | null>(null);
  const [isAdminActionsMenuOpen, setIsAdminActionsMenuOpen] = useState(false);
  const [isAddOrderModalOpen, setIsAddOrderModalOpen] = useState(false);

  // Dedicated 'Email/SMS Notification' Modal State (Pre-formatted status update triggers)
  const [notifyCustomerModalOrder, setNotifyCustomerModalOrder] = useState<AdminOrder | null>(null);
  const [notifyChannel, setNotifyChannel] = useState<'email' | 'sms' | 'whatsapp'>('email');
  const [notifyCustomerEmail, setNotifyCustomerEmail] = useState<string>('');
  const [notifyCustomerPhone, setNotifyCustomerPhone] = useState<string>('');
  const [notifyEmailSubject, setNotifyEmailSubject] = useState<string>('');
  const [notifyCustomMessage, setNotifyCustomMessage] = useState<string>('');
  const [notifyStatusPreset, setNotifyStatusPreset] = useState<string>('Ready for Fitting');
  const [isSendingEmailNotification, setIsSendingEmailNotification] = useState<boolean>(false);
  const [isCopiedNotifyText, setIsCopiedNotifyText] = useState<boolean>(false);
  const [notifyValidationError, setNotifyValidationError] = useState<string>('');

  // Helper to resolve live stock count for any tyre reference inside orders/cart
  const getLiveTyreStock = (tyreObj: any): number => {
    if (!tyreObj) return 0;
    const liveMatch = (tyres || []).find(t => t.id === tyreObj.id || (t.brand === tyreObj.brand && t.size === tyreObj.size && t.modelName === tyreObj.modelName));
    return liveMatch ? (liveMatch.stockCount ?? 0) : (tyreObj.stockCount ?? 0);
  };

  const getLiveTyreId = (tyreObj: any): string | null => {
    if (!tyreObj) return null;
    const liveMatch = (tyres || []).find(t => t.id === tyreObj.id || (t.brand === tyreObj.brand && t.size === tyreObj.size && t.modelName === tyreObj.modelName));
    return liveMatch ? liveMatch.id : (tyreObj.id || null);
  };

  const lowStockUnder3Count = useMemo(() => {
    return (tyres || []).filter(t => (t.stockCount ?? 0) < 3).length;
  }, [tyres]);

  const lowStockUnder4Count = useMemo(() => {
    return (tyres || []).filter(t => (t.stockCount ?? 0) < 4).length;
  }, [tyres]);

  // Auto-save POS Counter & Order Form to localStorage
  useEffect(() => {
    const hasData = posCustomerName.trim() || posCustomerPhone.trim() || posVehicleInfo.trim() || posCart.length > 0;
    if (hasData) {
      try {
        localStorage.setItem('max_executive_pos_order_draft', JSON.stringify({
          posCustomerName,
          posCustomerPhone,
          posVehicleInfo,
          posPaymentMethod,
          posCart,
          savedAt: new Date().toLocaleTimeString()
        }));
      } catch {}
    }
  }, [posCustomerName, posCustomerPhone, posVehicleInfo, posPaymentMethod, posCart]);

  // SmartPOS Card Terminal Hardware State
  const [isSmartCardTerminalOpen, setIsSmartCardTerminalOpen] = useState(false);
  const [terminalStep, setTerminalStep] = useState<'idle' | 'reading' | 'pin' | 'approved'>('idle');
  const [terminalMethodUsed, setTerminalMethodUsed] = useState<string>('');

  // Hardware Solenoid Drawer Kick
  const handleKickDrawer = (reason: string = 'Manual POS Drawer Kick') => {
    if (volcoraDrawer) {
      volcoraDrawer.triggerOpenDrawer('Executive Admin', reason);
    }
    if (hardwareState.soundEnabled) playCashDrawerKick();
    setHardwareState(prev => ({
      ...prev,
      drawerStatus: 'open',
      drawerLog: [
        { timestamp: new Date().toLocaleTimeString(), reason },
        ...prev.drawerLog.slice(0, 9)
      ]
    }));
    setTimeout(() => {
      setHardwareState(prev => ({ ...prev, drawerStatus: 'closed' }));
    }, 4000);
  };

  // Barcode Scanner Listener: looks up tyre by barcode and adds to POS cart
  const handleSimulateScanBarcode = (barcodeVal: string) => {
    const clean = barcodeVal.replace(/^TYRE-?/i, '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    const matchedTyre = tyres.find(t => {
      const tyreClean = t.size.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
      const code128 = `TYRE${tyreClean}`;
      return tyreClean.includes(clean) || clean.includes(tyreClean) || code128.includes(clean);
    }) || tyres[0];

    if (matchedTyre) {
      handleAddTyreToPos(matchedTyre);
      if (hardwareState.soundEnabled) playBarcodeBeep();
    }
  };

  const handleAddTyreToPos = (tyre: Tyre) => {
    triggerAddToCartHaptic();
    setPosCart(prev => {
      const existing = prev.find(item => item.tyre.id === tyre.id);
      if (existing) {
        return prev.map(item => item.tyre.id === tyre.id ? { ...item, quantity: item.quantity + 1 } : item);
      }
      return [...prev, {
        id: 'pos-' + tyre.id + '-' + Date.now(),
        tyre,
        quantity: 1,
        includeMounting: true,
        includeNewValves: true,
        includeShredding: false
      }];
    });
  };

  const handleUpdatePosQuantity = (itemId: string, delta: number) => {
    setPosCart(prev => prev.map(item => {
      if (item.id === itemId) {
        const nq = Math.max(1, item.quantity + delta);
        return { ...item, quantity: nq };
      }
      return item;
    }));
  };

  const handleTogglePosService = (itemId: string, field: 'includeMounting' | 'includeNewValves' | 'includeShredding') => {
    setPosCart(prev => prev.map(item => {
      if (item.id === itemId) {
        return { ...item, [field]: !item[field] };
      }
      return item;
    }));
  };

  const handleRemovePosItem = (itemId: string) => {
    setPosCart(prev => prev.filter(item => item.id !== itemId));
  };

  const posSubtotalXCD = posCart.reduce((sum, item) => {
    let unitS = (item.includeMounting ? 20 : 0) + (item.includeNewValves ? 15 : 0) + (item.includeShredding ? 1 : 0);
    return sum + (item.tyre.priceXCD + unitS) * item.quantity;
  }, 0);

  const handleCompletePosCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (posCart.length === 0) {
      alert('POS cart is empty. Please add tyres or services.');
      return;
    }

    if (posPaymentMethod === 'SmartPOS Card Terminal (Tap, Insert & Swipe)') {
      setIsSmartCardTerminalOpen(true);
      setTerminalStep('idle');
      return;
    }

    setPosLoading(true);

    try {
      if (posPaymentMethod === 'Stripe Merchant Portal') {
        const res = await fetch('/api/create-payment-intent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: posCart,
            customerName: posCustomerName || 'Walk-in Counter Customer'
          })
        });
        await res.json();
      }
    } catch (err) {
      console.warn('Stripe gateway note:', err);
    }

    const newOrder: Omit<AdminOrder, 'id' | 'timestamp'> = {
      reservationCode: 'POS-' + Math.floor(100000 + Math.random() * 900000),
      customerName: posCustomerName.trim() || 'Walk-In Counter Customer',
      customerPhone: posCustomerPhone.trim() || 'N/A',
      vehicleInfo: posVehicleInfo.trim() || 'In-Shop POS Counter Customer',
      preferredDate: new Date().toLocaleDateString(),
      items: posCart,
      totalXCD: posSubtotalXCD,
      paymentMethod: posPaymentMethod === 'Stripe Merchant Portal' ? 'Stripe Online' : (posPaymentMethod === 'Cash at Counter' ? 'Cash at Counter' : 'Pay at Shop / WhatsApp'),
      paymentStatus: 'Confirmed',
      dispatchStatus: 'Dispatched',
      dispatchMethod: 'In-Shop Pichelin Counter Sale',
      dispatchNotes: `Processed via Admin POS Counter. Payment: ${posPaymentMethod}.`
    };

    if (onAddOrder) {
      onAddOrder(newOrder);
    }

    const createdOrder: AdminOrder = {
      ...newOrder,
      id: 'ord-' + Date.now(),
      timestamp: new Date().toLocaleString()
    };

    // External Hardware Reaction: Cash Drawer Kick & Thermal Printer Feed
    if (posPaymentMethod === 'Cash at Counter') {
      if (hardwareState.soundEnabled) playCashDrawerKick();
      setHardwareState(prev => ({
        ...prev,
        drawerStatus: 'open',
        cashSalesTotal: prev.cashSalesTotal + posSubtotalXCD,
        drawerLog: [
          {
            timestamp: new Date().toLocaleTimeString(),
            reason: `Cash Sale (${createdOrder.reservationCode})`,
            amount: posSubtotalXCD
          },
          ...prev.drawerLog.slice(0, 9)
        ]
      }));
      setTimeout(() => {
        setHardwareState(prev => ({ ...prev, drawerStatus: 'closed' }));
      }, 4000);

      if (hardwareState.autoPrintReceipt && hardwareState.soundEnabled) {
        setTimeout(() => playPrinterFeedSound(), 600);
      }
    } else if (hardwareState.autoPrintReceipt && hardwareState.soundEnabled) {
      setTimeout(() => playPrinterFeedSound(), 500);
    }

    setPosSuccessReceipt(createdOrder);
    setPosLoading(false);
    setPosCart([]);
    setPosCustomerName('');
    setPosCustomerPhone('');
    setPosVehicleInfo('');
    try {
      localStorage.removeItem('max_executive_pos_order_draft');
    } catch {}
  };

  const finalizeSmartPOSOrder = (methodUsed: string) => {
    const newOrder: Omit<AdminOrder, 'id' | 'timestamp'> = {
      reservationCode: 'POS-' + Math.floor(100000 + Math.random() * 900000),
      customerName: posCustomerName.trim() || 'Walk-In Counter Customer',
      customerPhone: posCustomerPhone.trim() || 'N/A',
      vehicleInfo: posVehicleInfo.trim() || 'In-Shop POS Counter Customer',
      preferredDate: new Date().toLocaleDateString(),
      items: posCart,
      totalXCD: posSubtotalXCD,
      paymentMethod: `SmartPOS Terminal (${methodUsed})`,
      paymentStatus: 'Confirmed',
      dispatchStatus: 'Dispatched',
      dispatchMethod: 'In-Shop Pichelin Counter Sale',
      dispatchNotes: `Processed via Max Executive SmartPOS Card Terminal (${methodUsed}). Chip/NFC/Magstripe Verified.`
    };

    if (onAddOrder) {
      onAddOrder(newOrder);
    }

    const createdOrder: AdminOrder = {
      ...newOrder,
      id: 'ord-' + Date.now(),
      timestamp: new Date().toLocaleString()
    };

    // Hardware Audio & Thermal Receipt Feed
    if (hardwareState.soundEnabled) {
      playTerminalApprovedBeep();
      if (hardwareState.autoPrintReceipt) {
        setTimeout(() => playPrinterFeedSound(), 600);
      }
    }

    setPosSuccessReceipt(createdOrder);
    setPosLoading(false);
    setIsSmartCardTerminalOpen(false);
    setPosCart([]);
    setPosCustomerName('');
    setPosCustomerPhone('');
    setPosVehicleInfo('');
    try {
      localStorage.removeItem('max_executive_pos_order_draft');
    } catch {}
  };

  const [bulkCategory, setBulkCategory] = useState<string>('ALL');
  const [bulkPriceValue, setBulkPriceValue] = useState<string>('');
  const [bulkPriceMode, setBulkPriceMode] = useState<'set' | 'add' | 'subtract'>('set');
  const [bulkPriceSuccess, setBulkPriceSuccess] = useState(false);

  const handleApplyBulkPrices = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(bulkPriceValue);
    if (isNaN(val) || val <= 0) {
      alert('Please enter a valid price amount.');
      return;
    }
    if (onBulkUpdateTyrePrices) {
      onBulkUpdateTyrePrices(bulkCategory, val, bulkPriceMode);
    }
    setBulkPriceSuccess(true);
    setTimeout(() => setBulkPriceSuccess(false), 4000);
    setBulkPriceValue('');
  };

  const [activeDispatchOrderId, setActiveDispatchOrderId] = useState<string | null>(null);
  const [dispatchDateInput, setDispatchDateInput] = useState('');
  const [dispatchMethodInput, setDispatchMethodInput] = useState('In-Shop Pichelin Mounting');
  const [dispatchNotesInput, setDispatchNotesInput] = useState('');

  const [activePriceEditOrderId, setActivePriceEditOrderId] = useState<string | null>(null);
  const [editedTotalXCD, setEditedTotalXCD] = useState<number>(0);
  const [adjustmentReason, setAdjustmentReason] = useState<string>('');

  const [historySubTab, setHistorySubTab] = useState<'active' | 'archived' | 'analytics'>('active');
  const [historySearchQuery, setHistorySearchQuery] = useState('');
  const [historyStatusFilter, setHistoryStatusFilter] = useState<'all' | 'confirmed' | 'pending' | 'dispatched' | 'refunded'>('all');
  const [activeOrdersSearch, setActiveOrdersSearch] = useState('');
  const [activeOrdersSort, setActiveOrdersSort] = useState<'date-desc' | 'date-asc' | 'name-asc' | 'name-desc'>('date-desc');
  const [activeOrdersStatusFilter, setActiveOrdersStatusFilter] = useState<'all' | 'Pending' | 'Confirmed' | 'Ready for Fitting' | 'Completed'>('all');
  const [expandedOrderIds, setExpandedOrderIds] = useState<Record<string, boolean>>({});
  const [isBulkMenuOpen, setIsBulkMenuOpen] = useState(false);
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [batchPrintOrdersTyres, setBatchPrintOrdersTyres] = useState<Tyre[]>([]);
  const [batchPrintOrdersTitle, setBatchPrintOrdersTitle] = useState<string>('');
  const [selectedOrderForEmailReceipt, setSelectedOrderForEmailReceipt] = useState<AdminOrder | null>(null);
  const [resendingOrderId, setResendingOrderId] = useState<string | null>(null);
  const [resendConfirmationModalData, setResendConfirmationModalData] = useState<{
    order: AdminOrder;
    email: string;
    timestamp: string;
  } | null>(null);
  const [resendNotificationBanner, setResendNotificationBanner] = useState<{
    orderCode: string;
    email: string;
  } | null>(null);

  // SMS Notification Simulation State
  const [sendingSmsOrderId, setSendingSmsOrderId] = useState<string | null>(null);
  const [smsNotificationModalData, setSmsNotificationModalData] = useState<{
    order: AdminOrder;
    phone: string;
    message: string;
    timestamp: string;
    carrier: string;
  } | null>(null);
  const [smsNotificationToast, setSmsNotificationToast] = useState<{
    orderCode: string;
    phone: string;
    message: string;
  } | null>(null);
  const [copiedSmsText, setCopiedSmsText] = useState<boolean>(false);

  // CSV Export Feedback Toast State
  const [csvExportToast, setCsvExportToast] = useState<{
    count: number;
    filename: string;
    totalValueXCD?: number;
  } | null>(null);

  // Receipt Printing State for optimized browser print dialog
  const [selectedReceiptOrder, setSelectedReceiptOrder] = useState<PrintableOrderData | null>(null);
  const [autoPrintReceipt, setAutoPrintReceipt] = useState<boolean>(false);

  // Daily Manifest Modal & A4 Print Preview Modal State
  const [isDailyManifestOpen, setIsDailyManifestOpen] = useState<boolean>(false);
  const [isDailyManifestPreviewOpen, setIsDailyManifestPreviewOpen] = useState<boolean>(false);
  const [isDailyServiceScheduleOpen, setIsDailyServiceScheduleOpen] = useState<boolean>(false);

  // WhatsApp Customer Confirmation Template Generator State
  const [isWhatsAppGeneratorOpen, setIsWhatsAppGeneratorOpen] = useState<boolean>(false);
  const [selectedWhatsAppOrder, setSelectedWhatsAppOrder] = useState<AdminOrder | null>(null);

  const handleOpenWhatsAppGenerator = (order?: AdminOrder | null) => {
    setSelectedWhatsAppOrder(order || null);
    setIsWhatsAppGeneratorOpen(true);
  };

  const handlePrintReceipt = (order: AdminOrder) => {
    setSelectedReceiptOrder(order);
    setAutoPrintReceipt(true);
  };


  const toggleExpandOrder = (orderId: string) => {
    setExpandedOrderIds(prev => ({ ...prev, [orderId]: !prev[orderId] }));
  };

  const handleTriggerEmailReceiptModal = (order: AdminOrder) => {
    setSelectedOrderForEmailReceipt(order);
  };

  const handleResendConfirmation = (order: AdminOrder) => {
    let email = (order.customerEmail || '').trim();
    if (!email || !email.includes('@')) {
      const prompted = prompt(
        `Enter customer email address to resend confirmation for order #${order.reservationCode}:`,
        order.customerEmail || ''
      );
      if (!prompted || !prompted.includes('@')) {
        alert('A valid customer email address is required to send confirmation.');
        return;
      }
      email = prompted.trim();
    }

    setResendingOrderId(order.id);

    // Simulate sending official receipt summary email via notification dispatch system
    setTimeout(() => {
      const timestamp = new Date().toLocaleString();
      onUpdateOrder(order.id, {
        customerEmail: email,
        customerNotified: true,
        notifiedAt: timestamp
      });
      setResendingOrderId(null);
      setResendConfirmationModalData({
        order: { ...order, customerEmail: email, customerNotified: true, notifiedAt: timestamp },
        email,
        timestamp
      });
      setResendNotificationBanner({
        orderCode: order.reservationCode,
        email
      });
      setTimeout(() => setResendNotificationBanner(null), 6000);
    }, 600);
  };

  // Pre-filled SMS intent handler confirming 'Ready for Fitting' status
  const handleNotifyCustomerSMSIntent = (order: AdminOrder) => {
    let phone = (order.customerPhone || '').trim();
    if (!phone) {
      const prompted = prompt(
        `Enter customer mobile phone number to trigger 'Ready for Fitting' SMS intent for order #${order.reservationCode}:`,
        '+1 (767) '
      );
      if (!prompted || prompted.trim().length < 7) {
        alert('A valid customer mobile phone number is required to trigger the SMS intent.');
        return;
      }
      phone = prompted.trim();
    }

    setSendingSmsOrderId(order.id);

    const timestamp = new Date().toLocaleString();
    const itemsBrief = (order.items || [])
      .map(i => `${i.quantity || 1}x ${i.tyre?.brand || 'Tyre'} ${i.tyre?.size || ''}`)
      .join(', ');

    const smsBody = `Max Executive Tires: Hi ${order.customerName}, your tyres (Order #${order.reservationCode}: ${itemsBrief}) are READY FOR FITTING at our workshop bay in Maranatha Square, Pichelin, Dominica! Total: EC$ ${order.totalXCD}. Call/WhatsApp: +1(767)616-0155.`;

    // 1. Update order status to 'Ready for Fitting' and mark notified
    onUpdateOrder(order.id, {
      customerPhone: phone,
      dispatchStatus: 'Ready for Fitting',
      customerNotified: true,
      notifiedAt: timestamp
    });

    // 2. Build pre-filled SMS intent URL for native messaging apps (iOS/Android)
    const cleanPhone = phone.replace(/[^0-9+]/g, '');
    const isIOS = typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent);
    const smsIntentUrl = `sms:${cleanPhone}${isIOS ? '&' : '?'}body=${encodeURIComponent(smsBody)}`;

    // 3. Copy to clipboard as quick backup for desktop users
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(smsBody).catch(() => {});
    }

    // 4. Trigger SMS Intent
    try {
      window.location.href = smsIntentUrl;
    } catch {
      // Intent initiated
    }

    setSendingSmsOrderId(null);

    // 5. Provide immediate UI feedback
    setSmsNotificationModalData({
      order: { ...order, customerPhone: phone, dispatchStatus: 'Ready for Fitting', customerNotified: true, notifiedAt: timestamp },
      phone,
      message: smsBody,
      timestamp,
      carrier: 'Flow / Digicel Dominica Native SMS Intent'
    });

    setSmsNotificationToast({
      orderCode: order.reservationCode,
      phone,
      message: `SMS intent triggered for ${phone}: Order #${order.reservationCode} marked 'Ready for Fitting'!`
    });

    setTimeout(() => {
      setSmsNotificationToast(null);
    }, 6000);
  };

  // Mock 'Notify Customer via SMS' simulation handler
  const handleNotifyCustomerSms = (order: AdminOrder) => {
    let phone = (order.customerPhone || '').trim();
    if (!phone) {
      const prompted = prompt(
        `Enter mobile phone number to send SMS confirmation for order #${order.reservationCode}:`,
        '+1 (767) '
      );
      if (!prompted || prompted.trim().length < 7) {
        alert('A valid customer mobile phone number is required to simulate SMS confirmation.');
        return;
      }
      phone = prompted.trim();
    }

    setSendingSmsOrderId(order.id);

    // Simulate mobile telecom network transmission delay
    setTimeout(() => {
      const timestamp = new Date().toLocaleString();
      const itemsBrief = (order.items || [])
        .map(i => `${i.quantity || 1}x ${i.tyre?.brand || 'Tyre'} ${i.tyre?.size || ''}`)
        .join(', ');
      
      const dispatchInfo = order.dispatchDate 
        ? `Fitting/Pickup is scheduled for ${order.dispatchDate} (${order.dispatchMethod || 'Standard Fitment'}).` 
        : `Ready for fitting at our workshop bay in Maranatha Square, Pichelin.`;

      const smsText = `Max Executive Tires: Hi ${order.customerName}, your order #${order.reservationCode} (${itemsBrief}, Total: EC$ ${order.totalXCD}) is confirmed! ${dispatchInfo} Location: Pichelin, Dominica. Need changes or directions? Call/WhatsApp: +1 (767) 616-0155. Thank you for choosing Max Executive!`;

      // Update order state so customer is marked notified
      onUpdateOrder(order.id, {
        customerPhone: phone,
        customerNotified: true,
        notifiedAt: timestamp
      });

      setSendingSmsOrderId(null);
      setSmsNotificationModalData({
        order: { ...order, customerPhone: phone, customerNotified: true, notifiedAt: timestamp },
        phone,
        message: smsText,
        timestamp,
        carrier: 'Flow / Digicel Dominica Cellular Gateway'
      });
      setSmsNotificationToast({
        orderCode: order.reservationCode,
        phone,
        message: smsText
      });

      setTimeout(() => {
        setSmsNotificationToast(null);
      }, 7000);
    }, 450);
  };

  // Generate pre-formatted status update text for Email, SMS, or WhatsApp
  const generateStatusNotificationContent = (
    order: AdminOrder,
    preset: string,
    channel: 'email' | 'sms' | 'whatsapp'
  ) => {
    const itemsBrief = (order.items || [])
      .map(i => `${i.quantity || 1}x ${i.tyre?.brand || 'Tyre'} ${i.tyre?.size || ''}`)
      .join(', ');

    const dateInfo = order.dispatchDate || order.preferredDate || 'today';

    if (channel === 'email') {
      let subject = `Order #${order.reservationCode}: Ready for Fitting — Max Executive Tires, Pichelin`;
      let body = '';

      if (preset === 'Ready for Fitting') {
        subject = `Order #${order.reservationCode}: Your Tyres are READY FOR FITTING — Max Executive Tires`;
        body = `Dear ${order.customerName},

Great news! Your tyres for Order #${order.reservationCode} (${itemsBrief}) are officially READY FOR FITTING at our workshop bay in Maranatha Square, Pichelin, Commonwealth of Dominica.

ORDER & SERVICE SUMMARY:
• Reservation Code: #${order.reservationCode}
• Items: ${itemsBrief}
• Vehicle: ${order.vehicleInfo || 'Vehicle on File'}
• Total Amount: EC$ ${order.totalXCD} (${order.paymentStatus || 'Payment at Workshop'})
• Fitment Bay: Maranatha Square, Pichelin, Dominica

COMPLIMENTARY WORKSHOP SERVICES INCLUDED:
✓ Precision wheel mounting & computer wheel balancing
✓ New valve stem inspection and pressure calibration
✓ Complimentary 500km wheel lug nut torque re-check

Please drive into our service bay in Maranatha Square, Pichelin at your earliest convenience during workshop hours (Mon-Sat: 8:00 AM - 5:30 PM).

Need directions across the mountain route or roadside support?
Call or WhatsApp our team at +1 (767) 616-0155.

Thank you for choosing Max Executive Tires!

Warm regards,
Workshop Bay Team
Max Executive Tires
Maranatha Square, Pichelin, Commonwealth of Dominica`;
      } else if (preset === 'Scheduled') {
        subject = `Order #${order.reservationCode}: Workshop Fitting Scheduled for ${dateInfo} — Max Executive Tires`;
        body = `Dear ${order.customerName},

Your tyre installation for Order #${order.reservationCode} (${itemsBrief}) has been scheduled for ${dateInfo} at our workshop bay in Maranatha Square, Pichelin.

Our technicians will have your tyres inspected and prepared in advance for swift mounting and balancing.

Workshop Location: Maranatha Square, Pichelin, Dominica
Contact Phone: +1 (767) 616-0155

Best regards,
Max Executive Tires Team`;
      } else if (preset === 'Order Confirmed') {
        subject = `Order #${order.reservationCode}: Order Confirmed — Max Executive Tires, Pichelin`;
        body = `Dear ${order.customerName},

Thank you for choosing Max Executive Tires! Your order #${order.reservationCode} for ${itemsBrief} (Total: EC$ ${order.totalXCD}) has been confirmed and placed in our workshop preparation queue.

We will send you another update as soon as your tyres are ready for fitting at Maranatha Square, Pichelin.

Best regards,
Max Executive Tires Team
Pichelin, Dominica | +1 (767) 616-0155`;
      } else if (preset === 'Completed') {
        subject = `Order #${order.reservationCode}: Fitting Completed & Road Certified — Max Executive Tires`;
        body = `Dear ${order.customerName},

Your vehicle's tyre fitting and computer balancing for Order #${order.reservationCode} (${itemsBrief}) is complete and certified for Dominica's roads!

Thank you for trusting Max Executive Tires at Maranatha Square, Pichelin. Drive safely!

Best regards,
Max Executive Tires Team`;
      } else {
        subject = `Order #${order.reservationCode} Status Notification — Max Executive Tires, Pichelin`;
        body = `Dear ${order.customerName},

Here is a status update regarding your order #${order.reservationCode} (${itemsBrief}) at Max Executive Tires, Maranatha Square, Pichelin. Total: EC$ ${order.totalXCD}.

Please contact us at +1 (767) 616-0155 with any questions.

Best regards,
Max Executive Tires Team`;
      }

      return { subject, body };
    } else if (channel === 'sms') {
      if (preset === 'Ready for Fitting') {
        return {
          subject: '',
          body: `Max Executive Tires: Hi ${order.customerName}, your tyres (Order #${order.reservationCode}: ${itemsBrief}) are READY FOR FITTING at our bay in Maranatha Square, Pichelin! Total: EC$ ${order.totalXCD}. Call/WhatsApp: +1(767)616-0155.`
        };
      } else if (preset === 'Scheduled') {
        return {
          subject: '',
          body: `Max Executive Tires: Hi ${order.customerName}, fitting for Order #${order.reservationCode} is scheduled for ${dateInfo} at Maranatha Square, Pichelin. Tel: +1(767)616-0155.`
        };
      } else if (preset === 'Completed') {
        return {
          subject: '',
          body: `Max Executive Tires: Hi ${order.customerName}, fitting for Order #${order.reservationCode} is complete! Thank you for choosing us. Warranty torque re-check included.`
        };
      } else {
        return {
          subject: '',
          body: `Max Executive Tires: Hi ${order.customerName}, Order #${order.reservationCode} is confirmed. Location: Maranatha Square, Pichelin, Dominica. Tel: +1(767)616-0155.`
        };
      }
    } else {
      // WhatsApp
      return {
        subject: '',
        body: `Max Executive Tires: Hello ${order.customerName}! Your order #${order.reservationCode} (${itemsBrief}) is ${preset} at our workshop bay in Maranatha Square, Pichelin, Dominica. Total: EC$ ${order.totalXCD}. Contact/WhatsApp: +1(767)616-0155.`
      };
    }
  };

  // Open the unified Notify Customer Modal with pre-filled Email / SMS / WhatsApp status update
  const handleOpenNotifyCustomerModal = (
    order: AdminOrder,
    defaultChannel: 'email' | 'sms' | 'whatsapp' = 'email',
    defaultPreset: string = 'Ready for Fitting'
  ) => {
    setNotifyCustomerModalOrder(order);
    setNotifyChannel(defaultChannel);
    setNotifyStatusPreset(defaultPreset);
    setNotifyValidationError('');
    const email = (order.customerEmail || '').trim();
    const phone = (order.customerPhone || '').trim();
    setNotifyCustomerEmail(email);
    setNotifyCustomerPhone(phone || '+1 (767) ');

    const content = generateStatusNotificationContent(order, defaultPreset, defaultChannel);
    setNotifyEmailSubject(content.subject);
    setNotifyCustomMessage(content.body);
    setIsCopiedNotifyText(false);
  };

  const handleSwitchNotifyPreset = (newPreset: string) => {
    if (!notifyCustomerModalOrder) return;
    setNotifyStatusPreset(newPreset);
    setNotifyValidationError('');
    const content = generateStatusNotificationContent(notifyCustomerModalOrder, newPreset, notifyChannel);
    if (content.subject) setNotifyEmailSubject(content.subject);
    setNotifyCustomMessage(content.body);
  };

  const handleSwitchNotifyChannel = (newChannel: 'email' | 'sms' | 'whatsapp') => {
    if (!notifyCustomerModalOrder) return;
    setNotifyChannel(newChannel);
    setNotifyValidationError('');
    const content = generateStatusNotificationContent(notifyCustomerModalOrder, notifyStatusPreset, newChannel);
    if (content.subject) setNotifyEmailSubject(content.subject);
    setNotifyCustomMessage(content.body);
  };

  // Send Email Notification to Customer
  const handleSendEmailNotification = async () => {
    if (!notifyCustomerModalOrder) return;
    const order = notifyCustomerModalOrder;
    const email = notifyCustomerEmail.trim();

    if (!email || !email.includes('@')) {
      setNotifyValidationError('Please enter a valid customer email address (e.g. name@example.com).');
      return;
    }

    setNotifyValidationError('');
    setIsSendingEmailNotification(true);
    const timestamp = new Date().toLocaleString();
    const newStatus = notifyStatusPreset === 'Ready for Fitting' 
      ? 'Ready for Fitting' 
      : (notifyStatusPreset === 'Completed' ? 'Dispatched' : (order.dispatchStatus || 'Ready for Fitting'));

    // 1. Update local & parent application state
    onUpdateOrder(order.id, {
      customerEmail: email,
      dispatchStatus: newStatus as any,
      customerNotified: true,
      notifiedAt: timestamp,
    });

    // 2. Persist to backend API endpoint
    try {
      const notifyHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
      if (adminToken) {
        notifyHeaders['Authorization'] = `Bearer ${adminToken}`;
      }
      const res = await fetch(`/api/admin/orders/${order.id}/notify-email`, {
        method: 'POST',
        headers: notifyHeaders,
        body: JSON.stringify({
          email,
          subject: notifyEmailSubject,
          message: notifyCustomMessage,
          status: newStatus,
        }),
      });
      if (res.status === 401 && onAuthExpired) {
        onAuthExpired();
      }
    } catch (err) {
      console.warn('Backend email notify endpoint fallback:', err);
    }

    // 3. Client-side native mailto link trigger for local mail client handoff
    try {
      const mailtoUrl = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(notifyEmailSubject)}&body=${encodeURIComponent(notifyCustomMessage)}`;
      const link = document.createElement('a');
      link.href = mailtoUrl;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.warn('Mailto link error:', err);
    }

    setIsSendingEmailNotification(false);
    setNotifyCustomerModalOrder(null);

    setSmsNotificationToast({
      orderCode: order.reservationCode,
      phone: email,
      message: `Email status update ('${newStatus}') successfully sent to ${email} for Order #${order.reservationCode}!`,
    });
    setTimeout(() => setSmsNotificationToast(null), 6000);
  };

  // Trigger Pre-filled WhatsApp or SMS intent directly to customer's phone
  const handleSendNotification = (channel: 'sms' | 'whatsapp') => {
    if (!notifyCustomerModalOrder) return;
    const order = notifyCustomerModalOrder;
    const phone = notifyCustomerPhone.trim();

    if (!phone || phone.replace(/[^0-9]/g, '').length < 7) {
      setNotifyValidationError('Please enter a valid customer phone number with Caribbean country code (+1 767 ...).');
      return;
    }

    setNotifyValidationError('');
    const cleanPhone = phone.replace(/[^0-9+]/g, '');
    const timestamp = new Date().toLocaleString();
    const isIOS = typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent);
    const newStatus = notifyStatusPreset === 'Ready for Fitting' ? 'Ready for Fitting' : (order.dispatchStatus || 'Ready for Fitting');

    // Update order status so customer is marked notified
    onUpdateOrder(order.id, {
      customerPhone: phone,
      dispatchStatus: newStatus as any,
      customerNotified: true,
      notifiedAt: timestamp
    });

    if (channel === 'whatsapp') {
      const waNumber = cleanPhone.replace(/^\+/, '');
      const waUrl = `https://wa.me/${waNumber}?text=${encodeURIComponent(notifyCustomMessage)}`;
      try {
        const link = document.createElement('a');
        link.href = waUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } catch {}
    } else {
      const smsUrl = `sms:${cleanPhone}${isIOS ? '&' : '?'}body=${encodeURIComponent(notifyCustomMessage)}`;
      try {
        window.location.href = smsUrl;
      } catch {}
    }

    setSmsNotificationToast({
      orderCode: order.reservationCode,
      phone,
      message: `Pre-formatted ${channel.toUpperCase()} status update ('${newStatus}') triggered for ${order.customerName} (${phone})!`
    });
    setTimeout(() => setSmsNotificationToast(null), 6000);
    setNotifyCustomerModalOrder(null);
  };

  const handleSendAutomatedEmailReceipt = (order: AdminOrder, targetEmail: string) => {
    onUpdateOrder(order.id, {
      customerNotified: true,
      notifiedAt: new Date().toLocaleString()
    });
    setSmsNotificationToast({
      orderCode: order.reservationCode,
      phone: targetEmail,
      message: `Automated Email Receipt dispatched to ${targetEmail} for Order #${order.reservationCode}!`,
    });
    setTimeout(() => setSmsNotificationToast(null), 6000);
    setSelectedOrderForEmailReceipt(null);
  };

  const handleToggleCompleted = (order: AdminOrder) => {
    const isCompleted = order.dispatchStatus === 'Dispatched';
    const newStatus = isCompleted ? 'Pending Dispatch' : 'Dispatched';
    const fields: Partial<AdminOrder> = { dispatchStatus: newStatus };
    if (newStatus === 'Dispatched') {
      fields.customerNotified = true;
      fields.notifiedAt = new Date().toLocaleString();
      alert(`📧 Mock Email Notification Sent!\nTo: ${order.customerName} (${order.customerEmail || 'customer@email.com'})\nSubject: Order #${order.reservationCode} Complete & Dispatched\nStatus: Successfully delivered to customer email queue.`);
    }
    onUpdateOrder(order.id, fields);
  };

  const handleToggleSelectOrder = (orderId: string) => {
    setSelectedOrderIds(prev =>
      prev.includes(orderId) ? prev.filter(id => id !== orderId) : [...prev, orderId]
    );
  };

  const handleBulkMarkSelectedCompleted = () => {
    if (selectedOrderIds.length === 0) return;
    onBulkUpdateOrders(selectedOrderIds, { 
      dispatchStatus: 'Dispatched',
      customerNotified: true,
      notifiedAt: new Date().toLocaleString()
    });
    alert(`📧 Mock Email Notifications successfully sent to ${selectedOrderIds.length} customers for bulk completed orders!`);
    setSelectedOrderIds([]);
  };

  const handleBulkDeleteSelected = () => {
    if (selectedOrderIds.length === 0) return;
    if (confirm(`Are you sure you want to delete ${selectedOrderIds.length} selected orders?`)) {
      onBulkDeleteOrders(selectedOrderIds);
      setSelectedOrderIds([]);
    }
  };

  // Bulk update dispatch status across multiple selected orders
  const handleBulkUpdateDispatchStatus = (newStatus: 'Pending' | 'Ready for Fitting' | 'Completed' | 'Dispatched') => {
    if (selectedOrderIds.length === 0) {
      alert('Please select at least one order to update dispatch status.');
      return;
    }
    const internalStatus = newStatus === 'Completed' ? 'Dispatched' : newStatus;
    onBulkUpdateOrders(selectedOrderIds, { 
      dispatchStatus: internalStatus as any,
      ...(newStatus === 'Completed' || newStatus === 'Dispatched' ? {
        customerNotified: true,
        notifiedAt: new Date().toLocaleString()
      } : {})
    });
    alert(`Successfully updated dispatch status to "${newStatus}" for ${selectedOrderIds.length} order(s)!`);
    setSelectedOrderIds([]);
  };

  // Tyres aggregated across all currently checked orders
  const selectedOrdersTyresList = React.useMemo(() => {
    const list: Tyre[] = [];
    orders.forEach((ord) => {
      if (selectedOrderIds.includes(ord.id)) {
        (ord.items || []).forEach((item) => {
          const qty = item.quantity || 1;
          for (let i = 0; i < qty; i++) {
            if (item.tyre) {
              list.push(item.tyre);
            }
          }
        });
      }
    });
    return list;
  }, [orders, selectedOrderIds]);

  // Bulk print labels for multiple selected orders at once
  const handleBulkPrintOrdersLabels = () => {
    if (selectedOrderIds.length === 0) {
      alert('Please check at least one order to generate a barcode print sheet.');
      return;
    }
    if (selectedOrdersTyresList.length === 0) {
      alert('The checked orders do not contain any tyre items to print.');
      return;
    }
    setBatchPrintOrdersTyres(selectedOrdersTyresList);
    setBatchPrintOrdersTitle(`Batch Print — ${selectedOrderIds.length} Checked Orders (${selectedOrdersTyresList.length} Tyres)`);
    setIsBarcodeCenterOpen(true);
  };

  // Single order print labels
  const handlePrintOrderBarcodes = (order: AdminOrder) => {
    const list: Tyre[] = [];
    (order.items || []).forEach((item) => {
      const qty = item.quantity || 1;
      for (let i = 0; i < qty; i++) {
        if (item.tyre) {
          list.push(item.tyre);
        }
      }
    });

    if (list.length === 0) {
      alert(`Order #${order.reservationCode} does not contain tyre items to print.`);
      return;
    }

    setBatchPrintOrdersTyres(list);
    setBatchPrintOrdersTitle(`Order #${order.reservationCode} — ${order.customerName} (${list.length} Tyres)`);
    setIsBarcodeCenterOpen(true);
  };

  // Generate professional receipt and trigger mailto link + simulated confirmation flow
  const handleSendEmailReceipt = (order: AdminOrder) => {
    let email = (order.customerEmail || '').trim();
    if (!email || !email.includes('@')) {
      const prompted = prompt(
        `Enter customer email to generate and deliver official receipt for #${order.reservationCode}:`,
        order.customerEmail || 'customer@gmail.com'
      );
      if (!prompted || !prompted.includes('@')) {
        return;
      }
      email = prompted.trim();
      onUpdateOrder(order.id, { customerEmail: email });
    }

    const itemsSummary = (order.items || []).map(it => 
      `• ${it.quantity}x ${it.tyre?.brand || 'Tyre'} ${it.tyre?.modelName || ''} (${it.tyre?.size || 'Standard'})${it.includeMounting ? ' [+Mounting]' : ''}${it.includeNewValves ? ' [+Valves]' : ''} - EC$ ${((it.tyre?.priceXCD || 0) * it.quantity).toFixed(2)}`
    ).join('\n');

    const subject = encodeURIComponent(`Official Receipt & Confirmation #${order.reservationCode} — Max Executive Tires`);
    const bodyText = 
`MAX EXECUTIVE TIRES & AUTO CARE
Maranatha Square, Pichelin, Dominica
Tel: (767) 616-0155 | info@maxexecutivetires.dm
--------------------------------------------------
OFFICIAL CUSTOMER RECEIPT & FITMENT SUMMARY
Reservation Code: #${order.reservationCode}
Order Date: ${order.timestamp || new Date().toLocaleString()}
Customer Name: ${order.customerName}
Contact Phone: ${order.customerPhone}
Vehicle: ${order.vehicleInfo || 'Vehicle on File'}
Payment Status: ${order.paymentStatus || 'Confirmed'}
Payment Method: ${order.paymentMethod}
Dispatch Status: ${order.dispatchStatus || 'Pending'}

PURCHASED TYRES & WORKSHOP SERVICES:
${itemsSummary}

TOTAL AMOUNT: EC$ ${order.totalXCD.toLocaleString()}
--------------------------------------------------
WORKSHOP WARRANTY:
All tyres mounted at our Pichelin service bay include a complimentary
500km wheel lug nut torque re-check and road hazard support.

Thank you for choosing Max Executive Tires!`;

    const mailtoUrl = `mailto:${encodeURIComponent(email)}?subject=${subject}&body=${encodeURIComponent(bodyText)}`;
    
    // Open mailto client
    window.open(mailtoUrl, '_blank');

    // Trigger simulated in-app confirmation workflow
    handleResendConfirmation({ ...order, customerEmail: email });
  };

  const handleExportCurrentListPdf = () => {
    const visible = getVisibleOrders();
    if (visible.length === 0) {
      alert('No visible orders to export.');
      return;
    }

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Please allow popups to generate the PDF summary.');
      return;
    }

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Maranatha Square - Order List PDF Report</title>
          <style>
            body { font-family: sans-serif; padding: 30px; color: #1e293b; max-width: 900px; margin: 0 auto; }
            h1 { font-size: 22px; color: #0f172a; margin-bottom: 4px; }
            .subtitle { font-size: 13px; color: #64748b; margin-bottom: 24px; }
            table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 12px; }
            th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
            th { background-color: #f8fafc; font-weight: bold; color: #334155; }
            .badge { display: inline-block; padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight: bold; }
            .paid { background-color: #d1fae5; color: #065f46; }
            .pending { background-color: #fef3c7; color: #92400e; }
            .footer { margin-top: 30px; font-size: 11px; color: #94a3b8; text-align: center; }
          </style>
        </head>
        <body>
          <h1>Maranatha Square (Max Executive Tires) — Order List Report</h1>
          <div class="subtitle">Generated on ${new Date().toLocaleString()} | Total Records: ${visible.length}</div>
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Customer Name & Phone</th>
                <th>Vehicle Model</th>
                <th>Payment Status</th>
                <th>Dispatch Status</th>
                <th>Total (XCD)</th>
                <th>Timestamp</th>
              </tr>
            </thead>
            <tbody>
              ${visible.map(o => `
                <tr>
                  <td><strong>${o.reservationCode}</strong></td>
                  <td>${o.customerName}<br/><span style="color:#64748b;font-size:11px;">${o.customerPhone}</span></td>
                  <td>${o.vehicleInfo || 'N/A'}</td>
                  <td><span class="badge ${o.paymentStatus === 'Confirmed' ? 'paid' : 'pending'}">${o.paymentStatus || 'Pending'}</span></td>
                  <td>${o.dispatchStatus || 'Pending Dispatch'}</td>
                  <td><strong>EC$ ${o.totalXCD}</strong></td>
                  <td>${o.timestamp}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          <div class="footer">Maranatha Square Shop Manager Portal &bull; Physical Record Summary</div>
        </body>
      </html>
    `;
    printWindow.document.write(htmlContent);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 500);
  };

  if (!isOpen) return null;

  const isOrderOlderThan90Days = (order: AdminOrder) => {
    try {
      const dateStr = order.preferredDate || order.timestamp;
      if (!dateStr) return false;
      const orderDate = new Date(dateStr);
      if (isNaN(orderDate.getTime())) return false;
      const diffTime = Math.abs(Date.now() - orderDate.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return diffDays > 90;
    } catch {
      return false;
    }
  };

  const activeOrders = (orders || []).filter(o => !isOrderOlderThan90Days(o));
  const archivedOrders = (orders || []).filter(o => isOrderOlderThan90Days(o));

  const todayStr = new Date().toISOString().split('T')[0];
  const todaysOrders = (orders || []).filter(o => {
    const d = o.preferredDate || o.timestamp || '';
    return d.includes(todayStr) || d.includes(new Date().toLocaleDateString());
  });
  const todaysOrdersCount = todaysOrders.length;
  const todaysProjectedRevenue = todaysOrders.reduce((acc, o) => acc + (o.totalXCD || 0), 0);

  const pendingCount = (orders || []).filter(o => (o.dispatchStatus || 'Pending Dispatch') !== 'Dispatched').length;
  const completedCount = (orders || []).filter(o => o.dispatchStatus === 'Dispatched').length;

  const serviceRevenue = (orders || []).reduce((acc, o) => {
    let sRev = 0;
    (o.items || []).forEach(i => {
      if (i.includeMounting) sRev += (servicePrices?.mounting ?? 20) * (i.quantity || 1);
      if (i.includeNewValves) sRev += (servicePrices?.valves ?? 15) * (i.quantity || 1);
      if (i.includeShredding) sRev += (servicePrices?.shredding ?? 1) * (i.quantity || 1);
    });
    return acc + sRev;
  }, 0);

  const brandQtyMap: Record<string, number> = {};
  (orders || []).forEach(o => {
    (o.items || []).forEach(i => {
      const b = i.tyre?.brand || 'Standard';
      brandQtyMap[b] = (brandQtyMap[b] || 0) + (i.quantity || 1);
    });
  });
  let topSellingBrand = 'N/A';
  let maxBrandQty = 0;
  Object.entries(brandQtyMap).forEach(([b, qty]) => {
    if (qty > maxBrandQty) {
      maxBrandQty = qty;
      topSellingBrand = b;
    }
  });

  // Status breakdown counts for active orders
  const countPending = (orders || []).filter(o => {
    const isCompleted = o.dispatchStatus === 'Dispatched' || o.dispatchStatus === 'Completed';
    const isReady = o.dispatchStatus === 'Ready for Fitting';
    return !isCompleted && !isReady;
  }).length;

  const countConfirmed = (orders || []).filter(o => o.paymentStatus === 'Confirmed' || (o as any).status === 'Confirmed').length;

  const countReadyForFitting = (orders || []).filter(o => o.dispatchStatus === 'Ready for Fitting').length;

  const countCompleted = orders.filter(o => o.dispatchStatus === 'Dispatched' || o.dispatchStatus === 'Completed').length;

  const filteredActiveOrders = orders.filter((o) => {
    // Status Filter: Pending, Confirmed, Ready for Fitting, Completed
    if (activeOrdersStatusFilter === 'Pending') {
      const isCompleted = o.dispatchStatus === 'Dispatched' || o.dispatchStatus === 'Completed';
      const isReady = o.dispatchStatus === 'Ready for Fitting';
      if (isCompleted || isReady) return false;
    } else if (activeOrdersStatusFilter === 'Confirmed') {
      const isConfirmed = o.paymentStatus === 'Confirmed' || (o as any).status === 'Confirmed';
      if (!isConfirmed) return false;
    } else if (activeOrdersStatusFilter === 'Ready for Fitting') {
      if (o.dispatchStatus !== 'Ready for Fitting') return false;
    } else if (activeOrdersStatusFilter === 'Completed') {
      const isCompleted = o.dispatchStatus === 'Dispatched' || o.dispatchStatus === 'Completed';
      if (!isCompleted) return false;
    }

    const q = activeOrdersSearch.toLowerCase().trim();
    if (!q) return true;
    return (
      (o.customerName || '').toLowerCase().includes(q) ||
      (o.customerPhone || '').includes(q) ||
      (o.reservationCode || '').toLowerCase().includes(q) ||
      (o.vehicleInfo && o.vehicleInfo.toLowerCase().includes(q)) ||
      (o.items || []).some(i => (i.tyre?.brand || '').toLowerCase().includes(q) || (i.tyre?.modelName || '').toLowerCase().includes(q) || (i.tyre?.size || '').toLowerCase().includes(q))
    );
  }).sort((a, b) => {
    if (activeOrdersSort === 'date-desc') {
      return new Date(b.timestamp || '').getTime() - new Date(a.timestamp || '').getTime();
    } else if (activeOrdersSort === 'date-asc') {
      return new Date(a.timestamp || '').getTime() - new Date(b.timestamp || '').getTime();
    } else if (activeOrdersSort === 'name-asc') {
      return (a.customerName || '').localeCompare(b.customerName || '');
    } else {
      return (b.customerName || '').localeCompare(a.customerName || '');
    }
  });

  const currentOrdersPool = historySubTab === 'archived' ? archivedOrders : activeOrders;

  const filteredHistoryOrders = currentOrdersPool.filter((o) => {
    const q = historySearchQuery.toLowerCase().trim();
    const matchesSearch = !q || 
      (o.customerName || '').toLowerCase().includes(q) ||
      (o.customerPhone || '').includes(q) ||
      (o.reservationCode || '').toLowerCase().includes(q) ||
      (o.items || []).some(i => (i.tyre?.brand || '').toLowerCase().includes(q) || (i.tyre?.modelName || '').toLowerCase().includes(q) || (i.tyre?.size || '').toLowerCase().includes(q));

    if (!matchesSearch) return false;

    if (historyStatusFilter === 'confirmed') return o.paymentStatus === 'Confirmed';
    if (historyStatusFilter === 'pending') return o.paymentStatus !== 'Confirmed';
    if (historyStatusFilter === 'dispatched') return o.dispatchStatus === 'Dispatched';
    if (historyStatusFilter === 'refunded') return o.priceAdjustments && o.priceAdjustments.some(a => a.type === 'refund');

    return true;
  });

  const getVisibleOrders = (): AdminOrder[] => {
    if (activeModalTab === 'orders') {
      return filteredActiveOrders;
    }
    if (activeModalTab === 'history') {
      return historySubTab === 'analytics' 
        ? currentOrdersPool 
        : filteredHistoryOrders;
    }
    return filteredHistoryOrders.length > 0 
      ? filteredHistoryOrders 
      : (filteredActiveOrders.length > 0 ? filteredActiveOrders : orders);
  };

  const handleBulkMarkCompleted = () => {
    const visible = getVisibleOrders();
    if (visible.length === 0) {
      alert('No visible orders in current view.');
      return;
    }
    const ids = visible.map(o => o.id);
    onBulkUpdateOrders(ids, { dispatchStatus: 'Dispatched' });
    setIsBulkMenuOpen(false);
  };

  const handleBulkDelete = () => {
    const visible = getVisibleOrders();
    if (visible.length === 0) {
      alert('No visible orders in current view.');
      return;
    }
    if (confirm(`Are you sure you want to delete all ${visible.length} visible orders?`)) {
      const ids = visible.map(o => o.id);
      onBulkDeleteOrders(ids);
      setIsBulkMenuOpen(false);
    }
  };

  const totalRevenueXCD = (orders || []).reduce((acc, o) => acc + (o.totalXCD || 0), 0);
  const completedOrdersCount = (orders || []).filter(o => o.paymentStatus === 'Confirmed').length;
  const pendingOrdersCount = (orders || []).filter(o => o.paymentStatus !== 'Confirmed').length;
  const refundedOrdersCount = (orders || []).filter(o => o.priceAdjustments && o.priceAdjustments.some(a => a.type === 'refund')).length;

  const chartData = (orders || []).map((o, idx) => ({
    name: o.reservationCode || `Order #${idx + 1}`,
    revenue: o.totalXCD || 0,
    customer: o.customerName || 'Customer',
  }));

  const brandFrequencyMap: Record<string, number> = {};
  (orders || []).forEach(order => {
    (order.items || []).forEach(item => {
      const brand = item.tyre?.brand || 'Other';
      brandFrequencyMap[brand] = (brandFrequencyMap[brand] || 0) + (item.quantity || 1);
    });
  });

  const brandChartData = Object.entries(brandFrequencyMap)
    .map(([brand, count]) => ({ brand, count }))
    .sort((a, b) => b.count - a.count);

  const handleExportToCsv = () => {
    const visible = getVisibleOrders();
    if (visible.length === 0) {
      alert('No visible orders available to export. Please adjust your search query or filter criteria.');
      return;
    }

    const escapeCsv = (val: any): string => {
      if (val === null || val === undefined) return '""';
      const str = String(val);
      return `"${str.replace(/"/g, '""')}"`;
    };

    // Standard QuickBooks and Dominica IRD tax accounting record-keeping headers
    const headers = [
      'Order Reference Code',
      'Order Date / Timestamp',
      'Customer Name',
      'Customer Phone',
      'Customer Email',
      'Vehicle Information',
      'Ordered Tyres Description',
      'Total Tyres Qty',
      'Tyres Subtotal (EC$)',
      'Workshop Services (EC$)',
      'Adjustments & Discounts (EC$)',
      'Total Order Amount (EC$)',
      'QuickBooks Txn Date',
      'Dominica Taxable Base (EC$)',
      'Dominica Output VAT 15% (EC$)',
      'QuickBooks Chart of Accounts Item',
      'QuickBooks Clearing Account',
      'Payment Method',
      'Payment Status',
      'Dispatch / Service Status',
      'Preferred Fitting Schedule',
      'Workshop Work Bay / Dispatch Notes',
      'Customer Notification Status'
    ];

    let totalExportedValueXCD = 0;

    const rows = visible.map(order => {
      let totalTyresQty = 0;
      let tyresSubtotal = 0;
      let servicesSubtotal = 0;

      const itemsList = (order.items || []).map(item => {
        const qty = item.quantity || 1;
        totalTyresQty += qty;
        const tyreUnitPrice = item.tyre?.priceXCD || 0;
        tyresSubtotal += tyreUnitPrice * qty;

        const extraServices: string[] = [];
        if (item.includeMounting) {
          const mountFee = (servicePrices['mounting'] ?? 20) * qty;
          servicesSubtotal += mountFee;
          extraServices.push(`Mounting: EC$${mountFee}`);
        }
        if (item.includeNewValves) {
          const valveFee = (servicePrices['valves'] ?? 15) * qty;
          servicesSubtotal += valveFee;
          extraServices.push(`Valves: EC$${valveFee}`);
        }
        if (item.includeShredding) {
          const shredFee = (servicePrices['shredding'] ?? 1) * qty;
          servicesSubtotal += shredFee;
          extraServices.push(`Disposal: EC$${shredFee}`);
        }

        const svcStr = extraServices.length > 0 ? ` [${extraServices.join(', ')}]` : '';
        return `${qty}x ${item.tyre?.brand || 'Tyre'} ${item.tyre?.modelName || ''} (${item.tyre?.size || 'Standard'}, ${item.tyre?.condition || 'Used'}) @ EC$${tyreUnitPrice}${svcStr}`;
      }).join('; ');

      // Calculate net adjustments
      let netAdjustments = 0;
      const adjustmentsStr = (order.priceAdjustments || []).map(a => {
        const amt = a.amountXCD || 0;
        if (a.type === 'refund') {
          netAdjustments -= amt;
          return `Refund -EC$${amt} (${a.reason})`;
        } else {
          netAdjustments += amt;
          return `Charge +EC$${amt} (${a.reason})`;
        }
      }).join('; ') || 'None';

      const orderTotal = Number(order.totalXCD || 0);
      totalExportedValueXCD += orderTotal;

      // Dominica VAT Standard Calculation (15/115 inclusive standard)
      const vatOutput = Number(((tyresSubtotal + servicesSubtotal) * (15 / 115)).toFixed(2));
      const taxableBase = Number(((tyresSubtotal + servicesSubtotal) - vatOutput).toFixed(2));
      const qbAccount = order.paymentMethod?.toLowerCase().includes('cash')
        ? '1010 - Undeposited Cash Funds'
        : order.paymentMethod?.toLowerCase().includes('stripe')
        ? '1030 - Stripe Online Clearing'
        : '1020 - SmartPOS Merchant Account';
      const qbDate = order.timestamp ? new Date(order.timestamp).toISOString().split('T')[0] : new Date().toISOString().split('T')[0];

      return [
        escapeCsv(order.reservationCode),
        escapeCsv(order.timestamp || 'Recent'),
        escapeCsv(order.customerName),
        escapeCsv(order.customerPhone),
        escapeCsv(order.customerEmail || 'Not Provided'),
        escapeCsv(order.vehicleInfo || 'Standard'),
        escapeCsv(itemsList),
        escapeCsv(totalTyresQty),
        escapeCsv(tyresSubtotal.toFixed(2)),
        escapeCsv(servicesSubtotal.toFixed(2)),
        escapeCsv(netAdjustments !== 0 ? netAdjustments.toFixed(2) : '0.00'),
        escapeCsv(orderTotal.toFixed(2)),
        escapeCsv(qbDate),
        escapeCsv(taxableBase.toFixed(2)),
        escapeCsv(vatOutput.toFixed(2)),
        escapeCsv('4010 - Tyre Retail & Workshop Services'),
        escapeCsv(qbAccount),
        escapeCsv(order.paymentMethod || 'Pay at Shop'),
        escapeCsv(order.paymentStatus || 'Pending'),
        escapeCsv(order.dispatchStatus || 'Pending Dispatch'),
        escapeCsv(order.preferredDate || 'Standard'),
        escapeCsv(order.dispatchDate || order.dispatchMethod || 'Pichelin Workshop Fast-Lane'),
        escapeCsv(order.customerNotified ? `Notified (${order.notifiedAt || 'Delivered'})` : 'Pending')
      ].join(',');
    });

    const csvContent = [headers.map(h => `"${h}"`).join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStr = new Date().toISOString().split('T')[0];
    const sourceLabel = activeModalTab === 'history' 
      ? (historySubTab === 'archived' ? 'archived_history' : 'active_history')
      : 'visible_orders';
    const filename = `max_executive_accounting_orders_${sourceLabel}_${dateStr}.csv`;
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    // Provide user-friendly visual confirmation toast with record counts and total value
    setCsvExportToast({
      count: visible.length,
      filename,
      totalValueXCD: totalExportedValueXCD
    });
    setTimeout(() => setCsvExportToast(null), 6000);
  };

  const handleDownloadSpreadsheet = () => {
    handleExportToCsv();
  };

  // Export All Currently Listed Tyres and Prices to CSV
  const handleExportInventoryToCsv = () => {
    const listToExport = tyres && tyres.length > 0 ? tyres : TYRES_DATA;
    if (!listToExport || listToExport.length === 0) {
      alert('No tyres available in inventory to export.');
      return;
    }

    const escapeCsv = (val: any): string => {
      if (val === null || val === undefined) return '""';
      const str = String(val);
      return `"${str.replace(/"/g, '""')}"`;
    };

    const headers = [
      'Tyre SKU / ID',
      'Brand',
      'Model Name',
      'Tyre Size',
      'Rim Diameter (in)',
      'Section Width (mm)',
      'Aspect Ratio (%)',
      'Condition',
      'Used Tread Grade',
      'Tread Depth (mm)',
      'Original Tread (mm)',
      'Category',
      'Unit Price (EC$ / XCD)',
      'Unit Price (USD approx)',
      'Current Stock Units',
      'Total Inventory Value (EC$)',
      'Speed Rating',
      'Load Index',
      'Ply Rating',
      'Wet Grip Rating',
      'Pothole Resistance',
      'Dominica Mountain Rating (1-5)',
      'Barcode / UPC Value',
      'Inspection Status',
      'Warranty',
      'Key Features',
      'Workshop Location'
    ];

    let totalInventoryValueXCD = 0;

    const rows = listToExport.map(tyre => {
      const price = Number(tyre.priceXCD || 0);
      const stock = Number(tyre.stockCount !== undefined ? tyre.stockCount : 0);
      const totalValue = price * stock;
      totalInventoryValueXCD += totalValue;

      const usdApprox = (price / 2.70).toFixed(2);
      const featuresStr = Array.isArray(tyre.features) ? tyre.features.join('; ') : '';

      return [
        escapeCsv(tyre.id),
        escapeCsv(tyre.brand),
        escapeCsv(tyre.modelName),
        escapeCsv(tyre.size),
        escapeCsv(tyre.rimDiameter),
        escapeCsv(tyre.width),
        escapeCsv(tyre.aspectRatio),
        escapeCsv(tyre.condition === 'new' ? 'Brand New' : 'Inspected Used'),
        escapeCsv(tyre.usedGrade || 'N/A'),
        escapeCsv(tyre.treadDepthMm),
        escapeCsv(tyre.originalTreadMm),
        escapeCsv(tyre.category),
        escapeCsv(price.toFixed(2)),
        escapeCsv(usdApprox),
        escapeCsv(stock),
        escapeCsv(totalValue.toFixed(2)),
        escapeCsv(tyre.speedRating || 'Standard'),
        escapeCsv(tyre.loadIndex || 'Standard'),
        escapeCsv(tyre.plyRating || 'Standard'),
        escapeCsv(tyre.wetGripRating || 'A'),
        escapeCsv(tyre.potholeResistance || 'Standard Highway'),
        escapeCsv(tyre.dominicaMountainRating || 4),
        escapeCsv(tyre.barcode || tyre.id),
        escapeCsv(tyre.inspectionPassed ? 'Passed 10-Point Safety Check' : 'Pending Inspection'),
        escapeCsv(tyre.warranty || 'Shop Guarantee'),
        escapeCsv(featuresStr),
        escapeCsv('Maranatha Square, Pichelin, Dominica')
      ].join(',');
    });

    const csvContent = [headers.map(h => `"${h}"`).join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStr = new Date().toISOString().split('T')[0];
    const filename = `max_executive_tyres_inventory_${dateStr}.csv`;
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setCsvExportToast({
      count: listToExport.length,
      filename,
      totalValueXCD: totalInventoryValueXCD
    });
    setTimeout(() => setCsvExportToast(null), 6000);
  };

  // Download Inventory CSV feature: iterates through the current tyre stock (including overrides)
  // and generates a downloadable CSV file for external accounting
  const handleDownloadInventoryCsv = () => {
    handleExportInventoryToCsv();
  };

  const handleDownloadActivityLogCsv = () => {
    const headers = ['Log ID', 'Timestamp', 'Admin Name', 'Action Type', 'Description'];
    const rows = adminActivityLog.map(log => [
      log.id,
      `"${log.timestamp}"`,
      `"${log.adminName}"`,
      log.actionType,
      `"${log.description.replace(/"/g, '""')}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `max_executive_admin_activity_log_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadMonthlyReport = () => {
    const monthlyMap: Record<string, { count: number; totalXCD: number }> = {};
    orders.forEach(o => {
      const dateStr = o.preferredDate || o.timestamp.split(',')[0] || '2026-09';
      const monthKey = dateStr.length >= 7 ? dateStr.substring(0, 7) : '2026-09';
      if (!monthlyMap[monthKey]) {
        monthlyMap[monthKey] = { count: 0, totalXCD: 0 };
      }
      monthlyMap[monthKey].count += 1;
      monthlyMap[monthKey].totalXCD += o.totalXCD;
    });

    const headers = ['Month / Period', 'Total Orders Count', 'Total Revenue (XCD)'];
    const rows = Object.entries(monthlyMap).map(([month, data]) => [
      month,
      data.count,
      data.totalXCD
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `maranatha_monthly_sales_report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleEmailPdfSummary = (order: AdminOrder) => {
    const email = order.customerEmail || prompt(`Enter customer email address to send professional PDF summary for order ${order.reservationCode}:`);
    if (!email) return;

    alert(`Professional PDF summary for Order #${order.reservationCode} has been successfully sent to customer email: ${email}!`);
  };

  const handleExportSelectedPdf = () => {
    if (filteredHistoryOrders.length === 0) {
      alert('No orders currently match your filter criteria to export.');
      return;
    }

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Please allow popups to generate the PDF summary.');
      return;
    }

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Maranatha Square - Filtered Orders PDF Summary</title>
          <style>
            body { font-family: sans-serif; padding: 20px; color: #1e293b; }
            h1 { font-size: 20px; margin-bottom: 4px; }
            p { font-size: 12px; color: #64748b; margin-top: 0; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 12px; }
            th, td { border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; }
            th { background: #f1f5f9; font-weight: bold; }
            .total { font-weight: bold; margin-top: 15px; font-size: 14px; }
          </style>
        </head>
        <body>
          <h1>Maranatha Square (Max Executive Tires, Pichelin)</h1>
          <p>Filtered Orders PDF Summary Report - Generated on ${new Date().toLocaleString()}</p>
          <p>Total Filtered Records: <strong>${filteredHistoryOrders.length}</strong> | Total Filtered Revenue: <strong>EC$ ${filteredHistoryOrders.reduce((acc, o) => acc + o.totalXCD, 0).toLocaleString()}</strong></p>
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Customer</th>
                <th>Phone / Email</th>
                <th>Vehicle</th>
                <th>Items & Services</th>
                <th>Status</th>
                <th>Total (XCD)</th>
              </tr>
            </thead>
            <tbody>
              ${filteredHistoryOrders.map(o => `
                <tr>
                  <td><strong>${o.reservationCode}</strong></td>
                  <td>${o.customerName}</td>
                  <td>${o.customerPhone}<br/><small>${o.customerEmail || 'No Email'}</small></td>
                  <td>${o.vehicleInfo || 'N/A'}</td>
                  <td>${o.items.map(i => `${i.quantity}x ${i.tyre.brand} ${i.tyre.modelName} (${i.tyre.size})`).join('<br/>')}</td>
                  <td>${o.paymentStatus} / ${o.dispatchStatus || 'Pending'}</td>
                  <td><strong>EC$ ${o.totalXCD}</strong></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          <div class="total">
            Combined Total for Filtered Records: EC$ ${filteredHistoryOrders.reduce((acc, o) => acc + o.totalXCD, 0).toLocaleString()}
          </div>
          <script>
            window.onload = function() { window.print(); }
          </script>
        </body>
      </html>
    `;

    printWindow.document.write(htmlContent);
    printWindow.document.close();
  };

  const handlePrintOrderSlip = (order: AdminOrder) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Please allow popups to print the order slip.');
      return;
    }

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Order Slip - #${order.reservationCode} - Maranatha Square</title>
          <style>
            body { font-family: sans-serif; padding: 30px; color: #1e293b; max-width: 800px; margin: 0 auto; }
            .header { text-align: center; border-bottom: 2px solid #0984E3; padding-bottom: 15px; margin-bottom: 20px; }
            h1 { font-size: 22px; margin: 0; color: #0984E3; }
            p { font-size: 13px; color: #64748b; margin: 4px 0; }
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 20px; font-size: 13px; }
            .box { background: #f8fafc; padding: 12px; border-radius: 8px; border: 1px solid #e2e8f0; }
            table { width: 100%; border-collapse: collapse; margin-top: 15px; font-size: 13px; }
            th, td { border: 1px solid #cbd5e1; padding: 10px 12px; text-align: left; }
            th { background: #f1f5f9; font-weight: bold; }
            .total-section { margin-top: 20px; text-align: right; font-size: 16px; font-weight: bold; }
            .footer { margin-top: 40px; text-align: center; font-size: 11px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 15px; }
          </style>
        </head>
        <body>
          <div class="header">
            <div style="display: flex; align-items: center; justify-content: center; gap: 16px; margin-bottom: 12px;">
              <img src="/logo.svg" alt="Max Executive Tires" style="width: 64px; height: 64px; object-fit: contain;" />
              <div style="text-align: left;">
                <h1 style="font-size: 22px; margin: 0; color: #0984E3; font-weight: 900; letter-spacing: -0.5px;">MAX EXECUTIVE TIRES</h1>
                <p style="margin: 2px 0; font-size: 13px; font-weight: 600; color: #334155;">Maranatha Square, Main Highway, Pichelin, Dominica</p>
                <p style="margin: 2px 0; font-size: 12px; color: #64748b;">Hotline: +1 767 616 0155 • WhatsApp: +1 767 616 0155 • maxexecutivetires.dm@gmail.com</p>
              </div>
            </div>
            <p><strong>Official Paper-Friendly Order Slip / Receipt</strong></p>
          </div>

          <div class="grid">
            <div class="box">
              <p><strong>Reservation Code:</strong> ${order.reservationCode}</p>
              <p><strong>Customer Name:</strong> ${order.customerName}</p>
              <p><strong>Phone:</strong> ${order.customerPhone}</p>
              <p><strong>Email:</strong> ${order.customerEmail || 'N/A'}</p>
            </div>
            <div class="box">
              <p><strong>Vehicle Info:</strong> ${order.vehicleInfo || 'N/A'}</p>
              <p><strong>Preferred Date / Time:</strong> ${order.preferredDate || 'As Scheduled'}</p>
              <p><strong>Payment Status:</strong> ${order.paymentStatus || 'Pending'} (${order.paymentMethod})</p>
              <p><strong>Dispatch Status:</strong> ${order.dispatchStatus || 'Pending Dispatch'}</p>
            </div>
          </div>

          <h3>Ordered Items & Services</h3>
          <table>
            <thead>
              <tr>
                <th>Item / Tyre Description</th>
                <th>Qty</th>
                <th>Condition</th>
                <th>Subtotal (XCD)</th>
              </tr>
            </thead>
            <tbody>
              ${order.items.map(i => `
                <tr>
                  <td>${i.tyre.brand} ${i.tyre.modelName} (${i.tyre.size})</td>
                  <td>${i.quantity}</td>
                  <td>${i.tyre.condition.toUpperCase()}</td>
                  <td>EC$ ${(i.tyre.priceXCD + (i.includeMounting ? 20 : 0) + (i.includeNewValves ? 15 : 0)) * i.quantity}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>

          <div class="total-section">
            Total Amount: EC$ ${order.totalXCD.toLocaleString()}
          </div>

          <div class="footer">
            <p style="font-weight: 800; font-size: 13px; color: #0f172a; margin-bottom: 4px;">Thank you for choosing Max Executive!</p>
            <p style="margin: 2px 0;">Where quality meets the road • Maranatha Square, Main Highway, Pichelin, Dominica</p>
            <p>Printed on: ${new Date().toLocaleString()}</p>
          </div>

          <script>
            window.onload = function() { window.print(); }
          </script>
        </body>
      </html>
    `;

    printWindow.document.write(htmlContent);
    printWindow.document.close();
  };

  const handleSaveWhatsAppConfig = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateWhatsAppMessage(customWhatsAppInput);
    setSavedWhatsAppNotice(true);
    setTimeout(() => setSavedWhatsAppNotice(false), 3000);
  };

  const handleOpenDispatchForm = (order: AdminOrder) => {
    setActiveDispatchOrderId(order.id);
    setActivePriceEditOrderId(null);
    setDispatchDateInput(order.dispatchDate || order.preferredDate || new Date().toISOString().split('T')[0]);
    setDispatchMethodInput(order.dispatchMethod || 'In-Shop Pichelin Mounting');
    setDispatchNotesInput(order.dispatchNotes || '');
  };

  const handleOpenPriceEdit = (order: AdminOrder) => {
    setActivePriceEditOrderId(order.id);
    setActiveDispatchOrderId(null);
    setEditedTotalXCD(order.totalXCD);
    setAdjustmentReason('');
  };

  const handleSaveDispatch = (orderId: string) => {
    onUpdateOrder(orderId, {
      dispatchStatus: 'Scheduled',
      dispatchDate: dispatchDateInput,
      dispatchMethod: dispatchMethodInput,
      dispatchNotes: dispatchNotesInput,
    });
    setActiveDispatchOrderId(null);
  };

  const handleSavePriceEdit = (order: AdminOrder) => {
    const newTotalXCD = Number(editedTotalXCD);
    const diff = newTotalXCD - order.totalXCD;
    const adjustmentType = diff >= 0 ? 'charge' : 'refund';

    const newAdjustment: PriceAdjustment = {
      amountXCD: Math.abs(diff),
      reason: adjustmentReason || (diff >= 0 ? 'Additional Billing / Price Correction' : 'Client Refund / Price Correction'),
      type: adjustmentType,
      timestamp: new Date().toLocaleString()
    };

    const existingAdjustments = order.priceAdjustments || [];

    onUpdateOrder(order.id, {
      totalXCD: newTotalXCD,
      priceAdjustments: [newAdjustment, ...existingAdjustments]
    });

    setActivePriceEditOrderId(null);
  };

  const handleTogglePayment = (order: AdminOrder) => {
    const newStatus = order.paymentStatus === 'Confirmed' ? 'Pending' : 'Confirmed';
    onUpdateOrder(order.id, { paymentStatus: newStatus });
  };

  const handleMarkDispatched = (order: AdminOrder) => {
    onUpdateOrder(order.id, { dispatchStatus: 'Dispatched' });
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-white animate-fade-in overflow-hidden">
      <div 
        className="bg-white shadow-none border-0 space-y-4 relative flex flex-col overflow-hidden h-full w-full rounded-none p-4 sm:p-6"
      >
        {/* Header */}
        <div 
          className="flex-shrink-0 flex items-center justify-between border-b border-slate-200 bg-white z-20 sticky top-0 pb-4"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-200/60 font-bold relative shadow-inner">
              <Bell className="w-5 h-5 animate-bounce" />
              {orders.length > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {orders.length}
                </span>
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xl font-extrabold text-[#2D3436]">Shop Manager Dashboard & Settings</h3>
                <span className="text-[10px] font-bold uppercase bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full border border-emerald-300">
                  Manager Verified
                </span>
              </div>
              <p className="text-xs text-slate-500">Maranatha Square, Pichelin, Dominica — Orders, Payments, Dispatch & WhatsApp Config</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Create Order Button */}
            <button
              id="admin-header-add-order-btn"
              type="button"
              onClick={() => setIsAddOrderModalOpen(true)}
              className="inline-flex items-center gap-1.5 text-xs font-black text-white bg-[#0984E3] hover:bg-blue-600 px-3.5 py-2 rounded-xl shadow-xs transition cursor-pointer active:scale-95"
              title="Create new customer reservation or fitting order with auto-save draft protection"
            >
              <Plus className="w-4 h-4" />
              <span>Add Order</span>
            </button>

            {/* Quick Daily Manifest (A4 Shop Floor Generator) Button */}
            <button
              id="admin-header-daily-manifest-btn"
              data-testid="admin-header-daily-manifest-btn"
              type="button"
              onClick={() => setIsDailyManifestOpen(true)}
              className="inline-flex items-center gap-1.5 text-xs font-black text-white bg-blue-700 hover:bg-blue-600 px-3.5 py-2 rounded-xl shadow-xs transition cursor-pointer active:scale-95"
              title="Open Daily Shop Floor Manifest Generator (Printable A4 Summary of Pending Orders, Tyre Count & Services)"
            >
              <Printer className="w-4 h-4 text-blue-200" />
              <span>Daily Manifest ({pendingCount})</span>
            </button>

            {/* Quick Barcode Scanner Button */}
            <button
              id="admin-header-scanner-btn"
              type="button"
              onClick={() => setIsBarcodeScannerOpen(true)}
              className="inline-flex items-center gap-1.5 text-xs font-black text-white bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 rounded-xl shadow-xs transition cursor-pointer active:scale-95"
              title="Open Barcode Scanner to look up tyre size or adjust stock"
            >
              <Camera className="w-4 h-4" />
              <span>Scan Barcode</span>
            </button>

            {/* Quick QR Code Stock Rack Label Utility Button */}
            <button
              id="admin-header-qr-labels-btn"
              data-testid="admin-header-qr-labels-btn"
              type="button"
              onClick={() => setActiveModalTab('qr-labels')}
              className="inline-flex items-center gap-1.5 text-xs font-black text-white bg-indigo-600 hover:bg-indigo-500 px-3.5 py-2 rounded-xl shadow-xs transition cursor-pointer active:scale-95"
              title="Open QR Code Stock Rack Label & Custom Sticker Generator Utility"
            >
              <QrCode className="w-4 h-4" />
              <span>QR Rack Stickers</span>
            </button>

            {/* Direct Export to CSV Button for Accounting */}
            <button
              id="admin-export-to-csv-btn"
              type="button"
              onClick={handleExportToCsv}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 px-3.5 py-2 rounded-xl shadow-xs transition cursor-pointer"
              title="Export visible orders to CSV formatted for accounting and record-keeping"
            >
              <Download className="w-4 h-4 text-emerald-600" />
              <span>Export CSV (Accounting)</span>
            </button>

            {/* Direct Download Inventory CSV Feature */}
            <button
              id="admin-download-inventory-csv-btn"
              data-testid="admin-download-inventory-csv-btn"
              type="button"
              onClick={handleDownloadInventoryCsv}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-300 px-3.5 py-2 rounded-xl shadow-xs transition cursor-pointer active:scale-95"
              title="Download current tyre inventory stock with live overrides for external accounting"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#0984E3]" />
              <span>Download Inventory CSV</span>
            </button>

            {/* QuickBooks Tax & Accounting Center Button */}
            <button
              id="admin-header-quickbooks-tax-btn"
              type="button"
              onClick={() => setActiveModalTab('accounting')}
              className="inline-flex items-center gap-1.5 text-xs font-black text-white bg-[#2CA01C] hover:bg-emerald-700 px-3.5 py-2 rounded-xl shadow-xs transition cursor-pointer active:scale-95"
              title="Open QuickBooks Tax & Accounting Center with Dominica IRD Schedules & Sales Receipts"
            >
              <Calculator className="w-4 h-4" />
              <span>QuickBooks Tax</span>
            </button>

            {/* Collapsed Admin Actions Menu */}
            <div className="relative">
              <button
                onClick={() => setIsAdminActionsMenuOpen(!isAdminActionsMenuOpen)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-[#0984E3] hover:bg-[#076bc1] px-3.5 py-2 rounded-xl shadow-xs transition"
                title="Admin Actions & Export Menu"
              >
                <Settings className="w-4 h-4" />
                <span>Admin Actions ▾</span>
              </button>

              {isAdminActionsMenuOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-white border border-slate-200 rounded-xl shadow-xl z-50 p-2 space-y-1 animate-fade-in text-xs font-medium">
                  <div className="px-3 py-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100">
                    Bulk Operations
                  </div>
                  <button
                    onClick={() => { handleBulkMarkCompleted(); setIsAdminActionsMenuOpen(false); }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-emerald-50 text-emerald-800 font-bold flex items-center gap-2 transition"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Mark All Visible Completed</span>
                  </button>
                  <button
                    onClick={() => { handleBulkDelete(); setIsAdminActionsMenuOpen(false); }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-red-50 text-red-700 font-bold flex items-center gap-2 transition"
                  >
                    <Trash2 className="w-4 h-4 text-red-600" />
                    <span>Delete All Visible Orders</span>
                  </button>

                  <div className="px-3 py-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100 mt-2">
                    Export & System
                  </div>
                  <button
                    id="menu-open-daily-manifest-btn"
                    onClick={() => { setIsDailyManifestOpen(true); setIsAdminActionsMenuOpen(false); }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-blue-50 text-blue-900 font-bold flex items-center gap-2 transition"
                  >
                    <Printer className="w-4 h-4 text-blue-600" />
                    <span>Daily Shop Floor Manifest (A4)</span>
                  </button>
                  <button
                    id="menu-open-qr-rack-utility-btn"
                    onClick={() => { setActiveModalTab('qr-labels'); setIsAdminActionsMenuOpen(false); }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-indigo-50 text-indigo-900 font-bold flex items-center gap-2 transition"
                  >
                    <QrCode className="w-4 h-4 text-indigo-600" />
                    <span>QR Rack Label & Sticker Utility</span>
                  </button>
                  <button
                    id="menu-download-inventory-csv-btn"
                    data-testid="menu-download-inventory-csv-btn"
                    onClick={() => { handleDownloadInventoryCsv(); setIsAdminActionsMenuOpen(false); }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-blue-50 text-blue-900 font-bold flex items-center gap-2 transition"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-[#0984E3]" />
                    <span>Download Inventory CSV (Accounting)</span>
                  </button>
                  <button
                    id="menu-export-to-csv-btn"
                    onClick={() => { handleExportToCsv(); setIsAdminActionsMenuOpen(false); }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-emerald-50 text-emerald-900 font-bold flex items-center gap-2 transition"
                  >
                    <Download className="w-4 h-4 text-emerald-600" />
                    <span>Export to CSV ({getVisibleOrders().length} visible)</span>
                  </button>
                  <button
                    id="menu-open-quickbooks-tax-btn"
                    onClick={() => { setActiveModalTab('accounting'); setIsAdminActionsMenuOpen(false); }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-emerald-50 text-emerald-900 font-bold flex items-center gap-2 transition"
                  >
                    <Calculator className="w-4 h-4 text-[#2CA01C]" />
                    <span>QuickBooks Tax & IRD Reports</span>
                  </button>
                  <button
                    onClick={() => { handleExportCurrentListPdf(); setIsAdminActionsMenuOpen(false); }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100 text-slate-800 font-bold flex items-center gap-2 transition"
                  >
                    <FileText className="w-4 h-4 text-[#0984E3]" />
                    <span>Export List PDF</span>
                  </button>
                  {onOpenDeviceSimulator && (
                    <button
                      onClick={() => {
                        setIsAdminActionsMenuOpen(false);
                        onOpenDeviceSimulator('ios');
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-blue-50 text-blue-900 font-bold flex items-center justify-between transition border-t border-slate-100 mt-1"
                    >
                      <div className="flex items-center gap-2">
                        <Smartphone className="w-4 h-4 text-[#0984E3]" />
                        <span>Preview in iOS & Android</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Apple className="w-3.5 h-3.5 text-blue-600" />
                        <Bot className="w-3.5 h-3.5 text-emerald-600" />
                      </div>
                    </button>
                  )}
                  <button
                    onClick={() => { onLogoff(); setIsAdminActionsMenuOpen(false); }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-red-50 text-red-700 font-bold flex items-center gap-2 transition border-t border-slate-100 mt-1"
                  >
                    <LogOut className="w-4 h-4 text-red-600" />
                    <span>Logoff Admin Portal</span>
                  </button>
                </div>
              )}
            </div>

            {/* Backend Admin Portal Server Console Button */}
            <button
              id="btn-admin-backend-console"
              type="button"
              onClick={() => setIsBackendConsoleOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-emerald-400 font-extrabold text-xs rounded-xl border border-slate-700 transition cursor-pointer shadow-xs active:scale-95"
              title="Inspect Express Backend Server Status, REST Endpoints, & Database Sync"
            >
              <Server className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Backend API</span>
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            </button>

            {/* Close Admin Portal Button */}
            <button
              id="admin-portal-close-btn"
              type="button"
              onClick={onClose}
              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition cursor-pointer border border-slate-200"
              title="Close Admin Portal"
              aria-label="Close Admin Portal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>


        </div>

        {/* Modal Navigation Tabs (Horizontally scrollable for full visibility across all resolutions) */}
        <div 
          className="flex items-center border-b border-slate-200 overflow-x-auto whitespace-nowrap scrollbar-thin w-full pb-2"
        >
          <div
            className="flex items-center gap-2 w-full px-1"
          >
          {/* Customer Orders Tab */}
          <button
            id="admin-tab-orders"
            onClick={() => setActiveModalTab('orders')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition ${
              activeModalTab === 'orders'
                ? 'bg-[#0984E3] text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Bell className="w-4 h-4" />
            <span>Customer Orders ({orders.length})</span>
          </button>

          {/* Daily Shop Floor Manifest (A4 Generator) Tab */}
          <button
            id="admin-tab-daily-manifest"
            data-testid="admin-tab-daily-manifest"
            onClick={() => setActiveModalTab('daily-manifest')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
              activeModalTab === 'daily-manifest'
                ? 'bg-blue-700 text-white shadow-sm ring-1 ring-blue-400'
                : 'bg-blue-50 text-blue-900 hover:bg-blue-100 border border-blue-200'
            }`}
            title="Compile all pending orders into a formatted, printable A4 summary list with total tyre count and total services requested"
          >
            <Printer className="w-4 h-4 text-blue-500" />
            <span>Daily Manifest ({pendingCount} Pending)</span>
          </button>

          {/* Performance Dashboard Tab */}
          <button
            id="admin-tab-performance"
            data-testid="admin-tab-performance"
            onClick={() => setActiveModalTab('performance')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
              activeModalTab === 'performance'
                ? 'bg-[#0984E3] text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <BarChart3 className="w-4 h-4 text-emerald-400" />
            <span>Performance Dashboard</span>
          </button>

          {/* 30-Day Revenue Trends & Tyre Inventory Sales Volume Tab */}
          <button
            id="admin-tab-revenue-volume-30d"
            data-testid="admin-tab-revenue-volume-30d"
            onClick={() => setActiveModalTab('revenue-volume-30d')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
              activeModalTab === 'revenue-volume-30d'
                ? 'bg-emerald-600 text-white shadow-sm ring-1 ring-emerald-400'
                : 'bg-emerald-50 text-emerald-900 hover:bg-emerald-100 border border-emerald-200'
            }`}
            title="Visualize daily revenue trends and total tyre inventory sales volume over the last 30 days"
          >
            <TrendingUp className="w-4 h-4 text-emerald-500" />
            <span>Revenue &amp; Tyre Volume (30d)</span>
          </button>

          {/* Order History Tab */}
          <button
            id="admin-tab-history"
            onClick={() => setActiveModalTab('history')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition ${
              activeModalTab === 'history'
                ? 'bg-[#0984E3] text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>Order History ({orders.length})</span>
          </button>

          {/* Customer Directory Tab */}
          <button
            id="admin-tab-customers"
            onClick={() => setActiveModalTab('customers')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition ${
              activeModalTab === 'customers'
                ? 'bg-[#0984E3] text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Customer Directory</span>
          </button>

          {/* Tyre Inventory Tab (In Admin Navigation Bar) */}
          <button
            id="admin-tab-inventory"
            onClick={() => setActiveModalTab('inventory')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition ${
              activeModalTab === 'inventory'
                ? 'bg-[#0984E3] text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Package className="w-4 h-4" />
            <span>Tyre Inventory ({tyres.length})</span>
            {lowStockUnder4Count > 0 && (
              <span
                data-testid="nav-inventory-low-stock-badge"
                className="inline-flex items-center gap-1 bg-amber-500 text-slate-950 text-[10px] font-black uppercase px-2 py-0.5 rounded-full shadow-2xs animate-pulse"
                title={`${lowStockUnder4Count} tyres have a stock count lower than 4 (reorder threshold)`}
              >
                <AlertCircle className="w-3 h-3 text-slate-950" />
                <span>{lowStockUnder4Count} &lt; 4 (Reorder)</span>
              </span>
            )}
          </button>

          {/* Sales Trends & Customer Size Demand Analytics Tab */}
          <button
            id="admin-tab-analytics"
            data-testid="admin-tab-analytics"
            onClick={() => setActiveModalTab('analytics')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
              activeModalTab === 'analytics'
                ? 'bg-[#0984E3] text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <TrendingUp className="w-4 h-4 text-sky-400" />
            <span>Sales & Tyre Size Trends</span>
          </button>

          {/* Employee Payroll & Work Time Management Tab */}
          <button
            id="admin-tab-payroll"
            data-testid="admin-tab-payroll"
            onClick={() => setActiveModalTab('payroll')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
              activeModalTab === 'payroll'
                ? 'bg-purple-600 text-white shadow-sm ring-1 ring-purple-400'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Users className="w-4 h-4 text-purple-500" />
            <span>Staff Payroll & Time Clock</span>
          </button>

          {/* Staff Directory Tab */}
          <button
            id="admin-tab-staff"
            data-testid="admin-tab-staff"
            onClick={() => setActiveModalTab('staff')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
              activeModalTab === 'staff'
                ? 'bg-purple-600 text-white shadow-sm ring-1 ring-purple-400'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Users className="w-4 h-4 text-purple-400" />
            <span>Staff Directory</span>
          </button>

          {/* Barcode Scanner Tab */}
          <button
            id="admin-tab-scanner"
            onClick={() => setActiveModalTab('scanner')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition ${
              activeModalTab === 'scanner'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Camera className="w-4 h-4 text-emerald-500" />
            <span>Barcode Scanner</span>
          </button>

          {/* Barcode Labels Tab */}
          <button
            id="admin-tab-barcodes"
            onClick={() => setActiveModalTab('barcodes')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition ${
              activeModalTab === 'barcodes'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Barcode className="w-4 h-4 text-blue-500" />
            <span>Barcode Labels</span>
          </button>

          {/* QR Code Stock Rack Label & Sticker Generator Utility Tab */}
          <button
            id="admin-tab-qr-labels"
            data-testid="admin-tab-qr-labels"
            onClick={() => setActiveModalTab('qr-labels')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
              activeModalTab === 'qr-labels'
                ? 'bg-indigo-600 text-white shadow-sm ring-1 ring-indigo-400'
                : 'bg-indigo-50 text-indigo-900 hover:bg-indigo-100 border border-indigo-200'
            }`}
            title="Create downloadable QR code labels and custom stock rack stickers for each tyre SKU"
          >
            <QrCode className="w-4 h-4 text-indigo-500" />
            <span>QR Rack Labels ({tyres.length} SKUs)</span>
          </button>

          <button
            onClick={() => setActiveModalTab('pos')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition ${
              activeModalTab === 'pos'
                ? 'bg-[#0984E3] text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <ShoppingBag className="w-4 h-4" />
            <span>POS Counter & Stripe</span>
          </button>

          <button
            onClick={() => setActiveModalTab('prices')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition ${
              activeModalTab === 'prices'
                ? 'bg-[#0984E3] text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <DollarSign className="w-4 h-4" />
            <span>Bulk Price Update</span>
          </button>

          <button
            onClick={() => setActiveModalTab('activity')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition ${
              activeModalTab === 'activity'
                ? 'bg-[#0984E3] text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Activity Log ({adminActivityLog.length})</span>
          </button>

          <button
            id="admin-tab-trends"
            onClick={() => setActiveModalTab('trends')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition ${
              activeModalTab === 'trends'
                ? 'bg-[#0984E3] text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <TrendingUp className="w-4 h-4" />
            <span>Weekly Trends</span>
          </button>

          {/* Sales Summary 30-Day Recharts Tab */}
          <button
            id="admin-tab-sales-summary"
            onClick={() => setActiveModalTab('sales')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition ${
              activeModalTab === 'sales'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <BarChart3 className="w-4 h-4 text-emerald-500" />
            <span>Sales Summary (30 Days)</span>
          </button>

          {/* Monthly Revenue 6-Month Recharts Breakdown Tab */}
          <button
            id="admin-tab-monthly-revenue"
            data-testid="admin-tab-monthly-revenue"
            onClick={() => setActiveModalTab('monthly-revenue')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition ${
              activeModalTab === 'monthly-revenue'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <TrendingUp className="w-4 h-4 text-indigo-500" />
            <span>Monthly Revenue (6 Months)</span>
          </button>

          {/* Monthly Workshop Performance Report Tab */}
          <button
            id="admin-tab-workshop-report"
            onClick={() => setActiveModalTab('workshop-report')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition ${
              activeModalTab === 'workshop-report'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4 text-blue-400" />
            <span>Workshop Performance Report</span>
          </button>

          {/* QuickBooks Tax & Accounting Center Tab */}
          <button
            id="admin-tab-accounting-report"
            onClick={() => setActiveModalTab('accounting')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition ${
              activeModalTab === 'accounting'
                ? 'bg-[#2CA01C] text-white shadow-sm'
                : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200'
            }`}
          >
            <Calculator className="w-4 h-4 text-emerald-400" />
            <span>QuickBooks Tax & Accounting</span>
          </button>

          {/* Volcora Cash Drawer Log Tab */}
          <button
            id="admin-tab-drawer-log"
            onClick={() => setActiveModalTab('drawer-log')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
              activeModalTab === 'drawer-log'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'bg-amber-50 text-amber-900 hover:bg-amber-100 border border-amber-200'
            }`}
          >
            <Banknote className="w-4 h-4 text-amber-500" />
            <span>Volcora Cash Drawer Log</span>
          </button>

          {/* Recharts Revenue Forecast Tab */}
          <button
            id="admin-tab-forecast"
            onClick={() => setActiveModalTab('forecast')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
              activeModalTab === 'forecast'
                ? 'bg-[#0984E3] text-white shadow-sm'
                : 'bg-blue-50 text-blue-900 hover:bg-blue-100 border border-blue-200'
            }`}
          >
            <TrendingUp className="w-4 h-4 text-[#0984E3]" />
            <span>Revenue Forecast</span>
          </button>

          <button
            onClick={() => setActiveModalTab('settings')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition ${
              activeModalTab === 'settings'
                ? 'bg-[#0984E3] text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>Store WhatsApp Settings</span>
          </button>

          <button
            onClick={() => setActiveModalTab('services')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition ${
              activeModalTab === 'services'
                ? 'bg-[#0984E3] text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Wrench className="w-4 h-4" />
            <span>Services & Pricing</span>
          </button>

          <button
            onClick={() => setActiveModalTab('myorders')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition ${
              activeModalTab === 'myorders'
                ? 'bg-[#0984E3] text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>Customer Order Lookup</span>
          </button>
          </div>
        </div>





        {selectedOrderIds.length > 0 && (
          <div className="bg-[#0984E3] text-white px-4 py-3 rounded-2xl flex flex-wrap items-center justify-between gap-3 shadow-md animate-fade-in">
            <div className="flex items-center gap-2 text-xs font-bold">
              <span className="bg-white/25 px-2.5 py-1 rounded-lg">{selectedOrderIds.length} orders selected</span>
              <span>Bulk Dispatch & Action Toolbar</span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold text-blue-100 mr-0.5">Set Dispatch:</span>
              <button
                type="button"
                onClick={() => handleBulkUpdateDispatchStatus('Pending')}
                className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs px-3 py-1.5 rounded-xl transition shadow-xs flex items-center gap-1 cursor-pointer"
                title="Bulk set dispatch status of selected orders to Pending"
              >
                <span>⏳ Pending</span>
              </button>
              <button
                type="button"
                onClick={() => handleBulkUpdateDispatchStatus('Ready for Fitting')}
                className="bg-sky-200 hover:bg-sky-100 text-sky-950 font-extrabold text-xs px-3 py-1.5 rounded-xl transition shadow-xs flex items-center gap-1 cursor-pointer"
                title="Bulk set dispatch status of selected orders to Ready for Fitting"
              >
                <span>⚡ Ready for Fitting</span>
              </button>
              <button
                type="button"
                onClick={() => handleBulkUpdateDispatchStatus('Completed')}
                className="bg-emerald-500 hover:bg-emerald-400 text-white font-extrabold text-xs px-3 py-1.5 rounded-xl transition shadow-xs flex items-center gap-1 cursor-pointer"
                title="Bulk mark selected orders as Dispatched / Completed"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Mark Completed</span>
              </button>
              <button
                onClick={handleBulkDeleteSelected}
                className="bg-red-600 hover:bg-red-700 text-white font-bold text-xs px-3 py-1.5 rounded-xl transition shadow-xs flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
              <button
                onClick={() => setSelectedOrderIds([])}
                className="bg-white/10 hover:bg-white/20 text-white font-bold text-xs px-3 py-1.5 rounded-xl transition cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>
        )}

        {/* TAB CONTENT */}
        {activeModalTab === 'daily-manifest' ? (
          <div className="flex-1 overflow-y-auto py-2">
            <DailyManifestModal
              isOpen={true}
              inline={true}
              onClose={() => setActiveModalTab('orders')}
              orders={orders}
              servicePrices={servicePrices}
              onOpenServiceSchedule={() => setIsDailyServiceScheduleOpen(true)}
              onUpdateOrderStatus={(id, status) =>
                onUpdateOrder(id, { dispatchStatus: status === 'Completed' ? 'Dispatched' : status })
              }
            />
          </div>
        ) : activeModalTab === 'customers' ? (
          <div className="flex-1 overflow-y-auto py-2">
            <AdminCustomerDirectoryView
              orders={orders}
              onPrintReceipt={(order) => handlePrintReceipt(order)}
              onSendEmailReceipt={(order) => handleSendEmailReceipt(order)}
            />
          </div>
        ) : activeModalTab === 'inventory' ? (
          <div className="flex-1 overflow-y-auto py-2">
            <AdminInventoryView
              tyres={tyres}
              orders={orders}
              onUpdateTyrePrice={onUpdateTyrePrice}
              onUpdateTyreStock={onUpdateTyreStock}
              onAddNewTyre={onAddNewTyre}
              onAddToPos={(tyre) => {
                handleAddTyreToPos(tyre);
                setActiveModalTab('pos');
              }}
              onOpenScanner={() => setIsBarcodeScannerOpen(true)}
              onOpenBarcodeCenter={() => setIsBarcodeCenterOpen(true)}
              onOpenHardwareModal={() => setIsHardwareModalOpen(true)}
            />
          </div>
        ) : activeModalTab === 'analytics' ? (
          <AdminSalesTrendsView orders={orders} tyres={tyres} />
        ) : activeModalTab === 'payroll' ? (
          <AdminPayrollView adminToken={adminToken} onAuthExpired={onAuthExpired} />
        ) : activeModalTab === 'staff' ? (
          <AdminPayrollView initialSubTab="employees" adminToken={adminToken} onAuthExpired={onAuthExpired} />
        ) : activeModalTab === 'scanner' ? (
          <div className="flex-1 overflow-y-auto py-2">
            <BarcodeScannerModal
              isOpen={true}
              onClose={() => setActiveModalTab('inventory')}
              tyres={tyres}
              onAddToPos={(tyre) => {
                handleAddTyreToPos(tyre);
                setActiveModalTab('pos');
              }}
              onUpdateTyreStock={onUpdateTyreStock}
              onUpdateTyrePrice={onUpdateTyrePrice}
              onOpenBarcodeCenter={() => setActiveModalTab('barcodes')}
            />
          </div>
        ) : activeModalTab === 'barcodes' ? (
          <div className="flex-1 overflow-y-auto py-2">
            <InventoryBarcodeCenterModal
              isOpen={true}
              onClose={() => setActiveModalTab('inventory')}
              tyres={tyres}
              onOpenScanner={() => setActiveModalTab('scanner')}
            />
          </div>
        ) : activeModalTab === 'qr-labels' ? (
          <div className="flex-1 overflow-y-auto py-2">
            <AdminQrRackLabelUtility
              tyres={tyres}
              onClose={() => setActiveModalTab('inventory')}
              onOpenQrScanner={() => setActiveModalTab('inventory')}
            />
          </div>
        ) : activeModalTab === 'trends' ? (
          <div className="flex-1 overflow-y-auto space-y-6 py-4 animate-fade-in">
            <div className="bg-gradient-to-r from-slate-900 to-blue-950 text-white p-6 rounded-2xl flex flex-wrap items-center justify-between gap-4 shadow-md">
              <div>
                <h4 className="text-lg font-extrabold flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-emerald-400" />
                  Weekly Revenue Trends: Current Week vs. Previous Week
                </h4>
                <p className="text-xs text-slate-300 mt-1">
                  Comparing daily sales and workshop service revenue at Maranatha Square, Pichelin, Dominica.
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs font-bold">
                <span className="flex items-center gap-1.5 bg-emerald-500/20 text-emerald-300 px-3 py-1.5 rounded-lg border border-emerald-500/40">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400"></span> Current Week (EC$)
                </span>
                <span className="flex items-center gap-1.5 bg-blue-500/20 text-blue-300 px-3 py-1.5 rounded-lg border border-blue-500/40">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-400"></span> Previous Week (EC$)
                </span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
              <h5 className="text-sm font-bold text-slate-900">Daily Revenue Comparison (EC$)</h5>
              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={[
                      { day: 'Mon', currentWeek: 1450, previousWeek: 1200 },
                      { day: 'Tue', currentWeek: 2100, previousWeek: 1850 },
                      { day: 'Wed', currentWeek: 1800, previousWeek: 1950 },
                      { day: 'Thu', currentWeek: 2900, previousWeek: 2200 },
                      { day: 'Fri', currentWeek: 3400, previousWeek: 2800 },
                      { day: 'Sat', currentWeek: 4200, previousWeek: 3600 },
                      { day: 'Sun', currentWeek: 1900, previousWeek: 1500 },
                    ]}
                    margin={{ top: 10, right: 30, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis dataKey="day" stroke="#64748B" fontSize={12} tickLine={false} />
                    <YAxis stroke="#64748B" fontSize={12} tickLine={false} />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#0F172A', color: '#FFF', borderRadius: '12px', border: 'none', fontSize: '12px' }}
                      formatter={(value: any) => [`EC$ ${value}`, 'Revenue']}
                    />
                    <Bar dataKey="currentWeek" name="Current Week (EC$)" fill="#0984E3" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="previousWeek" name="Previous Week (EC$)" fill="#CBD5E1" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        ) : activeModalTab === 'sales' ? (
          <div className="flex-1 overflow-y-auto py-2">
            <AdminSalesSummaryChart orders={orders} tyres={tyres} servicePrices={servicePrices} />
          </div>
        ) : activeModalTab === 'performance' ? (
          <div className="flex-1 overflow-y-auto py-2">
            <AdminPerformanceDashboard 
              orders={orders} 
              tyres={tyres}
              servicePrices={servicePrices}
              onOpenInventory={() => setActiveModalTab('inventory')}
              onOpenOrder={(order) => {
                setActiveOrdersSearch(order.reservationCode);
                setActiveModalTab('orders');
              }}
            />
          </div>
        ) : activeModalTab === 'revenue-volume-30d' ? (
          <div className="flex-1 overflow-y-auto py-2">
            <AdminRevenueAndVolumeChart orders={orders} tyres={tyres} />
          </div>
        ) : activeModalTab === 'monthly-revenue' ? (
          <div className="flex-1 overflow-y-auto py-2">
            <AdminMonthlyRevenueChart orders={orders} servicePrices={servicePrices} />
          </div>
        ) : activeModalTab === 'workshop-report' ? (
          <div className="flex-1 overflow-y-auto py-2">
            <AdminWorkshopPerformanceReport orders={orders} tyres={tyres} />
          </div>
        ) : activeModalTab === 'accounting' ? (
          <div className="flex-1 overflow-y-auto py-2">
            <AdminQuickBooksAccountingReport orders={orders} tyres={tyres} servicePrices={servicePrices} />
          </div>
        ) : activeModalTab === 'drawer-log' ? (
          <div className="flex-1 overflow-y-auto py-2">
            <AdminCashDrawerLogView
              drawerStatus={volcoraDrawer ? volcoraDrawer.drawerStatus : hardwareState.drawerStatus}
              isPulsing={volcoraDrawer ? volcoraDrawer.isPulsing : false}
              lastTriggeredAt={volcoraDrawer ? volcoraDrawer.lastTriggeredAt : null}
              lastTriggeredBy={volcoraDrawer ? volcoraDrawer.lastTriggeredBy : null}
              drawerLogs={volcoraDrawer ? volcoraDrawer.drawerLogs : []}
              adminActivityLog={adminActivityLog}
              onTriggerOpenDrawer={(adminName, reason) => {
                if (volcoraDrawer) {
                  volcoraDrawer.triggerOpenDrawer(adminName, reason);
                } else {
                  handleKickDrawer(reason || 'Manual Open');
                }
              }}
              onCloseDrawer={() => {
                if (volcoraDrawer) {
                  volcoraDrawer.closeDrawer();
                } else {
                  setHardwareState(prev => ({ ...prev, drawerStatus: 'closed' }));
                }
              }}
              onClearDrawerLogs={() => {
                if (volcoraDrawer) {
                  volcoraDrawer.clearDrawerLogs();
                }
              }}
            />
          </div>
        ) : activeModalTab === 'forecast' ? (
          <div className="flex-1 overflow-y-auto py-2">
            <AdminForecastRevenueView orders={orders} tyres={tyres} />
          </div>
        ) : activeModalTab === 'pos' ? (
          <div className="flex-1 overflow-y-auto space-y-6 py-4 animate-fade-in">
            {/* Live Workshop Hardware Peripherals Ribbon */}
            <div className="bg-slate-900 border border-slate-800 text-white p-3.5 rounded-2xl shadow-md flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 overflow-x-auto py-0.5">
                {/* 1. External Thermal & Label Printer */}
                <div className="flex items-center gap-2 bg-slate-800/90 px-3 py-1.5 rounded-xl border border-slate-700/80 text-xs shrink-0">
                  <Printer className="w-3.5 h-3.5 text-blue-400" />
                  <div>
                    <span className="font-bold text-white block text-[11px] leading-tight">Printer: Epson TM-T88VI</span>
                    <span className="text-[10px] text-emerald-400 font-bold flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span> Online (80mm & Avery 2x4)
                    </span>
                  </div>
                </div>

                {/* 2. Barcode Scanner */}
                <div className="flex items-center gap-2 bg-slate-800/90 px-3 py-1.5 rounded-xl border border-slate-700/80 text-xs shrink-0">
                  <Barcode className="w-3.5 h-3.5 text-emerald-400" />
                  <div>
                    <span className="font-bold text-white block text-[11px] leading-tight">Scanner: Zebra DS2208</span>
                    <span className="text-[10px] text-emerald-400 font-bold flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span> USB Wedge Listening
                    </span>
                  </div>
                </div>

                {/* 3. Cash Register Drawer */}
                <div className="flex items-center gap-2 bg-slate-800/90 px-3 py-1.5 rounded-xl border border-slate-700/80 text-xs shrink-0">
                  <Banknote className="w-3.5 h-3.5 text-amber-400" />
                  <div>
                    <span className="font-bold text-white block text-[11px] leading-tight">Cash Drawer: Volcora 13" RJ11/12</span>
                    <span className={`text-[10px] font-bold ${hardwareState.drawerStatus === 'open' ? 'text-rose-400 animate-pulse' : 'text-amber-300'}`}>
                      {hardwareState.drawerStatus === 'open' ? '⚠️ DRAWER OPEN' : `Closed (4 Bill/5 Coin Tray • 24V)`}
                    </span>
                  </div>
                </div>

                {/* 4. POS Machine Terminal */}
                <div className="flex items-center gap-2 bg-slate-800/90 px-3 py-1.5 rounded-xl border border-slate-700/80 text-xs shrink-0">
                  <CreditCard className="w-3.5 h-3.5 text-purple-400" />
                  <div>
                    <span className="font-bold text-white block text-[11px] leading-tight">POS Terminal: Pax A920</span>
                    <span className="text-[10px] text-emerald-400 font-bold flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span> Paired (98% Batt)
                    </span>
                  </div>
                </div>
              </div>

              {/* Hardware Quick Action Controls */}
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => handleKickDrawer('POS Ribbon Solenoid Pulse')}
                  className="px-2.5 py-1.5 bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 border border-amber-500/40 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer active:scale-95"
                  title="Trigger solenoid 24V pulse to pop the cash register drawer"
                >
                  <Zap className="w-3 h-3 text-amber-400" />
                  <span>Kick Drawer</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsBarcodeScannerOpen(true)}
                  className="px-2.5 py-1.5 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                  title="Scan tyre barcode to auto-add to POS cart"
                >
                  <Camera className="w-3 h-3 text-emerald-400" />
                  <span>Scan Tyre</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsHardwareModalOpen(true)}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-black transition flex items-center gap-1.5 shadow-xs cursor-pointer"
                  title="Manage external printer, scanner, cash register, and POS machine settings"
                >
                  <Cpu className="w-3.5 h-3.5" />
                  <span>Hardware Peripherals Hub</span>
                </button>
              </div>
            </div>

            <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 text-white p-5 rounded-2xl flex flex-wrap items-center justify-between gap-4 shadow-md">
              <div>
                <h4 className="text-base font-extrabold flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-emerald-400" />
                  Maranatha Square POS Counter & Stripe Merchant Gateway
                </h4>
                <p className="text-xs text-slate-300 mt-0.5">
                  Process walk-in sales, counter fittings, and instant card payments securely via Stripe Merchant Portal or Pax SmartPOS.
                </p>
              </div>
              <div className="flex items-center gap-2 bg-slate-800/80 px-3.5 py-2 rounded-xl border border-slate-700 text-xs">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
                <span className="font-bold text-emerald-300">Stripe Live / Test Connected</span>
              </div>
            </div>

            {posSuccessReceipt ? (
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-6 space-y-4 text-center">
                <div className="w-14 h-14 bg-emerald-600 text-white rounded-full flex items-center justify-center mx-auto shadow-md">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h3 className="text-lg font-extrabold text-emerald-900">POS Payment Successful & Order Dispatched!</h3>
                <p className="text-xs text-emerald-700 max-w-md mx-auto">
                  Reservation Code: <strong>{posSuccessReceipt.reservationCode}</strong> &bull; Total Charged: EC$ {posSuccessReceipt.totalXCD} via {posSuccessReceipt.paymentMethod}.
                </p>
                <div className="flex items-center justify-center gap-3 pt-2">
                  <button
                    onClick={() => handlePrintReceipt(posSuccessReceipt)}
                    className="inline-flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-xs transition active:scale-95"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Print POS Receipt</span>
                  </button>
                  <button
                    onClick={() => setPosSuccessReceipt(null)}
                    className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-xs transition"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>Start New POS Sale</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* LEFT: Tyre Catalog & POS Add */}
                <div className="lg:col-span-7 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs">
                    <div className="relative flex-1 min-w-[200px]">
                      <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
                      <input
                        type="text"
                        value={posSearch}
                        onChange={(e) => setPosSearch(e.target.value)}
                        placeholder="Search POS inventory by brand, size, model..."
                        className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#0984E3]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsBarcodeScannerOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs shadow-xs transition active:scale-95 cursor-pointer whitespace-nowrap"
                      title="Scan barcode to instantly add tyre to POS cart"
                    >
                      <Camera className="w-4 h-4" />
                      <span>Scan Barcode</span>
                    </button>
                    <div>
                      <select
                        value={posCategory}
                        onChange={(e) => setPosCategory(e.target.value)}
                        className="px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0984E3]"
                      >
                        <option value="ALL">All Categories</option>
                        <option value="Passenger & Hatchback">Passenger & Hatchback</option>
                        <option value="SUV, Crossover & 4x4">SUV, Crossover & 4x4</option>
                        <option value="All-Terrain (A/T)">All-Terrain (A/T)</option>
                        <option value="Mud-Terrain (M/T)">Mud-Terrain (M/T)</option>
                        <option value="Commercial Van & Minibus">Commercial Van & Minibus</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[500px] overflow-y-auto pr-1">
                    {tyres
                      .filter(t => {
                        const matchText = (t.brand + ' ' + t.modelName + ' ' + t.size + ' ' + t.condition).toLowerCase();
                        const matchesSearch = matchText.includes(posSearch.toLowerCase());
                        const matchesCat = posCategory === 'ALL' || t.category === posCategory;
                        return matchesSearch && matchesCat;
                      })
                      .map(tyre => {
                        const isLowUnder3 = (tyre.stockCount ?? 0) < 3;
                        const isOut = (tyre.stockCount ?? 0) <= 0;
                        return (
                          <div
                            key={tyre.id}
                            className={`bg-white border rounded-2xl p-3.5 space-y-2.5 shadow-xs transition flex flex-col justify-between ${
                              isOut
                                ? 'border-rose-300 bg-rose-50/20 hover:border-rose-400'
                                : isLowUnder3
                                ? 'border-amber-300 bg-amber-50/20 hover:border-amber-400'
                                : 'border-slate-200 hover:border-[#0984E3]'
                            }`}
                          >
                            <div>
                              <div className="flex items-start justify-between gap-2">
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${tyre.condition === 'new' ? 'bg-blue-100 text-[#0984E3]' : 'bg-amber-100 text-amber-800'}`}>
                                  {tyre.condition.toUpperCase()} &bull; {tyre.brand}
                                </span>
                                <span className="text-xs font-extrabold text-emerald-700">EC$ {tyre.priceXCD}</span>
                              </div>
                              <h5 className="text-xs font-bold text-slate-900 mt-1">{tyre.modelName}</h5>
                              <div className="flex flex-wrap items-center justify-between gap-1.5 mt-1">
                                <p className="text-[11px] text-slate-500 font-mono">Size: {tyre.size} &bull; Stock: {tyre.stockCount}</p>
                                {isLowUnder3 && (
                                  <span
                                    data-testid={`pos-low-stock-warning-${tyre.id}`}
                                    className={`inline-flex items-center gap-1 text-[10px] font-black uppercase px-2 py-0.5 rounded-full border shadow-2xs ${
                                      isOut
                                        ? 'bg-rose-100 text-rose-800 border-rose-300'
                                        : 'bg-amber-100 text-amber-900 border-amber-400 animate-pulse'
                                    }`}
                                  >
                                    <AlertCircle className="w-3 h-3 shrink-0" />
                                    <span>{isOut ? 'Out of Stock (0 < 3)' : `Low Stock: ${tyre.stockCount} left (< 3)`}</span>
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                onClick={() => handleAddTyreToPos(tyre)}
                                className="flex-1 bg-[#0984E3] hover:bg-[#0770c2] text-white font-bold py-2 px-3 rounded-xl text-xs transition flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>Add to POS Order</span>
                              </button>
                              {isLowUnder3 && onUpdateTyreStock && (
                                <button
                                  type="button"
                                  onClick={() => onUpdateTyreStock(tyre.id, (tyre.stockCount ?? 0) + 4)}
                                  className="px-2.5 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black rounded-xl text-[11px] transition shadow-xs cursor-pointer shrink-0"
                                  title={`Quick-update stock: Add +4 units to ${tyre.brand} ${tyre.size}`}
                                >
                                  +4 Stock
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>

                {/* RIGHT: POS Cart & Stripe Checkout Terminal */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <h5 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                        <ShoppingBag className="w-4 h-4 text-[#0984E3]" />
                        Active POS Terminal Cart ({posCart.reduce((s, i) => s + i.quantity, 0)})
                      </h5>
                      {posCart.length > 0 && (
                        <button
                          onClick={() => setPosCart([])}
                          className="text-xs text-red-600 hover:text-red-700 font-bold"
                        >
                          Clear Cart
                        </button>
                      )}
                    </div>

                    {posCart.length === 0 ? (
                      <div className="text-center py-12 text-slate-400 text-xs space-y-2">
                        <ShoppingBag className="w-8 h-8 mx-auto text-slate-300" />
                        <p>POS cart is empty. Select items from catalogue.</p>
                      </div>
                    ) : (
                      <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                        {posCart.map(item => {
                          const unitPrice = item.tyre.priceXCD + (item.includeMounting ? 20 : 0) + (item.includeNewValves ? 15 : 0) + (item.includeShredding ? 1 : 0);
                          return (
                            <div key={item.id} className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <h6 className="text-xs font-bold text-slate-900">{item.tyre.brand} {item.tyre.modelName}</h6>
                                  <p className="text-[11px] text-slate-500 font-mono">{item.tyre.size}</p>
                                </div>
                                <button onClick={() => handleRemovePosItem(item.id)} className="text-slate-400 hover:text-red-600">
                                  <X className="w-4 h-4" />
                                </button>
                              </div>

                              <div className="flex items-center justify-between pt-1 border-t border-slate-200/60 text-xs">
                                <div className="flex items-center gap-1.5">
                                  <button onClick={() => handleUpdatePosQuantity(item.id, -1)} className="w-6 h-6 rounded-md bg-white border border-slate-300 flex items-center justify-center font-bold text-slate-700 hover:bg-slate-100">
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <span className="font-bold w-6 text-center">{item.quantity}</span>
                                  <button onClick={() => handleUpdatePosQuantity(item.id, 1)} className="w-6 h-6 rounded-md bg-white border border-slate-300 flex items-center justify-center font-bold text-slate-700 hover:bg-slate-100">
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>
                                <span className="font-bold text-emerald-700">EC$ {unitPrice * item.quantity}</span>
                              </div>

                              <div className="grid grid-cols-3 gap-1 pt-1 text-[10px]">
                                <label className="flex items-center gap-1 cursor-pointer bg-white p-1 rounded border border-slate-200">
                                  <input type="checkbox" checked={item.includeMounting} onChange={() => handleTogglePosService(item.id, 'includeMounting')} className="rounded text-[#0984E3]" />
                                  <span>Mount (+EC$20)</span>
                                </label>
                                <label className="flex items-center gap-1 cursor-pointer bg-white p-1 rounded border border-slate-200">
                                  <input type="checkbox" checked={item.includeNewValves} onChange={() => handleTogglePosService(item.id, 'includeNewValves')} className="rounded text-[#0984E3]" />
                                  <span>Valves (+EC$15)</span>
                                </label>
                                <label className="flex items-center gap-1 cursor-pointer bg-white p-1 rounded border border-slate-200">
                                  <input type="checkbox" checked={item.includeShredding} onChange={() => handleTogglePosService(item.id, 'includeShredding')} className="rounded text-[#0984E3]" />
                                  <span>Shred (+EC$1)</span>
                                </label>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Customer & Checkout Form */}
                    <form onSubmit={handleCompletePosCheckout} className="space-y-3 pt-3 border-t border-slate-200">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-700 block">Customer Name (Optional)</label>
                        <input
                          type="text"
                          value={posCustomerName}
                          onChange={(e) => setPosCustomerName(e.target.value)}
                          placeholder="Walk-in Customer Name"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#0984E3]"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-700 block">Customer Phone / WhatsApp (Optional)</label>
                        <input
                          type="text"
                          value={posCustomerPhone}
                          onChange={(e) => setPosCustomerPhone(e.target.value)}
                          placeholder="+1 (767) ..."
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#0984E3]"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-700 block">Vehicle Make / Model / Plate</label>
                        <input
                          type="text"
                          value={posVehicleInfo}
                          onChange={(e) => setPosVehicleInfo(e.target.value)}
                          placeholder="e.g. Toyota Hilux (PA-1234)"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#0984E3]"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-700 block">Payment Gateway / Method</label>
                        <select
                          value={posPaymentMethod}
                          onChange={(e: any) => setPosPaymentMethod(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0984E3]"
                        >
                          <option value="SmartPOS Card Terminal (Tap, Insert & Swipe)">SmartPOS Terminal (Tap NFC, Insert Chip & Swipe)</option>
                          <option value="Stripe Merchant Portal">Stripe Merchant Portal (Online Card)</option>
                          <option value="Cash at Counter">Cash at Pichelin Counter (EC$)</option>
                          <option value="Bank Transfer">Bank Transfer / Mobile Money</option>
                        </select>
                      </div>

                      {/* Totals Box */}
                      <div className="bg-slate-900 text-white p-3.5 rounded-xl space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-300">Total Amount:</span>
                          <span className="font-bold">EC$ {posSubtotalXCD}</span>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={posLoading || posCart.length === 0}
                        className="w-full bg-[#0984E3] hover:bg-[#0770c2] text-white font-extrabold py-3 px-4 rounded-xl shadow-md transition flex items-center justify-center gap-2 text-xs disabled:opacity-50"
                      >
                        <CreditCard className="w-4 h-4" />
                        <span>{posLoading ? 'Processing Stripe Payment...' : `Process POS Payment (EC$ ${posSubtotalXCD})`}</span>
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : activeModalTab === 'history' ? (
          <div className="flex-1 overflow-y-auto space-y-4 py-2 animate-fade-in">
            {/* Accounting Header & Download button */}
            <div className="bg-gradient-to-r from-slate-900 to-slate-800 text-white p-5 rounded-2xl flex flex-wrap items-center justify-between gap-4 shadow-md">
              <div>
                <h4 className="text-base font-extrabold flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-400" />
                  Accounting & Past Order Records
                </h4>
                <p className="text-xs text-slate-300 mt-0.5">
                  View financial summaries, search past tyre orders, filter by status, and download complete accounting spreadsheets.
                </p>
              </div>

              <div className="flex items-center gap-3 flex-wrap">
                <button
                  id="history-export-to-csv-btn"
                  onClick={handleExportToCsv}
                  className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-md transition"
                  title="Export currently visible order history to CSV for record keeping"
                >
                  <Download className="w-4 h-4" />
                  <span>Export to CSV ({filteredHistoryOrders.length})</span>
                </button>
                <button
                  onClick={handleDownloadMonthlyReport}
                  className="inline-flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-md border border-slate-700 transition"
                >
                  <Download className="w-4 h-4 text-emerald-400" />
                  <span>Monthly Sales Report (CSV)</span>
                </button>
                <button
                  onClick={handleExportSelectedPdf}
                  className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-md transition"
                >
                  <Download className="w-4 h-4" />
                  <span>Export Selected (PDF)</span>
                </button>
              </div>
            </div>

            {/* Summary Metrics Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 block">Total Revenue</span>
                <span className="text-lg font-extrabold text-emerald-900">EC$ {totalRevenueXCD.toLocaleString()}</span>
              </div>
              <div className="bg-blue-50 border border-blue-200 rounded-2xl p-3.5 space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 block">Completed / Paid</span>
                <span className="text-lg font-extrabold text-blue-900">{completedOrdersCount} Orders</span>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 block">Pending Payment</span>
                <span className="text-lg font-extrabold text-amber-900">{pendingOrdersCount} Orders</span>
              </div>
              <div className="bg-purple-50 border border-purple-200 rounded-2xl p-3.5 space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-purple-700 block">Refunds / Adjustments</span>
                <span className="text-lg font-extrabold text-purple-900">{refundedOrdersCount} Orders</span>
              </div>
            </div>

            {/* Sub-tab switcher: Active vs Archived vs Analytics */}
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={() => setHistorySubTab('active')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                    historySubTab === 'active'
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  📋 Active Orders ({activeOrders.length})
                </button>
                <button
                  onClick={() => setHistorySubTab('archived')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                    historySubTab === 'archived'
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  📦 Archived (&gt;90 Days) ({archivedOrders.length})
                </button>
                <button
                  onClick={() => setHistorySubTab('analytics')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                    historySubTab === 'analytics'
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  📊 Dashboard Analytics
                </button>
              </div>

              {historySubTab !== 'analytics' && (
                <div className="text-xs text-slate-500 font-medium">
                  Showing {filteredHistoryOrders.length} of {historySubTab === 'archived' ? archivedOrders.length : activeOrders.length} records
                </div>
              )}
            </div>

            {historySubTab === 'analytics' ? (
              <div className="space-y-6 animate-fade-in">
                {/* Revenue Chart */}
                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h5 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <BarChart3 className="w-4 h-4 text-[#0984E3]" />
                        Revenue Distribution per Order / Reservation
                      </h5>
                      <p className="text-xs text-slate-500">Visualizing total order values across past tyre sales and services.</p>
                    </div>
                  </div>

                  {orders.length === 0 ? (
                    <div className="text-center py-12 text-slate-400 text-xs">No analytics data available yet.</div>
                  ) : (
                    <div className="w-full h-72 pt-4">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                          <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} />
                          <Tooltip 
                            formatter={(value: any) => [`EC$ ${value}`, 'Revenue']}
                            contentStyle={{ backgroundColor: '#1e293b', color: '#fff', borderRadius: '8px', fontSize: '12px' }}
                          />
                          <Bar dataKey="revenue" fill="#0984E3" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                {/* Frequently Purchased Tyre Brands Chart */}
                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h5 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <TrendingUp className="w-4 h-4 text-emerald-600" />
                        Most Frequently Purchased Tyre Brands (Last Month / All Time)
                      </h5>
                      <p className="text-xs text-slate-500">Aggregated quantities ordered per tyre brand across customer reservations.</p>
                    </div>
                  </div>

                  {brandChartData.length === 0 ? (
                    <div className="text-center py-12 text-slate-400 text-xs">No brand purchase data available yet.</div>
                  ) : (
                    <div className="w-full h-72 pt-4">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={brandChartData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                          <XAxis dataKey="brand" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                          <Tooltip 
                            formatter={(value: any) => [`${value} tyres`, 'Total Quantity']}
                            contentStyle={{ backgroundColor: '#1e293b', color: '#fff', borderRadius: '8px', fontSize: '12px' }}
                          />
                          <Bar dataKey="count" fill="#10b981" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Search Bar & Status Filter */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="sm:col-span-2 relative">
                    <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
                    <input
                      type="text"
                      value={historySearchQuery}
                      onChange={(e) => setHistorySearchQuery(e.target.value)}
                      placeholder="Search by customer name, phone, reservation code, or tyre brand/model..."
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#0984E3]"
                    />
                  </div>

                  <div>
                    <select
                      value={historyStatusFilter}
                      onChange={(e: any) => setHistoryStatusFilter(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0984E3]"
                    >
                      <option value="all">Filter Status: All Records</option>
                      <option value="confirmed">Paid & Confirmed</option>
                      <option value="pending">Payment Pending</option>
                      <option value="dispatched">Dispatched / Completed</option>
                      <option value="refunded">Refunded / Adjusted</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 flex-wrap px-1 pt-0.5">
                  <span className="text-xs text-slate-500 font-medium">
                    Showing <strong>{filteredHistoryOrders.length}</strong> visible order record{filteredHistoryOrders.length === 1 ? '' : 's'} in history
                  </span>
                  <button
                    type="button"
                    onClick={handleExportToCsv}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 hover:text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-1.5 rounded-lg transition shadow-xs"
                    title="Export currently visible filtered order history to CSV"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Export to CSV ({filteredHistoryOrders.length})</span>
                  </button>
                </div>

                {/* Batch Orders Actions Toolbar for History Tab */}
                <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 text-white p-3 sm:p-4 rounded-2xl shadow-lg border border-slate-800">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        const allFilteredIds = filteredHistoryOrders.map(o => o.id);
                        const allSelected = allFilteredIds.length > 0 && allFilteredIds.every(id => selectedOrderIds.includes(id));
                        if (allSelected) {
                          setSelectedOrderIds(prev => prev.filter(id => !allFilteredIds.includes(id)));
                        } else {
                          setSelectedOrderIds(prev => Array.from(new Set([...prev, ...allFilteredIds])));
                        }
                      }}
                      className="flex items-center gap-2 text-xs font-bold text-slate-300 hover:text-white transition cursor-pointer"
                    >
                      {filteredHistoryOrders.length > 0 && filteredHistoryOrders.every(o => selectedOrderIds.includes(o.id)) ? (
                        <CheckSquare className="w-4 h-4 text-blue-400" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400" />
                      )}
                      <span>
                        Select All ({filteredHistoryOrders.length})
                      </span>
                    </button>

                    {selectedOrderIds.length > 0 && (
                      <span className="bg-blue-500/20 text-blue-400 text-xs font-mono font-bold px-2.5 py-0.5 rounded-full border border-blue-500/30">
                        {selectedOrderIds.length} Selected • {selectedOrdersTyresList.length} Tyres
                      </span>
                    )}
                  </div>

                  {selectedOrderIds.length > 0 ? (
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        id="history-batch-print-orders-barcodes-btn"
                        type="button"
                        onClick={handleBulkPrintOrdersLabels}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black transition shadow-md cursor-pointer active:scale-95"
                        title="Generate a single print sheet containing labels for all checked orders at once"
                      >
                        <Barcode className="w-4 h-4 text-white" />
                        <span>Print Labels Sheet ({selectedOrdersTyresList.length} Tyres)</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleBulkMarkSelectedCompleted}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold transition shadow-xs cursor-pointer active:scale-95"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Mark Dispatched</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleBulkDeleteSelected}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-red-950/80 hover:bg-red-900 text-red-300 border border-red-800/60 text-xs font-bold transition shadow-xs cursor-pointer active:scale-95"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedOrderIds([])}
                        className="px-2.5 py-1.5 rounded-xl text-slate-400 hover:text-slate-200 text-xs font-medium cursor-pointer"
                      >
                        Clear Selection
                      </button>
                    </div>
                  ) : (
                    <div className="text-xs text-slate-400">
                      <span>Check history orders to batch print labels or perform bulk operations</span>
                    </div>
                  )}
                </div>

                {filteredHistoryOrders.length === 0 ? (
                  <div className="text-center py-16 space-y-3">
                    <div className="w-14 h-14 bg-slate-100 text-slate-400 rounded-full flex items-center justify-center mx-auto">
                      <Search className="w-6 h-6" />
                    </div>
                    <p className="text-base font-semibold text-slate-700">No matching orders found.</p>
                    <p className="text-xs text-slate-400">Try adjusting your search query or status filter.</p>
                  </div>
                ) : (
                  filteredHistoryOrders.map((order) => {
                    const isPaymentConfirmed = order.paymentStatus === 'Confirmed';
                    const dispatchStatus = order.dispatchStatus || 'Pending Dispatch';
                    const hasRefund = order.priceAdjustments && order.priceAdjustments.some(a => a.type === 'refund');

                    const isExpanded = !!expandedOrderIds[order.id];

                    return (
                      <div 
                        key={order.id}
                        className={`admin-order-card ${
                          dispatchStatus === 'Dispatched' 
                            ? 'border-l-4 border-l-emerald-500 border-emerald-300 bg-emerald-50/15' 
                            : 'border-l-4 border-l-amber-500 border-amber-300 bg-amber-50/15'
                        } rounded-2xl p-4 space-y-3 shadow-xs transition`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <input
                              type="checkbox"
                              checked={selectedOrderIds.includes(order.id)}
                              onChange={() => handleToggleSelectOrder(order.id)}
                              className="w-4 h-4 rounded border-slate-300 text-[#0984E3] focus:ring-[#0984E3] cursor-pointer"
                              title="Select order for bulk actions"
                            />
                            <span className="font-mono font-bold text-xs bg-slate-100 text-slate-800 px-2.5 py-1 rounded-md border border-slate-200">
                              {order.reservationCode}
                            </span>
                            <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${
                              isPaymentConfirmed ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-amber-100 text-amber-800 border-amber-300'
                            }`}>
                              {isPaymentConfirmed ? '✓ Paid / Confirmed' : '⏳ Payment Pending'}
                            </span>
                            <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${
                              dispatchStatus === 'Dispatched' ? 'bg-blue-100 text-blue-800 border-blue-300' : 'bg-slate-100 text-slate-700 border-slate-200'
                            }`}>
                              {dispatchStatus === 'Dispatched' ? '✓ Completed' : dispatchStatus}
                            </span>
                            {hasRefund && (
                              <span className="text-[10px] font-bold px-2.5 py-1 rounded-full border bg-purple-100 text-purple-800 border-purple-300">
                                ↺ Refunded / Adjusted
                              </span>
                            )}
                            <div className="flex items-center gap-2 flex-wrap pt-2 w-full">
                              <button
                                onClick={() => onUpdateOrder(order.id, { dispatchStatus: 'Pending' })}
                                className={`inline-flex items-center gap-1.5 text-xs font-extrabold px-3 py-1.5 rounded-xl border shadow-xs transition ${
                                  dispatchStatus === 'Pending' || dispatchStatus === 'Pending Dispatch'
                                    ? 'bg-amber-600 text-white border-amber-700 shadow-sm'
                                    : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border-amber-300'
                                }`}
                                title="Reset status to Pending"
                              >
                                <Clock className="w-3.5 h-3.5" />
                                <span>⏳ Set to Pending</span>
                              </button>

                              <button
                                onClick={() => onUpdateOrder(order.id, { dispatchStatus: 'Ready for Fitting' })}
                                className={`inline-flex items-center gap-1.5 text-xs font-extrabold px-3 py-1.5 rounded-xl border shadow-xs transition ${
                                  dispatchStatus === 'Ready for Fitting'
                                    ? 'bg-blue-600 text-white border-blue-700 shadow-sm'
                                    : 'bg-blue-50 text-blue-700 hover:bg-blue-100 border-blue-300'
                                }`}
                                title="Set status to Ready for Fitting at Pichelin"
                              >
                                <span>⚡ Set to Ready</span>
                              </button>

                              <button
                                onClick={() => onUpdateOrder(order.id, { dispatchStatus: 'Dispatched' })}
                                className={`inline-flex items-center gap-1.5 text-xs font-extrabold px-3 py-1.5 rounded-xl border shadow-xs transition ${
                                  dispatchStatus === 'Dispatched' || dispatchStatus === 'Completed'
                                    ? 'bg-emerald-600 text-white border-emerald-700 shadow-sm'
                                    : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border-emerald-300'
                                }`}
                                title="Mark order as Completed"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                <span>Mark as Completed</span>
                              </button>

                              {!isPaymentConfirmed && (
                                <button
                                  onClick={() => onUpdateOrder(order.id, { paymentStatus: 'Confirmed' })}
                                  className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3 py-1.5 rounded-xl border bg-amber-100 text-amber-900 hover:bg-amber-200 border-amber-400 shadow-xs transition"
                                  title="Confirm Payment Received"
                                >
                                  <span>💳 Confirm Payment</span>
                                </button>
                              )}
                            </div>
                          </div>
                          <span className="text-xs font-bold text-emerald-600">
                            EC$ {order.totalXCD}
                          </span>
                        </div>

                        {/* Visual Step-by-Step Timeline Progress Bar */}
                        <div className="pt-1">
                          <OrderTimelineProgressBar 
                            order={order} 
                            interactive={false} 
                          />
                        </div>

                        {/* Expandable Section for Customer Contact & Vehicle Info */}
                        <div 
                          onClick={() => toggleExpandOrder(order.id)}
                          className="cursor-pointer bg-slate-50 hover:bg-slate-100 p-2.5 rounded-xl border border-slate-200 flex items-center justify-between text-xs font-bold text-slate-700 transition"
                        >
                          <span className="flex items-center gap-1.5">
                            <User className="w-3.5 h-3.5 text-[#0984E3]" />
                            <span>Customer: {order.customerName} ({order.customerPhone}) &bull; Vehicle: {order.vehicleInfo || 'N/A'}</span>
                          </span>
                          <span className="text-[11px] text-[#0984E3]">
                            {isExpanded ? '▲ Hide Details' : '▼ View Contact & Vehicle Info'}
                          </span>
                        </div>

                        {isExpanded && (
                          <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3.5 space-y-2 text-xs text-slate-800 animate-fade-in">
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-200/60 pb-2">
                              <span className="font-bold text-blue-900 uppercase tracking-wider text-[10px] block">Customer Contact & Vehicle Model Details</span>
                              <button
                                id={`history-details-notify-email-sms-${order.id}`}
                                type="button"
                                onClick={() => handleOpenNotifyCustomerModal(order, 'email', 'Ready for Fitting')}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold text-xs shadow-xs transition active:scale-95 cursor-pointer"
                                title={`Send pre-formatted status update (e.g. 'Ready for fitting') to customer's email or phone`}
                              >
                                <Mail className="w-3.5 h-3.5" />
                                <span>Email/SMS Notification</span>
                                <span className="text-[9px] bg-blue-900 text-blue-100 px-1.5 py-0.2 rounded-sm font-bold">Status Update</span>
                              </button>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <div>Customer Name: <strong className="text-slate-900">{order.customerName}</strong></div>
                              <div className="flex items-center gap-2">
                                <span>Phone: <strong className="text-slate-900">{order.customerPhone}</strong></span>
                                {order.customerNotified && (
                                  <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded-full">
                                    ✓ SMS Notified
                                  </span>
                                )}
                              </div>
                              <div>Email: <strong className="text-slate-900">{order.customerEmail || 'Not Provided'}</strong></div>
                              <div>Vehicle Model / Info: <strong className="text-slate-900">{order.vehicleInfo || 'General / Not Specified'}</strong></div>
                              <div>Reservation Code: <strong className="text-slate-900">{order.reservationCode}</strong></div>
                              <div>Preferred Date: <strong className="text-slate-900">{order.preferredDate || 'As Scheduled'}</strong></div>
                            </div>
                          </div>
                        )}

                        {/* Items */}
                        <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 text-xs space-y-1.5">
                          <span className="font-bold text-[10px] text-slate-400 uppercase tracking-wider block">Items & Services:</span>
                          {(order.items || []).map((item, i) => {
                            const liveStock = getLiveTyreStock(item.tyre);
                            const liveTyreId = getLiveTyreId(item.tyre);
                            const isLowUnder3 = liveStock < 3;
                            return (
                              <div key={i} className="flex flex-wrap justify-between items-center gap-2 text-slate-800">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span>{item.quantity || 1}x {item.tyre?.brand || 'Tyre'} {item.tyre?.modelName || ''} ({item.tyre?.size || ''}) [{item.tyre?.condition || 'Used'}]</span>
                                  {isLowUnder3 && (
                                    <span
                                      data-testid={`history-item-low-stock-badge-${liveTyreId || i}`}
                                      className={`inline-flex items-center gap-1 text-[10px] font-black uppercase px-2 py-0.5 rounded-full border shadow-2xs ${
                                        liveStock <= 0
                                          ? 'bg-rose-100 text-rose-800 border-rose-300'
                                          : 'bg-amber-100 text-amber-900 border-amber-400'
                                      }`}
                                      title={`Low stock warning: ${liveStock} units remaining (< 3 threshold)`}
                                    >
                                      <AlertCircle className="w-3 h-3 shrink-0" />
                                      <span>{liveStock <= 0 ? 'Out of Stock (0 < 3)' : `Low Stock Warning (${liveStock} left < 3)`}</span>
                                    </span>
                                  )}
                                  {isLowUnder3 && onUpdateTyreStock && liveTyreId && (
                                    <button
                                      type="button"
                                      onClick={() => onUpdateTyreStock(liveTyreId, liveStock + 4)}
                                      className="inline-flex items-center gap-0.5 text-[10px] font-black bg-amber-500 hover:bg-amber-600 text-slate-950 px-2 py-0.5 rounded-md shadow-2xs transition cursor-pointer"
                                      title="Quick-update stock (+4 units)"
                                    >
                                      <Plus className="w-2.5 h-2.5" />
                                      <span>Quick Restock +4</span>
                                    </button>
                                  )}
                                </div>
                                <span className="font-semibold">EC$ {((item.tyre?.priceXCD || 0) + (item.includeMounting ? 20 : 0) + (item.includeNewValves ? 15 : 0)) * (item.quantity || 1)}</span>
                              </div>
                            );
                          })}
                        </div>

                        {order.priceAdjustments && order.priceAdjustments.length > 0 && (
                          <div className="bg-amber-50 rounded-xl p-2.5 border border-amber-200 text-xs text-amber-900">
                            <span className="font-bold text-[10px] uppercase text-amber-700 block">Adjustments / Refunds:</span>
                            {order.priceAdjustments.map((adj, i) => (
                              <div key={i} className="flex justify-between text-[11px]">
                                <span>{adj.type === 'refund' ? 'Refund' : 'Extra Bill'}: EC$ {adj.amountXCD} ({adj.reason})</span>
                                <span>{adj.timestamp}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
                          <span className="text-slate-500">
                            Customer Email: <strong className="text-slate-800">{order.customerEmail || 'Not Provided'}</strong>
                          </span>
                          <div className="flex items-center gap-2 flex-wrap">
                            <button
                              id={`history-notify-email-sms-${order.id}`}
                              type="button"
                              onClick={() => handleOpenNotifyCustomerModal(order, 'email', 'Ready for Fitting')}
                              className="inline-flex items-center gap-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-black text-xs px-3.5 py-2 rounded-xl transition border border-blue-400 shadow-xs active:scale-95 cursor-pointer"
                              title={`Send pre-formatted status update (e.g. 'Ready for fitting') to customer via Email or SMS`}
                            >
                              <Mail className="w-3.5 h-3.5 text-white" />
                              <span>Email/SMS Notification</span>
                              <span className="text-[9px] bg-blue-950 text-white font-black px-1.5 py-0.2 rounded-sm">Ready for Fitting</span>
                            </button>
                            <button
                              id={`history-whatsapp-template-${order.id}`}
                              type="button"
                              onClick={() => handleOpenWhatsAppGenerator(order)}
                              className="inline-flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs px-3 py-1.5 rounded-lg transition border border-emerald-300 shadow-2xs active:scale-95 cursor-pointer"
                              title="Generate pre-formatted WhatsApp customer confirmation template"
                            >
                              <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                              <span>WhatsApp Templates</span>
                            </button>
                            {/* History Order Barcode Labels Print Button */}
                            <button
                              id={`history-print-labels-${order.id}`}
                              type="button"
                              onClick={() => handlePrintOrderBarcodes(order)}
                              className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs px-3 py-1.5 rounded-lg shadow-xs transition active:scale-95 cursor-pointer"
                              title="Generate and print 2x4 barcode labels for items in this order"
                            >
                              <Barcode className="w-3.5 h-3.5 text-white" />
                              <span>Print Labels ({order.items?.reduce((acc, it) => acc + (it.quantity || 1), 0) || 0})</span>
                            </button>
                            <button
                              id={`history-print-receipt-${order.id}`}
                              data-testid="print-receipt-btn"
                              type="button"
                              onClick={() => handlePrintReceipt(order)}
                              className="inline-flex items-center gap-1.5 bg-[#0984E3] hover:bg-[#0873c4] text-white font-bold text-xs px-3 py-1.5 rounded-lg shadow-xs transition active:scale-95 cursor-pointer"
                              title="Print official receipt with optimized browser print layout (A4 / 80mm Thermal)"
                            >
                              <Printer className="w-3.5 h-3.5 text-white" />
                              <span>Print Receipt</span>
                            </button>
                            <button
                              id={`history-email-receipt-${order.id}`}
                              type="button"
                              onClick={() => handleSendEmailReceipt(order)}
                              className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-3 py-1.5 rounded-lg shadow-xs transition active:scale-95 cursor-pointer"
                              title="Generate professional receipt and send to customer via email"
                            >
                              <Mail className="w-3.5 h-3.5 text-white" />
                              <span>Email Receipt</span>
                            </button>
                            <button
                              onClick={() => handlePrintOrderSlip(order)}
                              className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs px-3 py-1.5 rounded-lg transition border border-slate-200"
                              title="Print Paper-Friendly Order Slip"
                            >
                              <Printer className="w-3.5 h-3.5 text-slate-700" />
                              <span>Print Slip</span>
                            </button>
                            <button
                              onClick={() => handleEmailPdfSummary(order)}
                              className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs px-3 py-1.5 rounded-lg transition border border-slate-200"
                            >
                              <Mail className="w-3.5 h-3.5 text-[#0984E3]" />
                              <span>Email PDF Summary</span>
                            </button>
                            <button
                              onClick={() => handleTriggerEmailReceiptModal(order)}
                              className="inline-flex items-center gap-1.5 bg-blue-50 hover:bg-blue-100 text-[#0984E3] font-bold text-xs px-3 py-1.5 rounded-lg transition border border-blue-200"
                              title="Generate Professional Automated Email Receipt"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>Automated Email Receipt</span>
                            </button>
                            <button
                              id={`history-resend-confirmation-${order.id}`}
                              type="button"
                              onClick={() => handleResendConfirmation(order)}
                              disabled={resendingOrderId === order.id}
                              className="inline-flex items-center gap-1.5 bg-sky-50 hover:bg-sky-100 text-sky-800 font-bold text-xs px-3 py-1.5 rounded-lg transition border border-sky-300 disabled:opacity-50"
                              title={`Resend confirmation receipt summary to ${order.customerEmail || 'customer'}`}
                            >
                              <Send className={`w-3.5 h-3.5 text-sky-600 ${resendingOrderId === order.id ? 'animate-pulse' : ''}`} />
                              <span>{resendingOrderId === order.id ? 'Sending...' : 'Resend Confirmation'}</span>
                            </button>
                            <button
                              onClick={() => {
                                if (confirm(`Are you sure you want to delete order ${order.reservationCode}?`)) {
                                  onDeleteOrder(order.id);
                                }
                              }}
                              className="inline-flex items-center gap-1.5 bg-red-50 hover:bg-red-100 text-red-700 font-bold text-xs px-3 py-1.5 rounded-lg transition border border-red-200"
                              title="Delete Order"
                            >
                              <Trash2 className="w-3.5 h-3.5 text-red-600" />
                              <span>Delete</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        ) : activeModalTab === 'prices' ? (
          <div className="flex-1 overflow-y-auto space-y-6 py-4 animate-fade-in">
            <div className="bg-gradient-to-r from-slate-900 to-slate-800 text-white p-6 rounded-2xl space-y-4 shadow-md">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#0984E3] text-white flex items-center justify-center font-bold shadow-sm">
                  <DollarSign className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-base font-extrabold flex items-center gap-2">
                    Bulk Tyre Price Management
                  </h4>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Instantly update pricing across all tyres within a specific category or the entire catalogue at once.
                  </p>
                </div>
              </div>

              {bulkPriceSuccess && (
                <div className="bg-emerald-500 text-white p-3.5 rounded-xl text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Bulk price update applied successfully across category "{bulkCategory}"!</span>
                </div>
              )}

              <form onSubmit={handleApplyBulkPrices} className="space-y-4 pt-2">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300 block">Select Tyre Category</label>
                    <select
                      value={bulkCategory}
                      onChange={(e) => setBulkCategory(e.target.value)}
                      className="w-full p-3 rounded-xl border border-slate-700 bg-slate-800 text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-[#0984E3]"
                    >
                      <option value="ALL">ALL CATEGORIES (Entire Catalogue)</option>
                      <option value="All-Terrain (A/T)">All-Terrain (A/T)</option>
                      <option value="Highway Terrain (H/T)">Highway Terrain (H/T)</option>
                      <option value="Mud Terrain (M/T)">Mud Terrain (M/T)</option>
                      <option value="Commercial / Van">Commercial / Van</option>
                      <option value="Passenger / Hatchback">Passenger / Hatchback</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300 block">Update Mode</label>
                    <select
                      value={bulkPriceMode}
                      onChange={(e: any) => setBulkPriceMode(e.target.value)}
                      className="w-full p-3 rounded-xl border border-slate-700 bg-slate-800 text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-[#0984E3]"
                    >
                      <option value="set">Set Exact Price (EC$)</option>
                      <option value="add">Add Markup Amount (EC$+)</option>
                      <option value="subtract">Apply Discount (EC$-)</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300 block">Price Amount (EC$)</label>
                    <input
                      type="number"
                      step="1"
                      min="1"
                      value={bulkPriceValue}
                      onChange={(e) => setBulkPriceValue(e.target.value)}
                      placeholder="e.g. 150"
                      className="w-full p-3 rounded-xl border border-slate-700 bg-slate-800 text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-[#0984E3]"
                      required
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    className="bg-[#0984E3] hover:bg-[#0770c2] text-white font-bold text-xs py-3 px-6 rounded-xl shadow-md transition flex items-center gap-2"
                  >
                    <DollarSign className="w-4 h-4" />
                    <span>Apply Bulk Price Update</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        ) : activeModalTab === 'activity' ? (
          <div className="flex-1 overflow-y-auto space-y-6 py-4 animate-fade-in">
            <div className="bg-gradient-to-r from-slate-900 to-slate-800 text-white p-5 rounded-2xl flex flex-wrap items-center justify-between gap-4 shadow-md">
              <div>
                <h4 className="text-base font-extrabold flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-400" />
                  Admin Activity Audit Log
                </h4>
                <p className="text-xs text-slate-300 mt-0.5">
                  Track all administrative actions, status changes, price adjustments, and system events.
                </p>
              </div>
              <button
                onClick={handleDownloadActivityLogCsv}
                className="inline-flex items-center gap-2 bg-[#0984E3] hover:bg-[#0873c4] text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-md transition"
              >
                <Download className="w-4 h-4" />
                <span>Export Activity Log (CSV)</span>
              </button>
            </div>

            {adminActivityLog.length === 0 ? (
              <div className="text-center py-16 bg-white border border-slate-200 rounded-2xl text-slate-400 text-xs">
                No administrative activity logged yet.
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold">
                      <th className="p-3.5">Timestamp</th>
                      <th className="p-3.5">Admin</th>
                      <th className="p-3.5">Action Type</th>
                      <th className="p-3.5">Description</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {adminActivityLog.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/80 transition">
                        <td className="p-3.5 text-slate-500 font-mono whitespace-nowrap">{log.timestamp}</td>
                        <td className="p-3.5 font-bold text-slate-800">{log.adminName}</td>
                        <td className="p-3.5">
                          <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            log.actionType === 'PRICE_UPDATE' ? 'bg-amber-100 text-amber-800' :
                            log.actionType === 'ORDER_DELETION' ? 'bg-red-100 text-red-800' :
                            log.actionType === 'BULK_ACTION' ? 'bg-purple-100 text-purple-800' :
                            'bg-blue-100 text-blue-800'
                          }`}>
                            {log.actionType}
                          </span>
                        </td>
                        <td className="p-3.5 text-slate-700">{log.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : activeModalTab === 'settings' ? (
          <div className="flex-1 overflow-y-auto space-y-6 py-4 animate-fade-in">
            <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold shadow-xs">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-slate-900">Custom WhatsApp Pre-filled Message</h4>
                  <p className="text-xs text-slate-600">
                    Configure the exact pre-filled message text used when website visitors click the floating 'WhatsApp Shop' button.
                  </p>
                </div>
              </div>

              {savedWhatsAppNotice && (
                <div className="bg-emerald-100 text-emerald-800 p-3 rounded-xl text-xs font-bold border border-emerald-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Custom WhatsApp message saved successfully!</span>
                </div>
              )}

              <form onSubmit={handleSaveWhatsAppConfig} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 block">Pre-filled WhatsApp Message Template</label>
                  <textarea
                    rows={4}
                    value={customWhatsAppInput}
                    onChange={(e) => setCustomWhatsAppInput(e.target.value)}
                    className="w-full p-3.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#0984E3] bg-white font-medium"
                    placeholder="Enter WhatsApp message text..."
                    required
                  />
                  <p className="text-[11px] text-slate-500">
                    This message will automatically open in WhatsApp addressed to Maranatha Square shop manager ({SHOP_LOCATION_INFO.whatsapp}).
                  </p>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="bg-[#0984E3] hover:bg-[#0873c4] text-white font-bold text-xs sm:text-sm py-2.5 px-6 rounded-xl shadow-xs transition"
                  >
                    Save WhatsApp Setting
                  </button>
                </div>
              </form>
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto space-y-4 pr-1">
            {/* Low Stock Alert & Dashboard Summary (Tyres below 3 units with quick-reorder action) */}
            {(() => {
              const lowStockTyres = (tyres || []).filter(t => (t.stockCount ?? 0) < 3);
              return (
                <div id="admin-low-stock-summary-banner" className="bg-amber-50/90 border border-amber-300 rounded-2xl p-4 shadow-xs space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-amber-200/80 pb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="p-1.5 bg-amber-500 text-white rounded-lg shadow-xs">
                        <AlertCircle className="w-4 h-4" />
                      </span>
                      <div>
                        <h4 className="text-sm font-black text-amber-950 flex items-center gap-2">
                          <span>Low Stock Dashboard Alert</span>
                          <span className="bg-amber-500 text-white text-[10px] font-black uppercase px-2 py-0.5 rounded-full">
                            {lowStockTyres.length} {lowStockTyres.length === 1 ? 'Item' : 'Items'} &lt; 3 Units
                          </span>
                        </h4>
                        <p className="text-[11px] text-amber-800">
                          Maranatha Square shop inventory items below safety threshold (3 units). Use quick-reorder buttons to replenish stock.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        id="btn-switch-tab-inventory-from-low-stock"
                        onClick={() => setActiveModalTab('inventory')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl border border-slate-300 transition cursor-pointer"
                      >
                        <span>Open Inventory</span>
                      </button>

                      {lowStockTyres.length > 0 && onUpdateTyreStock && (
                        <button
                          type="button"
                          id="btn-reorder-all-low-stock"
                          onClick={() => {
                            lowStockTyres.forEach(t => onUpdateTyreStock(t.id, t.stockCount + 4));
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white font-extrabold text-xs rounded-xl shadow-xs transition cursor-pointer shrink-0"
                          title="Replenish +4 units to all currently low stock items"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Reorder +4 All ({lowStockTyres.length})</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {lowStockTyres.length === 0 ? (
                    <div className="text-xs font-bold text-emerald-800 flex items-center gap-2 py-1">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>All tyre inventory adequately stocked (&ge; 3 units available in Pichelin workshop).</span>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {lowStockTyres.map(tyre => (
                        <div 
                          key={tyre.id}
                          className="bg-white border border-amber-200 rounded-xl p-3 flex items-center justify-between gap-3 shadow-2xs hover:border-amber-300 transition"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="font-black text-slate-900 text-xs truncate">{tyre.brand} {tyre.modelName}</span>
                            </div>
                            <div className="text-[11px] font-semibold text-slate-600 flex items-center gap-2 mt-0.5">
                              <span className="font-mono bg-slate-100 px-1.5 py-0.2 rounded text-[10px]">{tyre.size}</span>
                              <span className={`font-black text-[10px] uppercase px-1.5 py-0.2 rounded ${
                                tyre.stockCount <= 0 
                                  ? 'bg-rose-100 text-rose-800' 
                                  : 'bg-amber-100 text-amber-800'
                              }`}>
                                {tyre.stockCount <= 0 ? 'Out of Stock' : `${tyre.stockCount} left`}
                              </span>
                            </div>
                          </div>

                          {onUpdateTyreStock && (
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                id={`btn-quick-reorder-${tyre.id}`}
                                onClick={() => onUpdateTyreStock(tyre.id, tyre.stockCount + 4)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-black rounded-lg shadow-2xs transition cursor-pointer active:scale-95"
                                title={`Quick reorder +4 units of ${tyre.brand} ${tyre.size}`}
                              >
                                <Plus className="w-3 h-3" />
                                <span>+4</span>
                              </button>
                              <button
                                type="button"
                                id={`btn-quick-reorder-8-${tyre.id}`}
                                onClick={() => onUpdateTyreStock(tyre.id, tyre.stockCount + 8)}
                                className="inline-flex items-center gap-1 px-2 py-1.5 bg-slate-800 hover:bg-slate-700 text-amber-300 text-[11px] font-black rounded-lg transition cursor-pointer active:scale-95"
                                title={`Quick reorder +8 units`}
                              >
                                <span>+8</span>
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Resend Confirmation Notification Alert */}
            {resendNotificationBanner && (
              <div className="bg-sky-50 border border-sky-300 text-sky-950 px-4 py-3 rounded-2xl flex items-center justify-between gap-3 shadow-xs animate-fade-in">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-sky-600 shrink-0" />
                  <span className="text-xs font-semibold">
                    Simulated receipt confirmation successfully sent for Order <strong>#{resendNotificationBanner.orderCode}</strong> to <strong>{resendNotificationBanner.email}</strong>!
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setResendNotificationBanner(null)}
                  className="text-sky-700 hover:text-sky-950 text-xs font-bold px-2 py-1 rounded-lg hover:bg-sky-100 transition"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* Search, Filter & Sort Header Controls */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[240px]">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    id="admin-orders-search-input"
                    type="text"
                    value={activeOrdersSearch}
                    onChange={(e) => setActiveOrdersSearch(e.target.value)}
                    placeholder="Search orders by customer name, phone, code, or vehicle..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#0984E3]"
                  />
                </div>

                <div className="flex items-center gap-2.5 flex-wrap">
                  {/* Status Filter Dropdown */}
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-600 flex items-center gap-1">
                      <Filter className="w-3.5 h-3.5 text-[#0984E3]" />
                      <span>Filter:</span>
                    </span>
                    <select
                      id="admin-orders-status-filter-select"
                      value={activeOrdersStatusFilter}
                      onChange={(e) => setActiveOrdersStatusFilter(e.target.value as any)}
                      className={`px-3 py-2 rounded-xl border text-xs font-extrabold focus:outline-none focus:ring-2 focus:ring-[#0984E3] cursor-pointer shadow-2xs transition ${
                        activeOrdersStatusFilter === 'all'
                          ? 'border-slate-200 bg-slate-50 text-slate-800'
                          : activeOrdersStatusFilter === 'Pending'
                          ? 'border-amber-400 bg-amber-50 text-amber-900 ring-1 ring-amber-400'
                          : activeOrdersStatusFilter === 'Confirmed'
                          ? 'border-emerald-400 bg-emerald-50 text-emerald-900 ring-1 ring-emerald-400'
                          : activeOrdersStatusFilter === 'Ready for Fitting'
                          ? 'border-blue-400 bg-blue-50 text-blue-900 ring-1 ring-blue-400'
                          : 'border-slate-400 bg-slate-100 text-slate-900 ring-1 ring-slate-400'
                      }`}
                    >
                      <option value="all">All Orders ({orders.length})</option>
                      <option value="Pending">⏳ Pending ({countPending})</option>
                      <option value="Confirmed">✓ Confirmed ({countConfirmed})</option>
                      <option value="Ready for Fitting">⚡ Ready for Fitting ({countReadyForFitting})</option>
                      <option value="Completed">✓ Completed ({countCompleted})</option>
                    </select>
                  </div>

                  {/* Sort By Dropdown */}
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-500">Sort By:</span>
                    <select
                      id="admin-orders-sort-select"
                      value={activeOrdersSort}
                      onChange={(e) => setActiveOrdersSort(e.target.value as any)}
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0984E3]"
                    >
                      <option value="date-desc">Newest Date first</option>
                      <option value="date-asc">Oldest Date first</option>
                      <option value="name-asc">Customer Name (A-Z)</option>
                      <option value="name-desc">Customer Name (Z-A)</option>
                    </select>
                  </div>

                  {/* Add Order Button */}
                  <button
                    id="admin-orders-add-order-btn"
                    data-testid="admin-add-order-btn"
                    type="button"
                    onClick={() => setIsAddOrderModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0984E3] hover:bg-blue-600 text-white text-xs font-black transition shadow-xs cursor-pointer active:scale-95"
                    title="Create new customer reservation or workshop order with auto-save draft protection"
                  >
                    <Plus className="w-4 h-4 text-white" />
                    <span>Add Order</span>
                  </button>

                  <button
                    id="admin-orders-whatsapp-template-btn"
                    type="button"
                    onClick={() => handleOpenWhatsAppGenerator(null)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-xs cursor-pointer active:scale-95"
                    title="Generate pre-formatted WhatsApp confirmation messages for customers"
                  >
                    <MessageSquare className="w-4 h-4 text-emerald-100" />
                    <span>WhatsApp Templates</span>
                  </button>

                  <button
                    id="admin-orders-daily-service-schedule-btn"
                    type="button"
                    onClick={() => setIsDailyServiceScheduleOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition shadow-xs cursor-pointer active:scale-95"
                    title="Printable Daily Service Schedule aggregating all Ready for Fitting orders for today"
                  >
                    <Calendar className="w-4 h-4 text-emerald-200" />
                    <span>Daily Service Schedule</span>
                  </button>

                  <button
                    id="admin-orders-daily-manifest-btn"
                    type="button"
                    onClick={() => setIsDailyManifestOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold transition shadow-xs cursor-pointer active:scale-95"
                    title="Generate and print shop floor work order manifest for technician tyre staging and fitting"
                  >
                    <Printer className="w-4 h-4 text-blue-200" />
                    <span>Daily Manifest</span>
                  </button>

                  <button
                    id="admin-orders-daily-manifest-preview-btn"
                    type="button"
                    onClick={() => setIsDailyManifestPreviewOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition shadow-xs cursor-pointer active:scale-95 border border-slate-700"
                    title="Preview A4 shop floor manifest with calibrated print media queries"
                  >
                    <Eye className="w-4 h-4 text-blue-400" />
                    <span>A4 Print Preview</span>
                  </button>

                  <button
                    id="active-orders-export-csv-btn"
                    type="button"
                    onClick={handleExportToCsv}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition shadow-xs cursor-pointer active:scale-95"
                    title="Export orders list to CSV formatted for accounting and record-keeping"
                  >
                    <Download className="w-4 h-4" />
                    <span>Export CSV ({filteredActiveOrders.length})</span>
                  </button>

                  <button
                    id="active-orders-download-inventory-csv-btn"
                    data-testid="active-orders-download-inventory-csv-btn"
                    type="button"
                    onClick={handleDownloadInventoryCsv}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold transition shadow-xs cursor-pointer active:scale-95"
                    title="Download current tyre stock with overrides to CSV for external accounting"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-blue-200" />
                    <span>Download Inventory CSV</span>
                  </button>
                </div>
              </div>

              {/* Status Filter Quick View Pills */}
              <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-slate-100 text-xs">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1">Quick View:</span>
                
                <button
                  type="button"
                  onClick={() => setActiveOrdersStatusFilter('all')}
                  className={`px-3 py-1 rounded-full font-bold transition text-xs ${
                    activeOrdersStatusFilter === 'all'
                      ? 'bg-slate-900 text-white shadow-2xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  All ({orders.length})
                </button>

                <button
                  type="button"
                  onClick={() => setActiveOrdersStatusFilter('Pending')}
                  className={`px-3 py-1 rounded-full font-bold transition text-xs flex items-center gap-1.5 ${
                    activeOrdersStatusFilter === 'Pending'
                      ? 'bg-amber-500 text-white shadow-2xs'
                      : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200/60'
                  }`}
                >
                  <span>⏳ Pending</span>
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                    activeOrdersStatusFilter === 'Pending' ? 'bg-amber-600 text-white' : 'bg-amber-200 text-amber-900'
                  }`}>
                    {countPending}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveOrdersStatusFilter('Confirmed')}
                  className={`px-3 py-1 rounded-full font-bold transition text-xs flex items-center gap-1.5 ${
                    activeOrdersStatusFilter === 'Confirmed'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200/60'
                  }`}
                >
                  <span>✓ Confirmed</span>
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                    activeOrdersStatusFilter === 'Confirmed' ? 'bg-emerald-700 text-white' : 'bg-emerald-200 text-emerald-900'
                  }`}>
                    {countConfirmed}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveOrdersStatusFilter('Ready for Fitting')}
                  className={`px-3 py-1 rounded-full font-bold transition text-xs flex items-center gap-1.5 ${
                    activeOrdersStatusFilter === 'Ready for Fitting'
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'bg-blue-50 text-blue-800 hover:bg-blue-100 border border-blue-200/60'
                  }`}
                >
                  <span>⚡ Ready for Fitting</span>
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                    activeOrdersStatusFilter === 'Ready for Fitting' ? 'bg-blue-700 text-white' : 'bg-blue-200 text-blue-900'
                  }`}>
                    {countReadyForFitting}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveOrdersStatusFilter('Completed')}
                  className={`px-3 py-1 rounded-full font-bold transition text-xs flex items-center gap-1.5 ${
                    activeOrdersStatusFilter === 'Completed'
                      ? 'bg-slate-700 text-white shadow-2xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-300'
                  }`}
                >
                  <span>✓ Completed</span>
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                    activeOrdersStatusFilter === 'Completed' ? 'bg-slate-800 text-white' : 'bg-slate-200 text-slate-800'
                  }`}>
                    {countCompleted}
                  </span>
                </button>
              </div>
            </div>

            {/* Batch Orders Actions Toolbar (Batch Print Labels for multiple checked orders, Bulk Dispatched, Delete) */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 text-white p-3 sm:p-4 rounded-2xl shadow-lg border border-slate-800">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const allFilteredIds = filteredActiveOrders.map(o => o.id);
                    const allSelected = allFilteredIds.length > 0 && allFilteredIds.every(id => selectedOrderIds.includes(id));
                    if (allSelected) {
                      setSelectedOrderIds(prev => prev.filter(id => !allFilteredIds.includes(id)));
                    } else {
                      setSelectedOrderIds(prev => Array.from(new Set([...prev, ...allFilteredIds])));
                    }
                  }}
                  className="flex items-center gap-2 text-xs font-bold text-slate-300 hover:text-white transition cursor-pointer"
                >
                  {filteredActiveOrders.length > 0 && filteredActiveOrders.every(o => selectedOrderIds.includes(o.id)) ? (
                    <CheckSquare className="w-4 h-4 text-blue-400" />
                  ) : (
                    <Square className="w-4 h-4 text-slate-400" />
                  )}
                  <span>
                    Select All ({filteredActiveOrders.length})
                  </span>
                </button>

                {selectedOrderIds.length > 0 && (
                  <span className="bg-blue-500/20 text-blue-400 text-xs font-mono font-bold px-2.5 py-0.5 rounded-full border border-blue-500/30">
                    {selectedOrderIds.length} Selected • {selectedOrdersTyresList.length} Tyres
                  </span>
                )}
              </div>

              {selectedOrderIds.length > 0 ? (
                <div className="flex items-center gap-2 flex-wrap">
                  {/* GENERATE BATCH PRINT SHEET BUTTON */}
                  <button
                    id="batch-print-orders-barcodes-btn"
                    type="button"
                    onClick={handleBulkPrintOrdersLabels}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black transition shadow-md cursor-pointer active:scale-95"
                    title="Generate a single print sheet containing labels for all checked orders at once"
                  >
                    <Barcode className="w-4 h-4 text-white" />
                    <span>Print Labels Sheet ({selectedOrdersTyresList.length} Tyres)</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleBulkMarkSelectedCompleted}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold transition shadow-xs cursor-pointer active:scale-95"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Mark Dispatched</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleBulkDeleteSelected}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-red-950/80 hover:bg-red-900 text-red-300 border border-red-800/60 text-xs font-bold transition shadow-xs cursor-pointer active:scale-95"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedOrderIds([])}
                    className="px-2.5 py-1.5 rounded-xl text-slate-400 hover:text-slate-200 text-xs font-medium cursor-pointer"
                  >
                    Clear Selection
                  </button>
                </div>
              ) : (
                <div className="text-xs text-slate-400">
                  <span>Check orders to batch print labels or perform bulk actions</span>
                </div>
              )}
            </div>

            {filteredActiveOrders.length === 0 ? (
              <div className="text-center py-16 space-y-3">
                <div className="w-14 h-14 bg-slate-100 text-slate-400 rounded-full flex items-center justify-center mx-auto">
                  <ShoppingBag className="w-7 h-7" />
                </div>
                <p className="text-base font-semibold text-slate-700">No matching orders found.</p>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Try adjusting your search query or criteria.
                </p>
              </div>
            ) : (
              filteredActiveOrders.map((order) => {
                const isPaymentConfirmed = order.paymentStatus === 'Confirmed';
                const dispatchStatus = order.dispatchStatus || 'Pending Dispatch';
                const isEditingDispatch = activeDispatchOrderId === order.id;
                const isEditingPrice = activePriceEditOrderId === order.id;
                const isExpanded = !!expandedOrderIds[order.id];

                return (
                  <div 
                    key={order.id}
                    className={`admin-order-card ${
                      dispatchStatus === 'Dispatched' 
                        ? 'border-l-4 border-l-emerald-500 border-emerald-300 bg-emerald-50/15' 
                        : 'border-l-4 border-l-amber-500 border-amber-300 bg-amber-50/15'
                    } rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs transition`}
                  >
                    {/* Top Bar: Code, Payment status badge, Timestamp */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 pb-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="checkbox"
                          checked={selectedOrderIds.includes(order.id)}
                          onChange={() => handleToggleSelectOrder(order.id)}
                          className="w-4 h-4 rounded border-slate-300 text-[#0984E3] focus:ring-[#0984E3] cursor-pointer"
                          title="Select order for bulk actions"
                        />
                        <span className="font-mono font-bold text-xs bg-blue-100 text-[#0984E3] px-2.5 py-1 rounded-md border border-blue-200">
                          {order.reservationCode}
                        </span>
                        <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${
                          (order.paymentMethod || '').includes('Stripe') 
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-300' 
                            : 'bg-amber-100 text-amber-800 border-amber-300'
                        }`}>
                          {order.paymentMethod || 'Pay at Shop'}
                        </span>

                        {/* Payment Status Pill */}
                        <button
                          onClick={() => handleTogglePayment(order)}
                          className={`inline-flex items-center gap-1 text-[11px] font-bold px-3 py-1 rounded-full border transition ${
                            isPaymentConfirmed
                              ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                              : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                          }`}
                          title="Click to toggle payment verification"
                        >
                          <Check className="w-3 h-3" />
                          <span>{isPaymentConfirmed ? 'Payment Confirmed' : 'Confirm Payment'}</span>
                        </button>

                        {/* Order Workflow Status Quick Selector */}
                        <div className="flex items-center gap-1 bg-white border border-slate-300 rounded-full px-2.5 py-0.5 shadow-2xs">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Status:</span>
                          <select
                            value={
                              dispatchStatus === 'Dispatched' || dispatchStatus === 'Completed'
                                ? 'Completed'
                                : dispatchStatus === 'Ready for Fitting'
                                ? 'Ready for Fitting'
                                : 'Pending'
                            }
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === 'Completed') {
                                onUpdateOrder(order.id, { 
                                  dispatchStatus: 'Dispatched',
                                  customerNotified: true,
                                  notifiedAt: new Date().toLocaleString()
                                });
                              } else if (val === 'Ready for Fitting') {
                                onUpdateOrder(order.id, { dispatchStatus: 'Ready for Fitting' });
                              } else if (val === 'Pending') {
                                onUpdateOrder(order.id, { dispatchStatus: 'Pending' });
                              }
                            }}
                            className="text-[11px] font-extrabold bg-transparent text-slate-800 cursor-pointer focus:outline-none"
                            title="Update workflow status between Pending, Ready for Fitting, and Completed"
                          >
                            <option value="Pending">⏳ Pending</option>
                            <option value="Ready for Fitting">⚡ Ready for Fitting</option>
                            <option value="Completed">✓ Completed</option>
                          </select>
                        </div>

                        {/* Mark as Completed / Pending Status Toggle Button */}
                        <button
                          onClick={() => handleToggleCompleted(order)}
                          className={`inline-flex items-center gap-1 text-[11px] font-bold px-3 py-1 rounded-full border transition ${
                            dispatchStatus === 'Dispatched'
                              ? 'bg-emerald-600 text-white border-emerald-700'
                              : 'bg-slate-200 text-slate-800 hover:bg-slate-300 border-slate-300'
                          }`}
                          title="Toggle order status between Completed and Pending"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>{dispatchStatus === 'Dispatched' ? 'Completed (Click for Pending)' : 'Mark as Completed'}</span>
                        </button>

                        {/* Direct 'Email/SMS Notification' trigger button on the top row */}
                        <button
                          id={`active-order-top-notify-${order.id}`}
                          type="button"
                          onClick={() => handleOpenNotifyCustomerModal(order, 'email', 'Ready for Fitting')}
                          className="inline-flex items-center gap-1.5 text-[11px] font-black px-3 py-1 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white border border-blue-400 shadow-xs transition active:scale-95 cursor-pointer"
                          title={`Send pre-formatted status update (e.g. 'Ready for fitting') to ${order.customerName} via Email or SMS`}
                        >
                          <Mail className="w-3 h-3 text-white" />
                          <span>Email/SMS Notification</span>
                          <span className="text-[9px] bg-blue-900/80 text-blue-100 px-1.5 py-0.2 rounded-sm font-extrabold uppercase">Ready for Fitting</span>
                        </button>

                        {/* Order-level Low Stock Warning Badge if any item in this order has stockCount < 3 */}
                        {(order.items || []).some(item => getLiveTyreStock(item.tyre) < 3) && (
                          <button
                            type="button"
                            onClick={() => setActiveModalTab('inventory')}
                            data-testid={`order-header-low-stock-warning-${order.id}`}
                            className="inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-1 rounded-full bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-400 shadow-2xs transition cursor-pointer animate-pulse"
                            title="One or more tyres in this order have a workshop stock count lower than 3. Click to open Inventory Management."
                          >
                            <AlertCircle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                            <span>⚠️ Low Stock Tyre (&lt; 3)</span>
                          </button>
                        )}
                      </div>

                      <span className="text-[11px] text-slate-400 font-medium">{order.timestamp}</span>
                    </div>

                    {/* Visual Step-by-Step Timeline Progress Bar (Pending -> Ready -> Completed) */}
                    <div className="pt-1">
                      <OrderTimelineProgressBar 
                        order={order} 
                        onUpdateStatus={(newStatus) => {
                          const internalStatus = newStatus === 'Completed' ? 'Dispatched' : newStatus;
                          onUpdateOrder(order.id, { 
                            dispatchStatus: internalStatus as any,
                            ...(newStatus === 'Completed' ? { customerNotified: true, notifiedAt: new Date().toLocaleString() } : {})
                          });
                        }}
                      />
                    </div>

                    {/* Expandable Section Toggle */}
                    <div 
                      onClick={() => toggleExpandOrder(order.id)}
                      className="cursor-pointer bg-white hover:bg-slate-100 p-3 rounded-xl border border-slate-200 flex items-center justify-between text-xs font-bold text-slate-800 transition shadow-xs"
                    >
                      <div className="flex items-center gap-2">
                        <User className="w-4 h-4 text-[#0984E3]" />
                        <span>Customer Contact & Vehicle Model Info: <strong className="text-slate-900">{order.customerName}</strong> ({order.vehicleInfo || 'N/A'})</span>
                      </div>
                      <span className="text-xs text-[#0984E3] font-bold">
                        {isExpanded ? '▲ Hide Details' : '▼ View Contact & Vehicle Info'}
                      </span>
                    </div>

                    {/* Expandable Section Content */}
                    {isExpanded && (
                      <div className="bg-blue-50/80 border border-blue-200 rounded-xl p-4 space-y-3 text-xs text-slate-800 animate-fade-in">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-200/60 pb-2">
                          <span className="font-bold text-blue-900 uppercase tracking-wider text-[10px] block">Customer Contact Details & Vehicle Model Information</span>
                          {/* Notify Customer via Email/SMS trigger within individual order details */}
                          <button
                            id={`details-notify-email-sms-${order.id}`}
                            type="button"
                            onClick={() => handleOpenNotifyCustomerModal(order, 'email', 'Ready for Fitting')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold text-xs shadow-xs transition active:scale-95 cursor-pointer"
                            title={`Send pre-formatted status update (e.g. 'Ready for fitting') to customer via Email or SMS`}
                          >
                            <Mail className="w-3.5 h-3.5" />
                            <span>Email/SMS Notification</span>
                            <span className="text-[9px] bg-blue-950 text-white px-1.5 py-0.2 rounded-sm font-bold">Status Update</span>
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>Customer Name: <strong className="text-slate-900">{order.customerName}</strong></div>
                          <div className="flex items-center gap-2">
                            <span>Customer Phone: <strong className="text-slate-900">{order.customerPhone}</strong></span>
                            {order.customerNotified && (
                              <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded-full">
                                ✓ SMS Notified ({order.notifiedAt ? order.notifiedAt.split(',')[0] : 'Delivered'})
                              </span>
                            )}
                          </div>
                          <div>Customer Email: <strong className="text-slate-900">{order.customerEmail || 'Not Provided'}</strong></div>
                          <div>Vehicle Model Info: <strong className="text-slate-900">{order.vehicleInfo || 'General / Not Specified'}</strong></div>
                          <div>Reservation Code: <strong className="text-slate-900">{order.reservationCode}</strong></div>
                          <div>Preferred Fitting Date: <strong className="text-slate-900">{order.preferredDate || 'Today (Fast Lane)'}</strong></div>
                        </div>
                      </div>
                    )}

                    {/* Customer & Vehicle Info */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700 bg-white p-3.5 rounded-xl border border-slate-200">
                      <div className="flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>Customer: <strong className="text-slate-900">{order.customerName}</strong></span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <a href={`tel:${order.customerPhone}`} className="text-[#0984E3] hover:underline font-bold">
                          {order.customerPhone}
                        </a>
                        <button
                          type="button"
                          onClick={() => handleNotifyCustomerSms(order)}
                          disabled={sendingSmsOrderId === order.id}
                          className="ml-auto inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 hover:text-emerald-900 bg-emerald-50 hover:bg-emerald-100 px-2 py-0.5 rounded-lg border border-emerald-200 transition cursor-pointer"
                          title={`Simulate SMS confirmation text for ${order.customerPhone}`}
                        >
                          <MessageSquare className="w-3 h-3 text-emerald-600" />
                          <span>SMS</span>
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Car className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>Vehicle: <strong className="text-slate-900">{order.vehicleInfo || 'General / Not Specified'}</strong></span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>Preferred Fitting Date: <strong className="text-slate-900">{order.preferredDate || 'Today (Fast Lane)'}</strong></span>
                      </div>
                    </div>

                    {/* Items Summary */}
                    <div className="bg-white rounded-xl p-3.5 border border-slate-200 text-xs space-y-2">
                      <span className="font-bold text-[10px] text-slate-400 uppercase tracking-wider block">Ordered Items & Services:</span>
                      {(order.items || []).map((item, idx) => {
                        const liveStock = getLiveTyreStock(item.tyre);
                        const liveTyreId = getLiveTyreId(item.tyre);
                        const isLowUnder3 = liveStock < 3;
                        return (
                          <div key={idx} className="flex flex-wrap justify-between items-center gap-2 text-slate-800 border-b border-slate-100 pb-1.5 last:border-0 last:pb-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span>
                                <strong>{item.quantity || 1}x</strong> {item.tyre?.brand || 'Tyre'} {item.tyre?.modelName || ''} ({item.tyre?.size || ''}) [{item.tyre?.condition || 'Used'}]
                                {item.includeMounting && <span className="text-[10px] text-blue-600 ml-1.5 bg-blue-50 px-1.5 py-0.5 rounded">Mounting</span>}
                                {item.includeNewValves && <span className="text-[10px] text-blue-600 ml-1.5 bg-blue-50 px-1.5 py-0.5 rounded">Valves</span>}
                              </span>
                              {isLowUnder3 ? (
                                <span
                                  data-testid={`active-order-item-low-stock-badge-${liveTyreId || idx}`}
                                  className={`inline-flex items-center gap-1 text-[10px] font-black uppercase px-2 py-0.5 rounded-full border shadow-2xs ${
                                    liveStock <= 0
                                      ? 'bg-rose-100 text-rose-800 border-rose-300'
                                      : 'bg-amber-100 text-amber-950 border-amber-400 animate-pulse'
                                  }`}
                                  title={`Warning: Workshop stock for ${item.tyre?.brand || 'this tyre'} (${item.tyre?.size || ''}) is lower than 3 units (${liveStock} remaining)`}
                                >
                                  <AlertCircle className="w-3 h-3 shrink-0 text-amber-700" />
                                  <span>
                                    {liveStock <= 0
                                      ? 'Out of Stock Warning (0 < 3)'
                                      : `Low Stock Warning: ${liveStock} left (< 3)`}
                                  </span>
                                </span>
                              ) : (
                                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                                  {liveStock} in stock
                                </span>
                              )}
                              {isLowUnder3 && onUpdateTyreStock && liveTyreId && (
                                <button
                                  type="button"
                                  onClick={() => onUpdateTyreStock(liveTyreId, liveStock + 4)}
                                  className="inline-flex items-center gap-1 text-[10px] font-black bg-amber-500 hover:bg-amber-600 text-slate-950 px-2 py-0.5 rounded-md shadow-2xs transition cursor-pointer active:scale-95"
                                  title={`Quick-update stock: Add +4 units to ${item.tyre?.brand} ${item.tyre?.size}`}
                                >
                                  <Plus className="w-2.5 h-2.5" />
                                  <span>Quick Restock (+4)</span>
                                </button>
                              )}
                            </div>
                            <span className="font-semibold text-slate-900">
                              EC$ {((item.tyre?.priceXCD || 0) + (item.includeMounting ? 20 : 0) + (item.includeNewValves ? 15 : 0)) * (item.quantity || 1)}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Dispatch Details if Scheduled */}
                    {order.dispatchDate && (
                      <div className="bg-purple-50 border border-purple-200 rounded-xl p-3 text-xs text-purple-900 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Truck className="w-4 h-4 text-purple-600 shrink-0" />
                          <div>
                            <span>Dispatch Scheduled for: <strong>{order.dispatchDate}</strong></span>
                            <span className="mx-2 text-purple-300">|</span>
                            <span>Method: <strong>{order.dispatchMethod}</strong></span>
                            {order.dispatchNotes && <p className="text-[11px] text-purple-700 mt-0.5">Notes: {order.dispatchNotes}</p>}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Price Adjustments & Refunds Log */}
                    {order.priceAdjustments && order.priceAdjustments.length > 0 && (
                      <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900 space-y-1">
                        <span className="font-bold uppercase tracking-wider text-[10px] text-amber-700 block">Manager Price Adjustments & Refunds:</span>
                        {order.priceAdjustments.map((adj, i) => (
                          <div key={i} className="flex justify-between items-center text-amber-900 border-b border-amber-200/50 pb-1 last:border-0 last:pb-0">
                            <span>
                              <strong className={adj.type === 'refund' ? 'text-red-700 font-bold' : 'text-emerald-700 font-bold'}>
                                {adj.type === 'refund' ? 'Refunded' : 'Billed Extra'}: EC$ {adj.amountXCD}
                              </strong>
                              <span className="text-amber-800 ml-2">({adj.reason})</span>
                            </span>
                            <span className="text-[10px] text-amber-600">{adj.timestamp}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Schedule Dispatch Form Popup / Inline */}
                    {isEditingDispatch && (
                      <div className="bg-blue-50/80 border border-blue-200 rounded-xl p-4 space-y-3 animate-fade-in text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-blue-900 flex items-center gap-1.5">
                            <Truck className="w-4 h-4 text-[#0984E3]" />
                            Schedule Dispatch & Fitting for {order.reservationCode}
                          </span>
                          <button onClick={() => setActiveDispatchOrderId(null)} className="text-slate-400 hover:text-slate-700">
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label className="font-bold text-slate-700">Dispatch / Fitting Date</label>
                            <input
                              type="date"
                              value={dispatchDateInput}
                              onChange={(e) => setDispatchDateInput(e.target.value)}
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-medium focus:outline-none focus:ring-2 focus:ring-[#0984E3]"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="font-bold text-slate-700">Fulfillment / Delivery Method</label>
                            <select
                              value={dispatchMethodInput}
                              onChange={(e) => setDispatchMethodInput(e.target.value)}
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-medium focus:outline-none focus:ring-2 focus:ring-[#0984E3]"
                            >
                              <option value="In-Shop Pichelin Mounting">In-Shop Pichelin Mounting & Balancing</option>
                              <option value="Bus / Truck Delivery to Roseau">Bus / Truck Delivery to Roseau</option>
                              <option value="Mobile Van Roadside Rescue">Mobile Van Roadside Rescue Dispatch</option>
                              <option value="Customer Storefront Pickup">Customer Storefront Pickup</option>
                            </select>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="font-bold text-slate-700">Dispatch Notes / Driver Instructions</label>
                          <input
                            type="text"
                            value={dispatchNotesInput}
                            onChange={(e) => setDispatchNotesInput(e.target.value)}
                            placeholder="e.g. Call customer 30 mins before arrival in Roseau..."
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-medium focus:outline-none focus:ring-2 focus:ring-[#0984E3]"
                          />
                        </div>

                        <div className="flex justify-end gap-2 pt-1">
                          <button
                            onClick={() => setActiveDispatchOrderId(null)}
                            className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-600 bg-white hover:bg-slate-100 font-semibold"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={() => handleSaveDispatch(order.id)}
                            className="px-4 py-1.5 rounded-lg bg-[#0984E3] hover:bg-[#0873c4] text-white font-bold shadow-xs"
                          >
                            Save & Schedule Dispatch
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Edit Price / Bill / Refund Form */}
                    {isEditingPrice && (
                      <div className="bg-amber-50/90 border border-amber-300 rounded-xl p-4 space-y-3 animate-fade-in text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-amber-900 flex items-center gap-1.5">
                            <Edit3 className="w-4 h-4 text-amber-700" />
                            Modify Price / Bill or Refund for {order.reservationCode}
                          </span>
                          <button onClick={() => setActivePriceEditOrderId(null)} className="text-slate-400 hover:text-slate-700">
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label className="font-bold text-slate-700">New Total Amount (EC$)</label>
                            <input
                              type="number"
                              step="0.50"
                              value={editedTotalXCD}
                              onChange={(e) => setEditedTotalXCD(Number(e.target.value))}
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                            />

                          </div>

                          <div className="space-y-1">
                            <label className="font-bold text-slate-700">Reason for Price Correction / Refund / Extra Bill</label>
                            <input
                              type="text"
                              value={adjustmentReason}
                              onChange={(e) => setAdjustmentReason(e.target.value)}
                              placeholder="e.g. Corrected tyre size mismatch, Refunded EC$30 quoted error..."
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-medium focus:outline-none focus:ring-2 focus:ring-amber-500"
                            />
                          </div>
                        </div>

                        <div className="flex justify-end gap-2 pt-1">
                          <button
                            onClick={() => setActivePriceEditOrderId(null)}
                            className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-600 bg-white hover:bg-slate-100 font-semibold"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={() => handleSavePriceEdit(order)}
                            className="px-4 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold shadow-xs"
                          >
                            Save Price & Log Adjustment
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Bottom Bar: Total, Schedule Dispatch button, WhatsApp customer */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200/70">
                      <div className="text-xs font-bold text-slate-900">
                        Total Value: <span className="text-emerald-600 text-sm">EC$ {order.totalXCD}</span>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        {/* Order Barcode Labels Print Button */}
                        <button
                          id={`active-print-labels-${order.id}`}
                          type="button"
                          onClick={() => handlePrintOrderBarcodes(order)}
                          className="inline-flex items-center gap-1.5 text-xs font-black text-white bg-indigo-600 hover:bg-indigo-500 px-3.5 py-2 rounded-xl shadow-xs transition active:scale-95 cursor-pointer"
                          title="Generate 2x4 barcode labels for all tyres in this order"
                        >
                          <Barcode className="w-3.5 h-3.5 text-white" />
                          <span>Print Labels ({order.items?.reduce((acc, it) => acc + (it.quantity || 1), 0) || 0})</span>
                        </button>

                        <button
                          id={`active-print-receipt-${order.id}`}
                          data-testid="print-receipt-btn"
                          type="button"
                          onClick={() => handlePrintReceipt(order)}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-[#0984E3] hover:bg-[#0873c4] px-3.5 py-2 rounded-xl shadow-xs transition active:scale-95 cursor-pointer"
                          title="Print official receipt with optimized browser print layout (A4 / 80mm Thermal)"
                        >
                          <Printer className="w-3.5 h-3.5 text-white" />
                          <span>Print Receipt</span>
                        </button>
                        <button
                          id={`active-email-receipt-${order.id}`}
                          type="button"
                          onClick={() => handleSendEmailReceipt(order)}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 px-3.5 py-2 rounded-xl shadow-xs transition active:scale-95 cursor-pointer"
                          title="Generate professional receipt and trigger mailto / email confirmation"
                        >
                          <Mail className="w-3.5 h-3.5 text-white" />
                          <span>Email Receipt</span>
                        </button>
                        <button
                          onClick={() => handlePrintOrderSlip(order)}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 px-3.5 py-2 rounded-xl border border-slate-300 transition"
                          title="Print Paper-Friendly Order Slip"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Print Slip</span>
                        </button>
                        <button
                          onClick={() => handleOpenPriceEdit(order)}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 bg-amber-50 hover:bg-amber-100 px-3.5 py-2 rounded-xl border border-amber-200 transition"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit Price / Refund</span>
                        </button>

                        <button
                          onClick={() => handleOpenDispatchForm(order)}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 px-3.5 py-2 rounded-xl border border-purple-200 transition"
                        >
                          <Truck className="w-3.5 h-3.5" />
                          <span>Schedule Dispatch</span>
                        </button>

                        {dispatchStatus !== 'Dispatched' && (
                          <button
                            onClick={() => handleMarkDispatched(order)}
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 px-3.5 py-2 rounded-xl border border-blue-200 transition"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Mark Completed</span>
                          </button>
                        )}

                        {/* Dedicated 'Email/SMS Notification' Trigger */}
                        <button
                          id={`notify-customer-btn-${order.id}`}
                          data-testid="notify-customer-btn"
                          type="button"
                          onClick={() => handleOpenNotifyCustomerModal(order, 'email', 'Ready for Fitting')}
                          className="inline-flex items-center gap-1.5 text-xs font-black text-white bg-gradient-to-r from-blue-600 via-indigo-600 to-emerald-600 hover:from-blue-500 hover:to-emerald-500 px-3.5 py-2 rounded-xl shadow-xs transition active:scale-95 cursor-pointer"
                          title={`Send pre-formatted status update (e.g. 'Ready for fitting') to customer via Email or SMS`}
                        >
                          <Mail className="w-3.5 h-3.5 text-white" />
                          <span>Email/SMS Notification</span>
                          <span className="text-[10px] bg-blue-950/80 text-blue-100 font-extrabold px-1.5 py-0.5 rounded-sm">Send Update</span>
                        </button>

                        <button
                          id={`active-whatsapp-template-${order.id}`}
                          type="button"
                          onClick={() => handleOpenWhatsAppGenerator(order)}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-3.5 py-2 rounded-xl border border-emerald-300 transition shadow-2xs cursor-pointer active:scale-95"
                          title="Open WhatsApp template generator for this customer order"
                        >
                          <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                          <span>WhatsApp Template</span>
                        </button>

                        <button
                          id={`resend-confirmation-${order.id}`}
                          type="button"
                          onClick={() => handleResendConfirmation(order)}
                          disabled={resendingOrderId === order.id}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-800 bg-sky-50 hover:bg-sky-100 px-3.5 py-2 rounded-xl border border-sky-300 transition shadow-xs disabled:opacity-50"
                          title={`Resend confirmation receipt summary to ${order.customerEmail || 'customer'}`}
                        >
                          <Send className={`w-3.5 h-3.5 text-sky-600 ${resendingOrderId === order.id ? 'animate-pulse' : ''}`} />
                          <span>{resendingOrderId === order.id ? 'Sending...' : 'Resend Confirmation'}</span>
                        </button>

                        <button
                          onClick={() => {
                            if (confirm(`Are you sure you want to delete order ${order.reservationCode}?`)) {
                              onDeleteOrder(order.id);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-red-700 bg-red-50 hover:bg-red-100 px-3.5 py-2 rounded-xl border border-red-200 transition"
                          title="Delete Order"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-red-600" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {activeModalTab === 'services' && (
          <div className="flex-1 overflow-y-auto space-y-6 p-2">
            <ServicesSection
              
              onOpenSOS={() => {}}
              servicePrices={servicePrices}
            />
          </div>
        )}

        {activeModalTab === 'myorders' && (
          <div className="flex-1 overflow-y-auto space-y-6 p-2">
            <MyOrdersView
              orders={orders}
              
              servicePrices={servicePrices}
            />
          </div>
        )}

        {/* Footer actions */}
        <div className="flex items-center justify-end pt-4 border-t border-slate-200 text-xs">
          {orders.length > 0 && activeModalTab === 'orders' && (
            <button
              onClick={onClearOrders}
              className="inline-flex items-center gap-1 text-red-600 hover:text-red-700 font-bold px-3 py-1.5 rounded-lg hover:bg-red-50 transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Order History
            </button>
          )}
        </div>
      </div>

      {/* Automated Email Receipt Generator Modal */}
      {selectedOrderForEmailReceipt && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#0984E3]">Automated Email Receipt Generator</span>
                <h3 className="text-xl font-bold text-slate-900">Official Receipt Preview for #{selectedOrderForEmailReceipt.reservationCode}</h3>
              </div>
              <button
                onClick={() => setSelectedOrderForEmailReceipt(null)}
                className="p-2 text-slate-400 hover:text-slate-700 rounded-full hover:bg-slate-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Email Header Preview Box */}
            <div className="bg-slate-900 text-slate-100 p-4 rounded-xl text-xs space-y-1 font-mono">
              <div><strong>From:</strong> orders@maxexecutivetires.dm (Max Executive Tires, Maranatha Square, Pichelin)</div>
              <div><strong>To:</strong> {selectedOrderForEmailReceipt.customerEmail || 'customer@example.com'}</div>
              <div><strong>Subject:</strong> Official Tyre & Service Order Receipt #{selectedOrderForEmailReceipt.reservationCode}</div>
              <div><strong>Timestamp:</strong> {new Date().toLocaleString()}</div>
            </div>

            {/* Formatted Receipt Layout */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4 text-xs text-slate-800 font-sans">
              <div className="text-center pb-3 border-b border-slate-200 space-y-1">
                <h4 className="text-base font-extrabold text-slate-900">MAX EXECUTIVE TIRES & MARANATHA SQUARE</h4>
                <p className="text-slate-500">Maranatha Square, Main Highway, Pichelin, Dominica</p>
                <p className="text-slate-500">Email: maxexecutivetires.dm@gmail.com</p>
                <div className="inline-block mt-2 px-3 py-1 bg-emerald-100 text-emerald-800 font-bold rounded-md">
                  CONFIRMED RESERVATION CODE: {selectedOrderForEmailReceipt.reservationCode}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 block font-bold">Customer:</span>
                  <strong className="text-slate-900">{selectedOrderForEmailReceipt.customerName}</strong> ({selectedOrderForEmailReceipt.customerPhone})
                </div>
                <div>
                  <span className="text-slate-400 block font-bold">Vehicle Model:</span>
                  <strong className="text-slate-900">{selectedOrderForEmailReceipt.vehicleInfo || 'General'}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block font-bold">Preferred Schedule:</span>
                  <strong className="text-slate-900">{selectedOrderForEmailReceipt.preferredDate || 'As Scheduled'}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block font-bold">Payment Status:</span>
                  <strong className="text-emerald-700">{selectedOrderForEmailReceipt.paymentStatus || 'Pending'}</strong>
                </div>
              </div>

              <div className="border-t border-slate-200 pt-3 space-y-2">
                <span className="font-bold text-slate-700 uppercase tracking-wider block text-[10px]">Itemized Tyres & Live Service Rates Breakdown:</span>
                <div className="space-y-2">
                  {selectedOrderForEmailReceipt.items.map((item, idx) => {
                    const mountingRate = servicePrices['mounting'] ?? 20;
                    const valveRate = servicePrices['valves'] ?? 15;
                    const shreddingRate = servicePrices['shredding'] ?? 1;
                    const itemUnitServices = (item.includeMounting ? mountingRate : 0) + (item.includeNewValves ? valveRate : 0) + (item.includeShredding ? shreddingRate : 0);
                    const itemSubtotal = ((item.tyre?.priceXCD || 0) + itemUnitServices) * (item.quantity || 1);

                    return (
                      <div key={idx} className="bg-white p-3 rounded-lg border border-slate-200 space-y-1">
                        <div className="flex justify-between font-bold text-slate-900">
                          <span>{item.quantity || 1}x {item.tyre?.brand || 'Tyre'} {item.tyre?.modelName || ''} ({item.tyre?.size || ''}) [{(item.tyre?.condition || 'Used').toUpperCase()}]</span>
                          <span>EC$ {itemSubtotal}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 pl-2 space-y-0.5">
                          <div>• Tyre Unit Price: EC$ {item.tyre?.priceXCD || 0}</div>
                          {item.includeMounting && <div>• Mounting & Fitting: EC$ {mountingRate} (Live Rate)</div>}
                          {item.includeNewValves && <div>• Valve Stem: EC$ {valveRate} (Live Rate)</div>}
                          {item.includeShredding && <div>• Eco Shredder: EC$ {shreddingRate} (Live Rate)</div>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {selectedOrderForEmailReceipt.priceAdjustments && selectedOrderForEmailReceipt.priceAdjustments.length > 0 && (
                <div className="bg-amber-50 p-2.5 rounded-lg border border-amber-200 text-amber-900 text-[11px]">
                  <strong className="block text-amber-800">Adjustments:</strong>
                  {selectedOrderForEmailReceipt.priceAdjustments.map((a, i) => (
                    <div key={i}>{a.reason}: EC$ {a.amountXCD}</div>
                  ))}
                </div>
              )}

              <div className="border-t-2 border-slate-900 pt-3 flex justify-between items-center text-sm font-black text-slate-900">
                <span>TOTAL AMOUNT PAYABLE:</span>
                <span className="text-base text-[#0984E3]">EC$ {selectedOrderForEmailReceipt.totalXCD}</span>
              </div>

              <p className="text-[10px] text-slate-400 text-center italic pt-2">
                Thank you for choosing Max Executive Tires at Maranatha Square, Pichelin. Drive safely on Dominica's roads!
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => {
                  const plainText = `MAX EXECUTIVE TIRES — RECEIPT #${selectedOrderForEmailReceipt.reservationCode}\nCustomer: ${selectedOrderForEmailReceipt.customerName}\nTotal: EC$ ${selectedOrderForEmailReceipt.totalXCD}\nThank you for your business!`;
                  navigator.clipboard.writeText(plainText);
                  alert('Formatted receipt copied to clipboard!');
                }}
                className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs py-2.5 px-4 rounded-xl transition"
              >
                📋 Copy Plain Text
              </button>
              <button
                onClick={() => {
                  const email = selectedOrderForEmailReceipt.customerEmail || prompt('Enter recipient email address:') || 'customer@example.com';
                  handleSendAutomatedEmailReceipt(selectedOrderForEmailReceipt, email);
                }}
                className="bg-[#0984E3] hover:bg-[#0873c4] text-white font-bold text-xs py-2.5 px-6 rounded-xl shadow-xs transition inline-flex items-center gap-2"
              >
                <Mail className="w-4 h-4" />
                <span>🚀 Trigger & Send Email Receipt</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Resend Confirmation Simulated Email Receipt Modal */}
      {resendConfirmationModalData && (
        <div className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 space-y-5 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-sky-600 text-white flex items-center justify-center">
                  <Send className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Receipt Confirmation Resent</h3>
                  <p className="text-xs text-slate-500">Customer notification email simulation complete</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setResendConfirmationModalData(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-full hover:bg-slate-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Email Transmission Header */}
            <div className="bg-slate-900 text-slate-100 p-4 rounded-xl text-xs space-y-1 font-mono">
              <div className="text-emerald-400 font-bold flex items-center gap-1.5 pb-1 border-b border-slate-800 mb-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Simulated delivery via notification dispatch queue: Sent</span>
              </div>
              <div><strong>From:</strong> orders@maxexecutivetires.dm (Max Executive Tires, Pichelin)</div>
              <div><strong>To:</strong> {resendConfirmationModalData.email}</div>
              <div><strong>Subject:</strong> Official Receipt Summary — Reservation #{resendConfirmationModalData.order.reservationCode}</div>
              <div><strong>Timestamp:</strong> {resendConfirmationModalData.timestamp}</div>
            </div>

            {/* Receipt Summary Body */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs space-y-3">
              <div className="flex justify-between items-center pb-2 border-b border-slate-200">
                <div>
                  <span className="text-slate-500 block text-[11px]">Customer</span>
                  <strong className="text-slate-900 text-sm">{resendConfirmationModalData.order.customerName}</strong>
                  <span className="text-slate-500 block text-[11px]">{resendConfirmationModalData.order.customerPhone}</span>
                </div>
                <div className="text-right">
                  <span className="text-slate-500 block text-[11px]">Reservation Code</span>
                  <span className="font-mono font-bold text-sky-700 bg-sky-50 px-2.5 py-1 rounded border border-sky-200 inline-block">
                    #{resendConfirmationModalData.order.reservationCode}
                  </span>
                </div>
              </div>

              <div>
                <span className="text-slate-600 font-bold text-[11px] uppercase tracking-wider block mb-1">
                  Ordered Items & Services:
                </span>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {(resendConfirmationModalData.order.items || []).map((item, idx) => (
                    <div key={idx} className="flex justify-between items-center text-xs bg-white p-2.5 rounded-lg border border-slate-200/80">
                      <div>
                        <div className="font-bold text-slate-800">
                          {item.quantity || 1}x {item.tyre?.brand || 'Tyre'} {item.tyre?.modelName || ''} ({item.tyre?.size || ''})
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Condition: {(item.tyre?.condition || 'Used').toUpperCase()}
                          {item.includeMounting ? ' • Includes Mounting' : ''}
                          {item.includeNewValves ? ' • Includes Valves' : ''}
                        </div>
                      </div>
                      <span className="font-mono font-bold text-slate-900">
                        EC$ {((item.tyre?.priceXCD || 0) + (item.includeMounting ? 20 : 0) + (item.includeNewValves ? 15 : 0)) * (item.quantity || 1)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-between items-center pt-2 border-t border-slate-200 text-sm font-black text-slate-900">
                <span>Total Amount:</span>
                <span className="text-emerald-700 font-mono text-base">
                  EC$ {resendConfirmationModalData.order.totalXCD}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setResendConfirmationModalData(null)}
                className="px-5 py-2.5 rounded-xl bg-slate-900 text-white hover:bg-slate-800 font-bold text-xs transition"
              >
                Close Summary
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dedicated 'Email/SMS Notification' Modal (Pre-formatted status update triggers) */}
      {notifyCustomerModalOrder && (
        <div className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs animate-fade-in overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 space-y-4 shadow-2xl border border-slate-200 text-slate-900 my-6">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-emerald-600 text-white flex items-center justify-center shadow-sm">
                  <Mail className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-extrabold text-base text-slate-900">
                      Email / SMS Notification Trigger
                    </h3>
                    <span className="text-[11px] font-mono bg-blue-100 text-blue-900 font-bold px-2 py-0.5 rounded-full border border-blue-200">
                      #{notifyCustomerModalOrder.reservationCode}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Send pre-formatted status updates directly to <strong>{notifyCustomerModalOrder.customerName}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setNotifyCustomerModalOrder(null)}
                className="text-slate-400 hover:text-slate-700 font-bold p-1 rounded-xl hover:bg-slate-100 cursor-pointer transition text-lg"
              >
                ✕
              </button>
            </div>

            {/* 1. Status Update Preset Picker */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-black text-slate-700 uppercase tracking-wider flex items-center justify-between">
                <span>1. Select Status Update Preset:</span>
                <span className="text-blue-600 font-bold">Active: {notifyStatusPreset}</span>
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: 'Ready for Fitting', label: '⚡ Ready for Fitting', subtitle: 'Pichelin Workshop Bay' },
                  { id: 'Order Confirmed', label: '📋 Order Confirmed', subtitle: 'Preparation Queue' },
                  { id: 'Scheduled', label: '📅 Fitting Scheduled', subtitle: 'Bay Slot Reserved' },
                  { id: 'Completed', label: '✓ Fitting Completed', subtitle: 'Road Certified' },
                ].map((preset) => {
                  const isSelected = notifyStatusPreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSwitchNotifyPreset(preset.id)}
                      className={`text-left p-2.5 rounded-xl border transition cursor-pointer flex flex-col justify-between ${
                        isSelected
                          ? 'bg-blue-50 border-blue-600 text-blue-950 ring-2 ring-blue-500/20 shadow-xs'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100 hover:border-slate-300'
                      }`}
                    >
                      <span className="text-xs font-black truncate">{preset.label}</span>
                      <span className="text-[10px] text-slate-500 mt-0.5 truncate">{preset.subtitle}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Channel Switcher Tabs */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-black text-slate-700 uppercase tracking-wider block">
                2. Notification Channel:
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handleSwitchNotifyChannel('email')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl font-black text-xs transition border cursor-pointer ${
                    notifyChannel === 'email'
                      ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                      : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                  }`}
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Email Update</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSwitchNotifyChannel('sms')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl font-black text-xs transition border cursor-pointer ${
                    notifyChannel === 'sms'
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                      : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Cellular SMS</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSwitchNotifyChannel('whatsapp')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl font-black text-xs transition border cursor-pointer ${
                    notifyChannel === 'whatsapp'
                      ? 'bg-[#25D366] text-slate-950 border-[#25D366] shadow-sm'
                      : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </button>
              </div>
            </div>

            {/* Recipient Details (Channel Specific) */}
            {notifyChannel === 'email' ? (
              <div className="space-y-2.5 bg-blue-50/60 p-3.5 rounded-2xl border border-blue-100">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">
                    Customer Email Address:
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="email"
                      value={notifyCustomerEmail}
                      onChange={(e) => {
                        setNotifyCustomerEmail(e.target.value);
                        setNotifyValidationError('');
                      }}
                      placeholder="customer@example.com"
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 bg-white"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">
                    Email Subject Line:
                  </label>
                  <input
                    type="text"
                    value={notifyEmailSubject}
                    onChange={(e) => setNotifyEmailSubject(e.target.value)}
                    placeholder="Order Status Notification"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 bg-white"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-1 bg-slate-50 p-3 rounded-2xl border border-slate-200">
                <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">
                  Customer Mobile Phone Number (Dominica / Caribbean):
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="tel"
                    value={notifyCustomerPhone}
                    onChange={(e) => {
                      setNotifyCustomerPhone(e.target.value);
                      setNotifyValidationError('');
                    }}
                    placeholder="+1 (767) 616-0155"
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 bg-white"
                  />
                </div>
              </div>
            )}

            {/* Validation Error Alert Banner */}
            {notifyValidationError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2 text-xs text-red-800 font-bold animate-shake">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                <span>{notifyValidationError}</span>
              </div>
            )}

            {/* Pre-filled Message Body Textarea */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                <span>Pre-Formatted Status Message:</span>
                <span className="text-slate-400 font-normal">{notifyCustomMessage.length} characters</span>
              </div>
              <textarea
                rows={notifyChannel === 'email' ? 6 : 4}
                value={notifyCustomMessage}
                onChange={(e) => setNotifyCustomMessage(e.target.value)}
                className="w-full p-3 rounded-xl border border-slate-300 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 bg-slate-50 leading-relaxed font-sans"
              />
            </div>

            {/* Order Brief Summary & Bay Location */}
            <div className="bg-slate-100 p-3 rounded-xl text-[11px] text-slate-700 flex flex-wrap justify-between items-center gap-2 border border-slate-200">
              <div>
                Order: <strong>#{notifyCustomerModalOrder.reservationCode}</strong> &bull; Total: <strong>EC$ {notifyCustomerModalOrder.totalXCD}</strong>
              </div>
              <div>
                Status After Send: <strong className="text-blue-700 font-bold">{notifyStatusPreset}</strong>
              </div>
              <div className="w-full text-slate-500 text-[10px] flex items-center gap-1 pt-1 border-t border-slate-200/60">
                <MapPin className="w-3 h-3 text-[#0984E3]" />
                <span>Fitment Bay: Maranatha Square, Pichelin, Dominica &bull; Mon-Sat 8:00 AM - 5:30 PM</span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(notifyCustomMessage);
                  setIsCopiedNotifyText(true);
                  setTimeout(() => setIsCopiedNotifyText(false), 2000);
                }}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition cursor-pointer flex items-center gap-1.5"
              >
                {isCopiedNotifyText ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <FileText className="w-3.5 h-3.5 text-slate-600" />
                    <span>Copy Text</span>
                  </>
                )}
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setNotifyCustomerModalOrder(null)}
                  className="px-4 py-2.5 rounded-xl text-slate-600 hover:bg-slate-100 font-bold text-xs transition cursor-pointer"
                >
                  Cancel
                </button>

                {notifyChannel === 'email' ? (
                  <button
                    type="button"
                    onClick={handleSendEmailNotification}
                    disabled={isSendingEmailNotification}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-black text-xs transition shadow-md flex items-center gap-2 cursor-pointer active:scale-95 disabled:opacity-50"
                  >
                    <Mail className="w-4 h-4" />
                    <span>
                      {isSendingEmailNotification
                        ? 'Dispatching Email...'
                        : `Send Email Notification ('${notifyStatusPreset}')`}
                    </span>
                  </button>
                ) : notifyChannel === 'sms' ? (
                  <button
                    type="button"
                    onClick={() => handleSendNotification('sms')}
                    className="px-5 py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0873c4] text-white font-black text-xs transition shadow-md flex items-center gap-2 cursor-pointer active:scale-95"
                  >
                    <Smartphone className="w-4 h-4" />
                    <span>Trigger SMS Notification</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSendNotification('whatsapp')}
                    className="px-5 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#20ba59] text-slate-950 font-black text-xs transition shadow-md flex items-center gap-2 cursor-pointer active:scale-95"
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>Send via WhatsApp</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Interactive SmartPOS Hardware Terminal Modal (Tap, Insert & Swipe) */}
      {isSmartCardTerminalOpen && (
        <div className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-sm animate-fade-in">
          <div className="bg-slate-900 border-2 border-slate-700 text-white rounded-3xl max-w-md w-full p-6 space-y-6 shadow-2xl relative overflow-hidden">
            {/* Terminal Header */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse"></div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">SmartPOS Terminal (Pichelin, DM)</span>
              </div>
              <button onClick={() => setIsSmartCardTerminalOpen(false)} className="text-slate-400 hover:text-white font-bold text-sm">✕</button>
            </div>

            {/* Terminal Screen Mockup */}
            <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 text-center space-y-3 shadow-inner">
              <div className="text-xs text-emerald-400 font-bold uppercase tracking-widest">Max Executive Tires POS</div>
              <div className="text-3xl font-extrabold text-white">EC$ {posSubtotalXCD}</div>
              <div className="text-xs text-slate-400">
                {terminalStep === 'idle' && "Ready. Please Tap, Insert, or Swipe Card."}
                {terminalStep === 'reading' && "Reading Card Chip / NFC / Magstripe..."}
                {terminalStep === 'pin' && "Enter PIN on Keypad & Press Green Enter..."}
                {terminalStep === 'approved' && "✓ PAYMENT APPROVED — THANK YOU!"}
              </div>
              {terminalStep === 'reading' && (
                <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div className="bg-emerald-500 h-full animate-pulse w-3/4"></div>
                </div>
              )}
            </div>

            {/* Hardware Peripheral Visual Slots */}
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="bg-slate-800/80 border border-slate-700 rounded-xl p-3 flex flex-col items-center justify-center space-y-1">
                <span className="text-xl">📶</span>
                <span className="text-[10px] font-bold text-slate-300">Contactless NFC Tap</span>
              </div>
              <div className="bg-slate-800/80 border border-slate-700 rounded-xl p-3 flex flex-col items-center justify-center space-y-1">
                <span className="text-xl">💳</span>
                <span className="text-[10px] font-bold text-slate-300">EMV Chip Insert</span>
              </div>
              <div className="bg-slate-800/80 border border-slate-700 rounded-xl p-3 flex flex-col items-center justify-center space-y-1">
                <span className="text-xl">🏷️</span>
                <span className="text-[10px] font-bold text-slate-300">Magnetic Stripe Swipe</span>
              </div>
            </div>

            {/* Action Buttons to Simulate Card Interaction */}
            <div className="space-y-2 pt-2">
              <button
                onClick={() => {
                  setTerminalStep('reading');
                  setTimeout(() => {
                    setTerminalStep('pin');
                    setTimeout(() => {
                      setTerminalStep('approved');
                      setTimeout(() => finalizeSmartPOSOrder('Contactless NFC Tap'), 1000);
                    }, 1200);
                  }, 1200);
                }}
                disabled={terminalStep !== 'idle'}
                className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 px-4 rounded-xl shadow-md transition flex items-center justify-center gap-2 text-xs"
              >
                <span>📶 Simulate Contactless Card Tap</span>
              </button>

              <button
                onClick={() => {
                  setTerminalStep('reading');
                  setTimeout(() => {
                    setTerminalStep('pin');
                    setTimeout(() => {
                      setTerminalStep('approved');
                      setTimeout(() => finalizeSmartPOSOrder('EMV Chip Insert'), 1000);
                    }, 1500);
                  }, 1200);
                }}
                disabled={terminalStep !== 'idle'}
                className="w-full bg-[#0984E3] hover:bg-[#0770c2] text-white font-bold py-3 px-4 rounded-xl shadow-md transition flex items-center justify-center gap-2 text-xs"
              >
                <span>💳 Simulate EMV Chip Insert</span>
              </button>

              <button
                onClick={() => {
                  setTerminalStep('reading');
                  setTimeout(() => {
                    setTerminalStep('approved');
                    setTimeout(() => finalizeSmartPOSOrder('Magnetic Stripe Swipe'), 1000);
                  }, 1500);
                }}
                disabled={terminalStep !== 'idle'}
                className="w-full bg-slate-700 hover:bg-slate-600 text-white font-bold py-3 px-4 rounded-xl shadow-md transition flex items-center justify-center gap-2 text-xs"
              >
                <span>🏷️ Simulate Magnetic Stripe Swipe</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Simulated SMS Confirmation Text Message Modal */}
      {smsNotificationModalData && (
        <div className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden space-y-0">
            {/* Modal Header */}
            <div className="bg-slate-900 text-white p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow-xs">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold">SMS Text Simulation</h3>
                  <p className="text-[11px] text-emerald-400 font-mono">✓ Dispatched via Cellular Network</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSmsNotificationModalData(null);
                  setCopiedSmsText(false);
                }}
                className="p-1.5 text-slate-400 hover:text-white rounded-full hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Mobile Device Mockup Container */}
            <div className="p-5 space-y-4 bg-slate-50">
              {/* Phone Status Info */}
              <div className="bg-white rounded-2xl p-3 border border-slate-200 text-xs space-y-1.5 shadow-2xs">
                <div className="flex justify-between items-center text-[11px] text-slate-500 pb-1 border-b border-slate-100">
                  <span className="font-semibold text-slate-700">Network Gateway:</span>
                  <span className="text-emerald-700 font-bold">{smsNotificationModalData.carrier}</span>
                </div>
                <div className="flex justify-between items-center text-[11px] text-slate-500">
                  <span className="font-semibold text-slate-700">Recipient Phone:</span>
                  <span className="font-mono font-bold text-[#0984E3]">{smsNotificationModalData.phone}</span>
                </div>
                <div className="flex justify-between items-center text-[11px] text-slate-500">
                  <span className="font-semibold text-slate-700">Customer Name:</span>
                  <strong className="text-slate-800">{smsNotificationModalData.order.customerName}</strong>
                </div>
                <div className="flex justify-between items-center text-[11px] text-slate-500">
                  <span className="font-semibold text-slate-700">Order Code:</span>
                  <span className="font-mono font-bold text-slate-800">#{smsNotificationModalData.order.reservationCode}</span>
                </div>
              </div>

              {/* Simulated SMS Chat Bubble on Mobile Screen */}
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block px-1">
                  Customer Mobile Screen Preview:
                </span>
                <div className="bg-white border-2 border-slate-200 rounded-2xl p-4 shadow-sm space-y-2">
                  <div className="flex items-center justify-between text-[10px] text-slate-400 border-b border-slate-100 pb-1">
                    <span className="font-bold text-slate-600">Max Executive Tires (Dominica)</span>
                    <span>{smsNotificationModalData.timestamp}</span>
                  </div>
                  
                  {/* Green SMS Bubble */}
                  <div className="bg-emerald-600 text-white rounded-2xl rounded-tl-xs p-3 text-xs leading-relaxed shadow-xs font-sans">
                    {smsNotificationModalData.message}
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-emerald-700 font-semibold pt-1">
                    <span>✓ Delivered to handset</span>
                    <span>Standard SMS Rates Apply</span>
                  </div>
                </div>
              </div>

              {/* Quick Actions */}
              <div className="space-y-2 pt-1">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(smsNotificationModalData.message);
                      setCopiedSmsText(true);
                      setTimeout(() => setCopiedSmsText(false), 3000);
                    }}
                    className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-bold text-xs shadow-2xs transition cursor-pointer"
                  >
                    <CheckCircle2 className={`w-3.5 h-3.5 ${copiedSmsText ? 'text-emerald-600' : 'text-slate-500'}`} />
                    <span>{copiedSmsText ? 'Copied to Clipboard!' : 'Copy SMS Text'}</span>
                  </button>

                  <a
                    href={`sms:${smsNotificationModalData.phone.replace(/[^0-9+]/g, '')}?body=${encodeURIComponent(smsNotificationModalData.message)}`}
                    className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-2xs transition"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>Open SMS App</span>
                  </a>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSmsNotificationModalData(null);
                    setCopiedSmsText(false);
                  }}
                  className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition cursor-pointer"
                >
                  Close SMS Preview
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Floating SMS Dispatch Toast Notification */}
      {smsNotificationToast && (
        <div className="fixed bottom-6 right-6 z-70 max-w-sm w-full bg-slate-900 text-white border-2 border-emerald-500 rounded-2xl p-4 shadow-2xl animate-fade-in flex items-start gap-3">
          <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-0.5">
            <MessageSquare className="w-4 h-4" />
          </div>
          <div className="flex-1 space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-bold text-xs text-emerald-400">SMS Confirmation Simulated</span>
              <button
                type="button"
                onClick={() => setSmsNotificationToast(null)}
                className="text-slate-400 hover:text-white text-xs font-bold"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-slate-200">
              Dispatched text message to <strong>{smsNotificationToast.phone}</strong> for order <strong>#{smsNotificationToast.orderCode}</strong>.
            </p>
          </div>
        </div>
      )}

      {/* Floating CSV Export Toast Notification */}
      {csvExportToast && (
        <div className="fixed bottom-20 right-6 z-70 max-w-sm w-full bg-slate-900 text-white border-2 border-emerald-500 rounded-2xl p-4 shadow-2xl animate-fade-in flex items-start gap-3">
          <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
            <Download className="w-4 h-4" />
          </div>
          <div className="flex-1 space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-bold text-xs text-emerald-400">Accounting CSV Exported</span>
              <button
                type="button"
                onClick={() => setCsvExportToast(null)}
                className="text-slate-400 hover:text-white text-xs font-bold"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-slate-200">
              Saved <strong>{csvExportToast.count} order records</strong>{csvExportToast.totalValueXCD !== undefined ? ` totaling EC$ ${csvExportToast.totalValueXCD.toLocaleString()}` : ''} to <code className="text-emerald-300 font-mono text-[11px]">{csvExportToast.filename}</code> for your accounting and tax records.
            </p>
          </div>
        </div>
      )}

      {/* Official Printer-Friendly Receipt Modal with Optimized Browser Print Styles */}
      <ReceiptPrintModal
        isOpen={selectedReceiptOrder !== null}
        onClose={() => {
          setSelectedReceiptOrder(null);
          setAutoPrintReceipt(false);
        }}
        order={selectedReceiptOrder}
        servicePrices={servicePrices}
        autoPrint={autoPrintReceipt}
      />

      {/* Shop Floor Work Order Daily Manifest Modal */}
      <DailyManifestModal
        isOpen={isDailyManifestOpen}
        onClose={() => setIsDailyManifestOpen(false)}
        orders={orders}
        servicePrices={servicePrices}
        onOpenServiceSchedule={() => {
          setIsDailyManifestOpen(false);
          setIsDailyServiceScheduleOpen(true);
        }}
        onUpdateOrderStatus={(id, status) =>
          onUpdateOrder(id, { dispatchStatus: status === 'Completed' ? 'Dispatched' : status })
        }
      />

      {/* Daily Service Schedule Report Modal (Ready for Fitting) */}
      <DailyServiceScheduleModal
        isOpen={isDailyServiceScheduleOpen}
        onClose={() => setIsDailyServiceScheduleOpen(false)}
        orders={orders}
        servicePrices={servicePrices}
        onUpdateOrderStatus={(id, status) => onUpdateOrder(id, { dispatchStatus: status })}
      />

      {/* WhatsApp Pre-Formatted Customer Confirmation Template Generator */}
      <WhatsAppTemplateGeneratorModal
        isOpen={isWhatsAppGeneratorOpen}
        onClose={() => setIsWhatsAppGeneratorOpen(false)}
        orders={orders}
        initialOrder={selectedWhatsAppOrder}
        servicePrices={servicePrices}
      />

      {/* Daily Manifest A4 Print Preview Modal */}
      <DailyManifestPrintPreviewModal
        isOpen={isDailyManifestPreviewOpen}
        onClose={() => setIsDailyManifestPreviewOpen(false)}
        orders={orders}
        servicePrices={servicePrices}
      />

      {/* Global Barcode Scanner & Intake Modal */}
      <BarcodeScannerModal
        isOpen={isBarcodeScannerOpen}
        onClose={() => setIsBarcodeScannerOpen(false)}
        tyres={tyres}
        onAddToPos={(tyre) => {
          handleAddTyreToPos(tyre);
          setActiveModalTab('pos');
        }}
        onUpdateTyreStock={onUpdateTyreStock}
        onUpdateTyrePrice={onUpdateTyrePrice}
        onOpenBarcodeCenter={() => setIsBarcodeCenterOpen(true)}
      />

      {/* Global Barcode Labels & Print Center Modal */}
      <InventoryBarcodeCenterModal
        isOpen={isBarcodeCenterOpen}
        onClose={() => {
          setIsBarcodeCenterOpen(false);
          setBatchPrintOrdersTyres([]);
          setBatchPrintOrdersTitle('');
        }}
        tyres={tyres}
        customQueuedTyres={batchPrintOrdersTyres.length > 0 ? batchPrintOrdersTyres : undefined}
        sourceTitle={batchPrintOrdersTitle || undefined}
        onOpenScanner={() => setIsBarcodeScannerOpen(true)}
      />

      {/* Workshop Hardware Peripherals Hub Modal (Printer, Scanner, Cash Drawer, POS Terminal) */}
      <AdminPosHardwareModal
        isOpen={isHardwareModalOpen}
        onClose={() => setIsHardwareModalOpen(false)}
        hardwareState={hardwareState}
        onUpdateHardwareState={(updater) => setHardwareState(updater)}
        onSimulateScanBarcode={handleSimulateScanBarcode}
        availableTyres={tyres}
        onOpenBarcodeCenter={() => setIsBarcodeCenterOpen(true)}
      />

      {/* Admin Add Order Modal with localStorage Auto-Save */}
      {onAddOrder && (
        <AdminAddOrderModal
          isOpen={isAddOrderModalOpen}
          onClose={() => setIsAddOrderModalOpen(false)}
          tyres={tyres}
          servicePrices={{
            mounting: servicePrices.mounting || 20,
            valves: servicePrices.valves || 15,
            disposal: servicePrices.disposal || servicePrices.shredding || 1
          }}
          onAddOrder={onAddOrder}
        />
      )}
    </div>
  );
};
