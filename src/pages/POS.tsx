import React, { useState, useEffect, useRef } from 'react';
import { 
  Search, 
  ShoppingCart, 
  Trash2, 
  Plus, 
  Minus, 
  Barcode, 
  Camera, 
  X,
  CreditCard,
  Banknote,
  Receipt,
  Printer,
  Download,
  Loader2,
  Maximize2,
  Users,
  ChevronRight
} from 'lucide-react';
import { usePOSStore, useAuthStore } from '../store/posStore';
import { motion, AnimatePresence } from 'motion/react';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { useToast } from '../components/Toast';
import { Skeleton } from '../components/Skeleton';
import { printer } from '../services/printerService';
import { saveOfflineTransaction, syncOfflineTransactions } from '../services/syncService';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export default function POS() {
  const { user } = useAuthStore();
  const { showToast } = useToast();
  const { tabs, activeTabId, addTab, removeTab, setActiveTab, addToCart, removeFromCart, updateQuantity, clearCart, setCustomer, setPointsToRedeem } = usePOSStore();
  const [products, setProducts] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [paidAmount, setPaidAmount] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [receipt, setReceipt] = useState<any>(null);
  const [settings, setSettings] = useState<any>(null);
  const [tables, setTables] = useState<any[]>([]);
  const [selectedTable, setSelectedTable] = useState<any>(null);
  const [mobileActiveView, setMobileActiveView] = useState<'products' | 'cart'>('products');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'qris' | 'ewallet' | 'credit'>('cash');
  const [splitPayments, setSplitPayments] = useState<{method: string, amount: number}[]>([]);

  const activeTab = tabs.find(t => t.id === activeTabId) || tabs[0];
  const subtotal = activeTab.items.reduce((acc, item) => acc + (item.price * item.quantity), 0);
  const taxRate = settings?.tax_percentage || 10;
  const discount = activeTab.pointsToRedeem * 100; // 1 Point = Rp 100 discount
  const tax = ((subtotal - discount) * taxRate) / 100;
  const total = Math.max(0, subtotal - discount + tax);
  const change = (parseFloat(paidAmount) || 0) - total;

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      const [prodRes, setRes, custRes, tableRes] = await Promise.all([
        fetch('/api/products'),
        fetch('/api/settings'),
        fetch('/api/customers'),
        fetch('/api/tables')
      ]);
      setProducts(await prodRes.json());
      setSettings(await setRes.json());
      setCustomers(await custRes.json());
      setTables(await tableRes.json());
      setLoading(false);
    };
    loadData();

    // Offline Sync Listener
    const handleOnline = () => {
      showToast('Kembali online, menyinkronkan data...', 'info');
      syncOfflineTransactions();
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, []);

  // Hardware Scanner Listener
  useEffect(() => {
    let buffer = '';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        const product = products.find(p => p.barcode === buffer);
        if (product) {
          addToCart(product);
          showToast(`Berhasil menambahkan ${product.name}`, 'success');
        }
        buffer = '';
      } else if (e.key.length === 1) {
        buffer += e.key;
      }
      // Clear buffer if no input for 100ms
      setTimeout(() => { buffer = ''; }, 100);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [products]);

  useEffect(() => {
    if (isScannerOpen) {
      const scanner = new Html5QrcodeScanner("reader", { fps: 10, qrbox: 250 }, false);
      scanner.render((decodedText) => {
        const product = products.find(p => p.barcode === decodedText);
        if (product) {
          addToCart(product);
          // Play beep sound if possible
          setIsScannerOpen(false);
          scanner.clear();
        }
      }, (err) => {});
      return () => scanner.clear();
    }
  }, [isScannerOpen, products]);

  const handleThermalPrint = async () => {
    try {
      if (!receipt) return;
      const isConnected = await printer.connect();
      if (isConnected) {
        const receiptData = printer.generateReceipt(receipt, settings);
        await printer.print(receiptData);
        showToast('Berhasil mencetak ke printer thermal', 'success');
      } else {
        showToast('Gagal menghubungkan ke printer thermal', 'error');
      }
    } catch (error: any) {
      showToast(error.message || 'Kesalahan saat mencetak', 'error');
    }
  };

  const handleCheckout = async () => {
    if (paymentMethod === 'cash' && parseFloat(paidAmount) < total) return showToast('Uang tidak cukup!', 'error');
    setIsProcessing(true);
    
    const finalPaidAmount = paymentMethod === 'cash' ? (parseFloat(paidAmount) || 0) : total;
    const finalChangeAmount = paymentMethod === 'cash' ? ((parseFloat(paidAmount) || 0) - total) : 0;

    const transactionData = {
      items: activeTab.items,
      total_amount: subtotal,
      tax,
      discount,
      customer_id: activeTab.customer?.id,
      points_redeemed: activeTab.pointsToRedeem,
      payable_amount: total,
      paid_amount: finalPaidAmount,
      change_amount: finalChangeAmount,
      table_id: selectedTable?.id,
      payments: splitPayments.length > 0 ? splitPayments : [{ method: paymentMethod, amount: total }]
    };

    try {
      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(transactionData)
      });
      
      if (res.ok) {
        const data = await res.json();
        const fullRes = await fetch(`/api/transactions/${data.transaction_id}`);
        const fullData = await fullRes.json();
        setReceipt(fullData);
        showToast('Transaksi Berhasil!', 'success');
        clearCart();
        setIsCheckoutOpen(false);
        console.log('Opening Cash Drawer...');
      } else {
        throw new Error('Server error');
      }
    } catch (err) {
      if (!navigator.onLine) {
        saveOfflineTransaction(transactionData);
        showToast('Offline: Transaksi disimpan secara lokal', 'info');
        clearCart();
        setIsCheckoutOpen(false);
      } else {
        showToast('Gagal memproses transaksi', 'error');
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    (p.barcode && p.barcode.includes(searchTerm))
  );

  return (
    <div className="h-[calc(100vh-140px)] lg:h-[calc(100vh-120px)] flex flex-col lg:flex-row gap-6 relative">
      {/* Left: Product Selection */}
      <div className={cn(
        "flex-1 flex flex-col min-w-0 transition-all duration-300",
        mobileActiveView === 'cart' ? 'hidden lg:flex' : 'flex'
      )}>
        <div className="bg-white dark:bg-slate-900 p-3 lg:p-4 rounded-2xl border border-slate-200 dark:border-slate-800 mb-4 lg:mb-6 flex flex-col md:flex-row gap-3 lg:gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input 
              type="text" 
              placeholder="Cari produk (F1)..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-12 pr-4 py-2.5 lg:py-3 bg-slate-50 dark:bg-slate-800 border-none rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
            />
          </div>
          <button 
            onClick={() => setIsScannerOpen(true)}
            className="flex items-center justify-center gap-2 px-6 py-2.5 lg:py-3 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 rounded-xl font-bold hover:bg-indigo-100 dark:hover:bg-indigo-900/40 transition-colors text-sm"
          >
            <Barcode size={20} />
            <span className="lg:inline">Scan</span>
          </button>
        </div>

        {/* Categories / Tabs */}
        <div className="flex items-center gap-2 mb-4 lg:mb-6 overflow-x-auto pb-2 scrollbar-hide">
          {['Semua', 'Makanan', 'Minuman', 'Snack'].map(cat => (
            <button key={cat} className="px-5 lg:px-6 py-2 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs lg:text-sm font-bold hover:border-indigo-500 transition-colors whitespace-nowrap">
              {cat}
            </button>
          ))}
        </div>

        {/* Product Grid */}
        <div className="flex-1 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 lg:gap-4 pr-1 lg:pr-2">
          {loading ? (
            [1, 2, 3, 4, 5, 6, 7, 8].map(i => <Skeleton key={i} className="aspect-square w-full rounded-2xl" />)
          ) : filteredProducts.map(p => (
            <motion.div 
              key={p.id}
              whileTap={{ scale: 0.95 }}
              onClick={() => {
                addToCart(p);
                showToast(`Ditambahkan: ${p.name}`, 'info');
              }}
              className="bg-white dark:bg-slate-900 p-2.5 lg:p-3 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm cursor-pointer hover:shadow-md transition-all group active:border-indigo-500"
            >
              <div className="aspect-square rounded-xl bg-slate-50 dark:bg-slate-800 mb-2 lg:mb-3 overflow-hidden relative">
                {p.image_url ? (
                  <img src={p.image_url} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-300">
                    <ShoppingCart size={28} />
                  </div>
                )}
              </div>
              <h3 className="font-bold text-xs lg:text-sm truncate">{p.name}</h3>
              <div className="flex items-center justify-between mt-1">
                <p className="text-indigo-600 font-bold text-xs lg:text-sm">Rp {p.price.toLocaleString()}</p>
                <p className="text-[9px] lg:text-[10px] text-slate-500">Stok: {p.stock}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Right: Cart & Tabs */}
      <div className={cn(
        "w-full lg:w-[400px] flex flex-col bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden transition-all duration-300",
        mobileActiveView === 'products' ? 'hidden lg:flex' : 'flex'
      )}>
        {/* Mobile Header for Cart */}
        <div className="lg:hidden p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/50">
          <button onClick={() => setMobileActiveView('products')} className="p-2 hover:bg-white dark:hover:bg-slate-700 rounded-xl transition-colors">
            <X size={20} />
          </button>
          <h2 className="font-bold">Keranjang Belanja</h2>
          <div className="w-10" />
        </div>
        {/* Tabs Header */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 overflow-x-auto">
          {tabs.map(tab => (
            <div 
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold cursor-pointer transition-all whitespace-nowrap ${activeTabId === tab.id ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}
            >
              {tab.name}
              {tabs.length > 1 && (
                <X 
                  size={14} 
                  className="hover:text-red-300" 
                  onClick={(e) => { e.stopPropagation(); removeTab(tab.id); }} 
                />
              )}
            </div>
          ))}
          <button onClick={addTab} className="p-2 bg-slate-100 dark:bg-slate-800 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700">
            <Plus size={18} />
          </button>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {activeTab.items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-400 opacity-50">
              <ShoppingCart size={48} className="mb-4" />
              <p className="font-medium">Keranjang masih kosong</p>
            </div>
          ) : (
            activeTab.items.map(item => (
              <div key={item.id} className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-lg bg-slate-50 dark:bg-slate-800 overflow-hidden flex-shrink-0">
                  {item.image_url ? <img src={item.image_url} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-slate-300"><ShoppingCart size={16} /></div>}
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-sm font-bold truncate">{item.name}</h4>
                  <p className="text-xs text-slate-500">Rp {item.price.toLocaleString()}</p>
                </div>
                <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800 p-1 rounded-lg">
                  <button onClick={() => updateQuantity(item.id, item.quantity - 1)} className="p-1 hover:bg-white dark:hover:bg-slate-700 rounded transition-colors"><Minus size={14} /></button>
                  <span className="text-sm font-bold w-6 text-center">{item.quantity}</span>
                  <button onClick={() => updateQuantity(item.id, item.quantity + 1)} className="p-1 hover:bg-white dark:hover:bg-slate-700 rounded transition-colors"><Plus size={14} /></button>
                </div>
                <button onClick={() => removeFromCart(item.id)} className="text-red-500 p-1 hover:bg-red-50 dark:hover:bg-red-900/20 rounded"><Trash2 size={16} /></button>
              </div>
            ))
          )}
        </div>

        {/* Summary */}
        <div className="p-6 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 space-y-4">
          {/* Table & Customer Selection */}
          <div className="grid grid-cols-2 gap-3">
            <div 
              onClick={() => setIsCustomerModalOpen(true)}
              className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl cursor-pointer hover:border-indigo-500 transition-colors flex items-center justify-between"
            >
              <div className="flex items-center gap-2">
                <Users size={14} className="text-indigo-600" />
                <div className="min-w-0">
                  <p className="text-[10px] font-black uppercase text-slate-400">Pelanggan</p>
                  <p className="text-xs font-bold truncate">{activeTab.customer?.name || 'Guest'}</p>
                </div>
              </div>
            </div>

            <select 
              value={selectedTable?.id || ''}
              onChange={(e) => setSelectedTable(tables.find(t => t.id === parseInt(e.target.value)))}
              className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500 appearance-none cursor-pointer"
            >
              <option value="">Pilih Meja</option>
              {tables.map(t => (
                <option key={t.id} value={t.id} disabled={t.status === 'occupied'}>
                  {t.name} ({t.status})
                </option>
              ))}
            </select>
          </div>

          {activeTab.customer && (
            <div className="flex items-center justify-between gap-4">
              <span className="text-xs font-medium text-slate-500">Tukarkan Poin</span>
              <input 
                type="number" 
                max={activeTab.customer.points}
                value={activeTab.pointsToRedeem}
                onChange={(e) => setPointsToRedeem(Math.min(activeTab.customer!.points, parseInt(e.target.value) || 0))}
                className="w-20 px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-xs font-bold outline-none"
              />
            </div>
          )}

          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Subtotal</span>
              <span className="font-bold">Rp {subtotal.toLocaleString()}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-sm text-red-500">
                <span>Diskon Poin</span>
                <span className="font-bold">-Rp {discount.toLocaleString()}</span>
              </div>
            )}
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Pajak ({taxRate}%)</span>
              <span className="font-bold">Rp {tax.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-xl font-black pt-2 border-t border-slate-200 dark:border-slate-700">
              <span>Total</span>
              <span className="text-indigo-600">Rp {total.toLocaleString()}</span>
            </div>
          </div>
          <button 
            disabled={activeTab.items.length === 0}
            onClick={() => setIsCheckoutOpen(true)}
            className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold py-4 rounded-2xl shadow-lg shadow-indigo-200 dark:shadow-none transition-all flex items-center justify-center gap-2"
          >
            <Banknote size={20} />
            Bayar Sekarang (F10)
          </button>
        </div>
      </div>

      {/* Customer Modal */}
      <AnimatePresence>
        {isCustomerModalOpen && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm" onClick={() => setIsCustomerModalOpen(false)} />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="relative bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl overflow-hidden shadow-2xl"
            >
              <div className="p-6 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <h3 className="font-bold">Pilih Pelanggan</h3>
                <button onClick={() => setIsCustomerModalOpen(false)} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full"><X size={20} /></button>
              </div>
              <div className="p-6 space-y-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                  <input 
                    type="text" 
                    placeholder="Cari nama atau telepon..."
                    className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border-none rounded-xl text-sm outline-none"
                  />
                </div>
                <div className="max-h-[300px] overflow-y-auto space-y-2">
                  <div 
                    onClick={() => { setCustomer(null); setIsCustomerModalOpen(false); }}
                    className="p-3 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl cursor-pointer border border-transparent hover:border-indigo-500 transition-all"
                  >
                    <p className="font-bold text-sm">Guest / Tamu</p>
                    <p className="text-xs text-slate-500">Tanpa program loyalitas</p>
                  </div>
                  {customers.map(c => (
                    <div 
                      key={c.id}
                      onClick={() => { setCustomer(c); setIsCustomerModalOpen(false); }}
                      className="p-3 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl cursor-pointer border border-transparent hover:border-indigo-500 transition-all"
                    >
                      <div className="flex justify-between items-center">
                        <p className="font-bold text-sm">{c.name}</p>
                        <span className="text-[10px] font-bold bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 px-2 py-0.5 rounded-full">{c.points} Poin</span>
                      </div>
                      <p className="text-xs text-slate-500">{c.phone}</p>
                    </div>
                  ))}
                </div>
                <button className="w-full py-3 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-slate-500 font-bold text-sm hover:border-indigo-500 hover:text-indigo-600 transition-all">
                  + Tambah Pelanggan Baru
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Scanner Modal */}
      <AnimatePresence>
        {isScannerOpen && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-md" onClick={() => setIsScannerOpen(false)} />
            <div className="relative bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl overflow-hidden shadow-2xl">
              <div className="p-6 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <h3 className="font-bold">Scan Barcode Produk</h3>
                <button onClick={() => setIsScannerOpen(false)} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full"><X size={20} /></button>
              </div>
              <div className="p-6">
                <div id="reader" className="w-full rounded-2xl overflow-hidden border-4 border-indigo-600"></div>
                <p className="text-center text-sm text-slate-500 mt-4">Arahkan kamera ke barcode produk</p>
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Checkout Modal */}
      <AnimatePresence>
        {isCheckoutOpen && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm" onClick={() => setIsCheckoutOpen(false)} />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="relative bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl overflow-hidden shadow-2xl"
            >
              <div className="p-6 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <h3 className="font-bold">Pembayaran</h3>
                <button onClick={() => setIsCheckoutOpen(false)} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full"><X size={20} /></button>
              </div>
              <div className="p-6 space-y-6">
                <div className="text-center p-6 bg-indigo-50 dark:bg-indigo-900/20 rounded-2xl">
                  <p className="text-sm text-indigo-600 font-bold mb-1">Total Tagihan</p>
                  <h2 className="text-4xl font-black text-indigo-600">Rp {total.toLocaleString()}</h2>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-bold">Metode Pembayaran</label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'cash', label: 'Tunai', icon: Banknote },
                      { id: 'qris', label: 'QRIS', icon: Barcode },
                      { id: 'ewallet', label: 'E-Wallet', icon: CreditCard },
                      { id: 'credit', label: 'Piutang', icon: Users },
                    ].map(method => (
                      <button
                        key={method.id}
                        onClick={() => setPaymentMethod(method.id as any)}
                        className={`flex items-center gap-2 p-3 rounded-xl border-2 transition-all ${
                          paymentMethod === method.id 
                            ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600' 
                            : 'border-slate-100 dark:border-slate-800 text-slate-500'
                        }`}
                      >
                        <method.icon size={16} />
                        <span className="text-xs font-bold">{method.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {paymentMethod === 'cash' && (
                  <div className="space-y-2">
                    <label className="text-sm font-bold">Uang Pelanggan</label>
                    <div className="relative">
                      <Banknote className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                      <input 
                        type="number" 
                        autoFocus
                        value={paidAmount}
                        onChange={(e) => setPaidAmount(e.target.value)}
                        className="w-full pl-12 pr-4 py-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl text-2xl font-bold focus:ring-2 focus:ring-indigo-500 outline-none"
                        placeholder="0"
                      />
                    </div>
                  </div>
                )}
                <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl flex justify-between items-center">
                  <span className="font-bold">Kembalian</span>
                  <span className={`text-xl font-black ${change >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                    Rp {Math.max(0, change).toLocaleString()}
                  </span>
                </div>
                <button 
                  onClick={handleCheckout}
                  disabled={isProcessing || (paymentMethod === 'cash' && parseFloat(paidAmount) < total)}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold py-4 rounded-2xl shadow-lg transition-all flex items-center justify-center gap-2"
                >
                  {isProcessing ? <Loader2 className="animate-spin" /> : <><CreditCard size={20} /> Proses Transaksi</>}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Receipt Modal */}
      <AnimatePresence>
        {receipt && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-md" onClick={() => setReceipt(null)} />
            <motion.div 
              initial={{ y: 50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="relative bg-white w-full max-w-sm rounded-3xl overflow-hidden shadow-2xl"
            >
              <div className="p-8 text-slate-900">
                <div className="text-center mb-6">
                  <h2 className="text-2xl font-black uppercase tracking-widest">{settings?.store_name}</h2>
                  <p className="text-xs text-slate-500 mt-1">{settings?.store_address}</p>
                  <p className="text-xs text-slate-500">{settings?.store_phone}</p>
                </div>
                <div className="border-y border-dashed border-slate-300 py-4 mb-4 space-y-1 text-xs">
                  <div className="flex justify-between"><span>No. Invoice</span><span>{receipt.invoice_no}</span></div>
                  <div className="flex justify-between"><span>Tanggal</span><span>{new Date(receipt.created_at).toLocaleString()}</span></div>
                  <div className="flex justify-between"><span>Kasir</span><span>{receipt.cashier_name}</span></div>
                </div>
                <div className="space-y-3 mb-6">
                  {receipt.details.map((item: any) => (
                    <div key={item.id} className="text-sm">
                      <div className="flex justify-between font-medium">
                        <span>{item.product_name}</span>
                        <span>Rp {item.subtotal.toLocaleString()}</span>
                      </div>
                      <div className="text-xs text-slate-500">{item.quantity} x Rp {item.price.toLocaleString()}</div>
                    </div>
                  ))}
                </div>
                <div className="border-t border-dashed border-slate-300 pt-4 space-y-2 text-sm">
                  <div className="flex justify-between"><span>Subtotal</span><span>Rp {receipt.total_amount.toLocaleString()}</span></div>
                  <div className="flex justify-between"><span>Pajak ({receipt.tax > 0 ? settings?.tax_percentage : 0}%)</span><span>Rp {receipt.tax.toLocaleString()}</span></div>
                  <div className="flex justify-between font-black text-lg pt-2"><span>TOTAL</span><span>Rp {receipt.payable_amount.toLocaleString()}</span></div>
                  <div className="flex justify-between"><span>Bayar</span><span>Rp {receipt.paid_amount.toLocaleString()}</span></div>
                  <div className="flex justify-between"><span>Kembali</span><span>Rp {receipt.change_amount.toLocaleString()}</span></div>
                </div>
                <div className="text-center mt-8">
                  <p className="text-xs font-bold">Terima Kasih Atas Kunjungan Anda!</p>
                  <p className="text-[10px] text-slate-400 mt-1">Barang yang sudah dibeli tidak dapat ditukar/dikembalikan</p>
                </div>
              </div>
              <div className="p-4 bg-slate-50 flex flex-col gap-2">
                <div className="flex gap-2">
                  <button onClick={() => window.print()} className="flex-1 flex items-center justify-center gap-2 bg-slate-200 text-slate-700 py-3 rounded-xl font-bold text-sm"><Printer size={16} /> Cetak (Browser)</button>
                  <button onClick={handleThermalPrint} className="flex-1 flex items-center justify-center gap-2 bg-indigo-600 text-white py-3 rounded-xl font-bold text-sm"><Receipt size={16} /> Cetak Thermal</button>
                </div>
                <button onClick={() => setReceipt(null)} className="w-full bg-white border border-slate-200 py-3 rounded-xl font-bold text-sm">Tutup</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Mobile Cart FAB */}
      {mobileActiveView === 'products' && activeTab.items.length > 0 && (
        <motion.button
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          onClick={() => setMobileActiveView('cart')}
          className="fixed bottom-24 left-4 right-4 bg-indigo-600 text-white p-4 rounded-2xl shadow-2xl flex items-center justify-between lg:hidden z-30"
        >
          <div className="flex items-center gap-3">
            <div className="relative">
              <ShoppingCart size={24} />
              <span className="absolute -top-2 -right-2 bg-red-500 text-white text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center border-2 border-indigo-600">
                {activeTab.items.reduce((acc, item) => acc + item.quantity, 0)}
              </span>
            </div>
            <span className="font-bold">Lihat Keranjang</span>
          </div>
          <span className="font-bold">Rp {total.toLocaleString()}</span>
        </motion.button>
      )}
    </div>
  );
}
