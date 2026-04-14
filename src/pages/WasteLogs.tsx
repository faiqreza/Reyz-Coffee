import React, { useEffect, useState } from 'react';
import { 
  Trash2, 
  Plus, 
  Search, 
  AlertTriangle,
  Calendar,
  Package
} from 'lucide-react';
import { format } from 'date-fns';
import { id } from 'date-fns/locale';
import { useToast } from '../components/Toast';

export default function WasteLogs() {
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({ product_id: '', quantity: '', reason: '' });
  const { showToast } = useToast();

  useEffect(() => {
    fetch('/api/products')
      .then(res => res.json())
      .then(data => {
        setProducts(data);
        setLoading(false);
      });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/inventory/waste', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        product_id: parseInt(formData.product_id),
        quantity: parseFloat(formData.quantity),
        reason: formData.reason
      })
    });

    if (res.ok) {
      showToast('Laporan waste berhasil disimpan', 'success');
      setIsModalOpen(false);
      setFormData({ product_id: '', quantity: '', reason: '' });
    }
  };

  if (loading) return <div className="flex items-center justify-center h-full"><Trash2 className="animate-spin" /></div>;

  return (
    <div className="space-y-6 pb-20 md:pb-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Inventory Waste Log</h1>
          <p className="text-slate-500 text-sm">Catat produk yang rusak, kadaluarsa, atau terbuang.</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-2 px-4 py-2 bg-rose-600 text-white rounded-xl font-bold text-sm shadow-lg shadow-rose-200 dark:shadow-none hover:bg-rose-700 transition-all"
        >
          <Plus size={18} />
          Catat Waste
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="p-8 text-center py-20">
            <Trash2 size={48} strokeWidth={1} className="mx-auto mb-4 text-slate-300" />
            <h3 className="font-bold text-lg">Belum ada riwayat waste</h3>
            <p className="text-slate-500 text-sm max-w-xs mx-auto mt-2">Gunakan tombol di atas untuk mencatat produk yang terbuang.</p>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-amber-50 dark:bg-amber-900/20 p-6 rounded-3xl border border-amber-100 dark:border-amber-800">
            <div className="flex items-center gap-3 mb-4">
              <AlertTriangle className="text-amber-600" size={20} />
              <h4 className="font-bold text-amber-900 dark:text-amber-400">Penting</h4>
            </div>
            <p className="text-xs text-amber-700 dark:text-amber-500 leading-relaxed">
              Pencatatan waste akan secara otomatis mengurangi stok produk di sistem. Pastikan data yang dimasukkan akurat untuk laporan HPP yang tepat.
            </p>
          </div>
        </div>
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm" onClick={() => setIsModalOpen(false)} />
          <div className="relative bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl overflow-hidden shadow-2xl">
            <div className="p-6 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="font-bold">Catat Waste Baru</h3>
              <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full">
                <Plus size={20} className="rotate-45" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-slate-400">Pilih Produk</label>
                <select 
                  required
                  value={formData.product_id}
                  onChange={(e) => setFormData({ ...formData, product_id: e.target.value })}
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border-none rounded-xl text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">Pilih Produk...</option>
                  {products.map(p => (
                    <option key={p.id} value={p.id}>{p.name} (Stok: {p.stock})</option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-slate-400">Jumlah Waste</label>
                <input 
                  required
                  type="number"
                  step="0.01"
                  value={formData.quantity}
                  onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                  placeholder="0.00"
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border-none rounded-xl text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-slate-400">Alasan</label>
                <textarea 
                  required
                  value={formData.reason}
                  onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                  placeholder="Contoh: Kadaluarsa, Rusak saat pengiriman..."
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border-none rounded-xl text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500 h-24 resize-none"
                />
              </div>
              <button 
                type="submit"
                className="w-full py-4 bg-rose-600 text-white rounded-2xl font-black shadow-lg shadow-rose-200 dark:shadow-none hover:bg-rose-700 transition-all mt-4"
              >
                Simpan Laporan
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
