import React, { useState, useEffect } from 'react';
import { 
  FileText, 
  Download, 
  Calendar, 
  Search, 
  ChevronRight, 
  Printer,
  Eye,
  ArrowUpRight,
  ArrowDownRight,
  RotateCcw,
  Plus,
  Minus,
  AlertCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useToast } from '../components/Toast';

export default function Reports() {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTransaction, setSelectedTransaction] = useState<any>(null);
  const [filter, setFilter] = useState('all');
  const [showRefundModal, setShowRefundModal] = useState(false);
  const [refundItems, setRefundItems] = useState<any[]>([]);
  const [refundReason, setRefundReason] = useState('');
  const { showToast } = useToast();

  useEffect(() => {
    fetch('/api/transactions')
      .then(res => res.json())
      .then(data => {
        setTransactions(data);
        setLoading(false);
      });
  }, []);

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR' }).format(val);
  };

  const handleViewDetails = async (id: number) => {
    const res = await fetch(`/api/transactions/${id}`);
    const data = await res.json();
    setSelectedTransaction(data);
  };

  const openRefundModal = () => {
    setRefundItems(selectedTransaction.details.map((item: any) => ({
      ...item,
      refundQuantity: 0
    })));
    setRefundReason('');
    setShowRefundModal(true);
  };

  const updateRefundQty = (productId: number, delta: number) => {
    setRefundItems(prev => prev.map(item => {
      if (item.product_id === productId) {
        const newQty = Math.max(0, Math.min(item.quantity, item.refundQuantity + delta));
        return { ...item, refundQuantity: newQty };
      }
      return item;
    }));
  };

  const submitRefundRequest = async () => {
    const itemsToRefund = refundItems.filter(item => item.refundQuantity > 0);
    if (itemsToRefund.length === 0) {
      showToast('Pilih minimal satu item untuk di-refund', 'error');
      return;
    }
    if (!refundReason) {
      showToast('Alasan refund harus diisi', 'error');
      return;
    }

    const totalRefundAmount = itemsToRefund.reduce((acc, item) => acc + (item.price * item.refundQuantity), 0);

    try {
      const res = await fetch('/api/refunds/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transaction_id: selectedTransaction.id,
          reason: refundReason,
          total_amount: totalRefundAmount,
          items: itemsToRefund.map(item => ({
            product_id: item.product_id,
            quantity: item.refundQuantity,
            amount: item.price * item.refundQuantity
          }))
        })
      });

      if (res.ok) {
        showToast('Permintaan refund berhasil diajukan', 'success');
        setShowRefundModal(false);
        setSelectedTransaction(null);
      } else {
        showToast('Gagal mengajukan refund', 'error');
      }
    } catch (err) {
      showToast('Terjadi kesalahan', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Laporan Penjualan</h1>
          <p className="text-slate-500">Pantau riwayat transaksi dan performa bisnis Anda.</p>
        </div>
        <div className="flex gap-2">
          <button className="flex items-center gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-4 py-2 rounded-xl text-sm font-bold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
            <Download size={18} />
            Export Excel
          </button>
          <button className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-bold hover:bg-indigo-700 transition-colors">
            <Printer size={18} />
            Cetak Laporan
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-sm text-slate-500 font-medium">Total Transaksi</p>
          <h3 className="text-2xl font-bold mt-1">{transactions.length}</h3>
          <div className="flex items-center gap-1 text-emerald-600 text-xs font-bold mt-2">
            <ArrowUpRight size={14} />
            <span>+12% dari bulan lalu</span>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-sm text-slate-500 font-medium">Rata-rata Transaksi</p>
          <h3 className="text-2xl font-bold mt-1">
            {transactions.length > 0 
              ? formatCurrency(transactions.reduce((acc, t) => acc + t.payable_amount, 0) / transactions.length)
              : 'Rp 0'
            }
          </h3>
          <div className="flex items-center gap-1 text-emerald-600 text-xs font-bold mt-2">
            <ArrowUpRight size={14} />
            <span>+5% dari bulan lalu</span>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-sm text-slate-500 font-medium">Total Pajak Terkumpul</p>
          <h3 className="text-2xl font-bold mt-1">
            {formatCurrency(transactions.reduce((acc, t) => acc + t.tax, 0))}
          </h3>
          <div className="flex items-center gap-1 text-slate-400 text-xs font-bold mt-2">
            <span>Berdasarkan semua transaksi</span>
          </div>
        </div>
      </div>

      {/* Transactions List (Table on Desktop, Cards on Mobile) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <h3 className="font-bold text-lg">Riwayat Transaksi</h3>
          <div className="flex items-center gap-4">
            <div className="relative flex-1 md:flex-none">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input 
                type="text" 
                placeholder="Cari invoice..."
                className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border-none rounded-xl text-sm outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <select className="bg-slate-50 dark:bg-slate-800 border-none rounded-xl text-sm outline-none px-4 py-2">
              <option>Semua Waktu</option>
              <option>Hari Ini</option>
              <option>Minggu Ini</option>
              <option>Bulan Ini</option>
            </select>
          </div>
        </div>

        {/* Desktop Table View */}
        <div className="hidden lg:block overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Invoice</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Tanggal</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Kasir</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Total</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr><td colSpan={6} className="px-6 py-10 text-center text-slate-500">Memuat data transaksi...</td></tr>
              ) : transactions.length === 0 ? (
                <tr><td colSpan={6} className="px-6 py-10 text-center text-slate-500">Belum ada transaksi</td></tr>
              ) : transactions.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors group">
                  <td className="px-6 py-4 font-bold text-indigo-600">{t.invoice_no}</td>
                  <td className="px-6 py-4 text-sm text-slate-500">{new Date(t.created_at).toLocaleString()}</td>
                  <td className="px-6 py-4 text-sm font-medium">{t.cashier_name}</td>
                  <td className="px-6 py-4 font-bold">{formatCurrency(t.payable_amount)}</td>
                  <td className="px-6 py-4">
                    <span className="px-3 py-1 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 text-xs font-bold rounded-full">Selesai</span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button 
                      onClick={() => handleViewDetails(t.id)}
                      className="p-2 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 text-indigo-600 rounded-lg transition-colors"
                    >
                      <Eye size={18} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Card View */}
        <div className="lg:hidden divide-y divide-slate-100 dark:divide-slate-800">
          {loading ? (
            <div className="p-6 text-center text-slate-500">Memuat data transaksi...</div>
          ) : transactions.length === 0 ? (
            <div className="p-6 text-center text-slate-500">Belum ada transaksi</div>
          ) : transactions.map((t) => (
            <div key={t.id} className="p-4 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors" onClick={() => handleViewDetails(t.id)}>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-bold text-indigo-600 text-sm">{t.invoice_no}</span>
                  <span className="px-2 py-0.5 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold rounded-full">Selesai</span>
                </div>
                <p className="text-xs text-slate-500">{new Date(t.created_at).toLocaleString()}</p>
                <p className="text-xs font-medium mt-1">Kasir: {t.cashier_name}</p>
              </div>
              <div className="text-right">
                <p className="font-bold text-sm">{formatCurrency(t.payable_amount)}</p>
                <ChevronRight size={16} className="text-slate-400 ml-auto mt-2" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Details Modal */}
      <AnimatePresence>
        {selectedTransaction && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm" onClick={() => setSelectedTransaction(null)} />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="relative bg-white dark:bg-slate-900 w-full max-w-2xl rounded-3xl overflow-hidden shadow-2xl"
            >
              <div className="p-6 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <h3 className="font-bold text-xl">Detail Transaksi {selectedTransaction.invoice_no}</h3>
                <button onClick={() => setSelectedTransaction(null)} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full">
                  <ChevronRight size={20} className="rotate-90" />
                </button>
              </div>
              <div className="p-8 space-y-6">
                <div className="grid grid-cols-2 gap-8 text-sm">
                  <div className="space-y-1">
                    <p className="text-slate-500 font-medium">Informasi Transaksi</p>
                    <p className="font-bold">Invoice: {selectedTransaction.invoice_no}</p>
                    <p>Tanggal: {new Date(selectedTransaction.created_at).toLocaleString()}</p>
                    <p>Kasir: {selectedTransaction.cashier_name}</p>
                  </div>
                  <div className="space-y-1 text-right">
                    <p className="text-slate-500 font-medium">Ringkasan Pembayaran</p>
                    <p className="font-bold text-indigo-600 text-lg">Total: {formatCurrency(selectedTransaction.payable_amount)}</p>
                    <p>Bayar: {formatCurrency(selectedTransaction.paid_amount)}</p>
                    <p>Kembali: {formatCurrency(selectedTransaction.change_amount)}</p>
                  </div>
                </div>

                <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl overflow-hidden">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-700">
                        <th className="px-4 py-3 font-bold">Produk</th>
                        <th className="px-4 py-3 font-bold text-center">Qty</th>
                        <th className="px-4 py-3 font-bold text-right">Harga</th>
                        <th className="px-4 py-3 font-bold text-right">Subtotal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                      {selectedTransaction.details.map((item: any) => (
                        <tr key={item.id}>
                          <td className="px-4 py-3">{item.product_name}</td>
                          <td className="px-4 py-3 text-center">{item.quantity}</td>
                          <td className="px-4 py-3 text-right">{formatCurrency(item.price)}</td>
                          <td className="px-4 py-3 text-right font-bold">{formatCurrency(item.subtotal)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-slate-100 dark:bg-slate-800 font-bold">
                        <td colSpan={3} className="px-4 py-3 text-right">Subtotal</td>
                        <td className="px-4 py-3 text-right">{formatCurrency(selectedTransaction.total_amount)}</td>
                      </tr>
                      <tr className="bg-slate-100 dark:bg-slate-800 font-bold">
                        <td colSpan={3} className="px-4 py-3 text-right">Pajak</td>
                        <td className="px-4 py-3 text-right">{formatCurrency(selectedTransaction.tax)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
              <div className="p-6 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 flex gap-4">
                <button className="flex-1 bg-indigo-600 text-white py-3 rounded-xl font-bold flex items-center justify-center gap-2"><Printer size={18} /> Cetak Struk</button>
                <button 
                  onClick={openRefundModal}
                  className="flex-1 bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 border border-rose-100 dark:border-rose-800 py-3 rounded-xl font-bold flex items-center justify-center gap-2"
                >
                  <RotateCcw size={18} /> Refund
                </button>
                <button onClick={() => setSelectedTransaction(null)} className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 py-3 rounded-xl font-bold">Tutup</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Refund Request Modal */}
      <AnimatePresence>
        {showRefundModal && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm" onClick={() => setShowRefundModal(false)} />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="relative bg-white dark:bg-slate-900 w-full max-w-lg rounded-3xl overflow-hidden shadow-2xl"
            >
              <div className="p-6 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <h3 className="font-bold text-xl">Ajukan Refund</h3>
                <button onClick={() => setShowRefundModal(false)} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full">
                  <ChevronRight size={20} className="rotate-90" />
                </button>
              </div>
              <div className="p-6 space-y-6">
                <div className="space-y-4 max-h-[300px] overflow-y-auto pr-2">
                  {refundItems.map((item) => (
                    <div key={item.product_id} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/50 rounded-2xl">
                      <div className="flex-1">
                        <p className="text-sm font-bold">{item.product_name}</p>
                        <p className="text-[10px] text-slate-400">Tersedia: {item.quantity}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <button 
                          onClick={() => updateRefundQty(item.product_id, -1)}
                          className="w-8 h-8 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-slate-100 transition-colors"
                        >
                          <Minus size={14} />
                        </button>
                        <span className="w-6 text-center font-black text-sm">{item.refundQuantity}</span>
                        <button 
                          onClick={() => updateRefundQty(item.product_id, 1)}
                          className="w-8 h-8 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-slate-100 transition-colors"
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-slate-400">Alasan Refund</label>
                  <textarea 
                    value={refundReason}
                    onChange={(e) => setRefundReason(e.target.value)}
                    placeholder="Contoh: Barang rusak, Salah input, dll..."
                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500 h-24 resize-none"
                  />
                </div>

                <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-2xl border border-amber-100 dark:border-amber-800 flex gap-3">
                  <AlertCircle className="text-amber-600 flex-shrink-0" size={20} />
                  <p className="text-[10px] text-amber-700 dark:text-amber-500 leading-relaxed font-medium">
                    Permintaan refund memerlukan persetujuan Admin. Setelah disetujui, stok akan otomatis kembali dan dana dianggap keluar.
                  </p>
                </div>
              </div>
              <div className="p-6 border-t border-slate-200 dark:border-slate-800 flex gap-4">
                <button 
                  onClick={submitRefundRequest}
                  className="flex-1 bg-rose-600 text-white py-4 rounded-2xl font-black shadow-lg shadow-rose-200 dark:shadow-none hover:bg-rose-700 transition-all"
                >
                  Ajukan Refund (Rp {refundItems.reduce((acc, item) => acc + (item.price * item.refundQuantity), 0).toLocaleString('id-ID')})
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
