import React, { useEffect, useState } from 'react';
import { 
  RotateCcw, 
  CheckCircle2, 
  XCircle, 
  Search, 
  Filter,
  Eye,
  AlertCircle
} from 'lucide-react';
import { format } from 'date-fns';
import { id } from 'date-fns/locale';
import { useToast } from '../components/Toast';

export default function Refunds() {
  const [refunds, setRefunds] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRefund, setSelectedRefund] = useState<any>(null);
  const { showToast } = useToast();

  const fetchRefunds = () => {
    setLoading(true);
    fetch('/api/refunds')
      .then(res => res.json())
      .then(data => {
        setRefunds(data);
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchRefunds();
  }, []);

  const handleAction = async (id: number, action: 'approve' | 'reject') => {
    try {
      const res = await fetch(`/api/refunds/${id}/${action}`, { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        showToast(data.message, 'success');
        fetchRefunds();
        if (selectedRefund?.id === id) setSelectedRefund(null);
      } else {
        showToast(data.error, 'error');
      }
    } catch (err) {
      showToast('Terjadi kesalahan', 'error');
    }
  };

  const viewDetails = async (id: number) => {
    const res = await fetch(`/api/refunds/${id}`);
    const data = await res.json();
    setSelectedRefund(data);
  };

  const filteredRefunds = refunds.filter(r => 
    r.invoice_no.toLowerCase().includes(searchTerm.toLowerCase()) ||
    r.requester_name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading && refunds.length === 0) return <div className="flex items-center justify-center h-full"><RotateCcw className="animate-spin" /></div>;

  return (
    <div className="space-y-6 pb-20 md:pb-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Manajemen Refund</h1>
          <p className="text-slate-500 text-sm">Setujui atau tolak permintaan pengembalian dana dari kasir.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex flex-col md:flex-row gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <input 
                  type="text" 
                  placeholder="Cari invoice atau kasir..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-12 pr-4 py-3 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none text-sm font-medium"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/50">
                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">Invoice</th>
                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">Kasir</th>
                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">Total</th>
                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">Status</th>
                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredRefunds.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex flex-col">
                          <span className="text-sm font-bold">{r.invoice_no}</span>
                          <span className="text-[10px] text-slate-400 font-bold">{format(new Date(r.created_at), 'dd MMM yyyy HH:mm')}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-sm font-medium">{r.requester_name}</span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-sm font-black text-rose-600">Rp {r.amount.toLocaleString('id-ID')}</span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                          r.status === 'pending' ? 'bg-amber-100 text-amber-600' :
                          r.status === 'approved' ? 'bg-emerald-100 text-emerald-600' :
                          'bg-rose-100 text-rose-600'
                        }`}>
                          {r.status}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <button 
                          onClick={() => viewDetails(r.id)}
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
          </div>
        </div>

        <div className="space-y-6">
          {selectedRefund ? (
            <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden sticky top-6">
              <div className="p-6 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-xl font-black tracking-tight">Detail Refund</h3>
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">ID #{selectedRefund.id}</p>
                  </div>
                  <button onClick={() => setSelectedRefund(null)} className="p-2 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full">
                    <XCircle size={20} />
                  </button>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Invoice:</span>
                    <span className="font-bold">{selectedRefund.invoice_no}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Alasan:</span>
                    <span className="font-bold text-rose-600 italic">"{selectedRefund.reason}"</span>
                  </div>
                </div>
              </div>

              <div className="p-6 space-y-4 max-h-[400px] overflow-y-auto">
                {selectedRefund.details.map((item: any, i: number) => (
                  <div key={i} className="flex justify-between items-center">
                    <div className="flex-1">
                      <p className="text-sm font-bold">{item.product_name}</p>
                      <p className="text-[10px] text-slate-400">x{item.quantity}</p>
                    </div>
                    <span className="text-sm font-bold">Rp {item.amount.toLocaleString('id-ID')}</span>
                  </div>
                ))}
              </div>

              <div className="p-6 border-t border-slate-100 dark:border-slate-800 space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-sm font-bold">Total Refund</span>
                  <span className="text-xl font-black text-rose-600">Rp {selectedRefund.amount.toLocaleString('id-ID')}</span>
                </div>

                {selectedRefund.status === 'pending' && (
                  <div className="grid grid-cols-2 gap-3">
                    <button 
                      onClick={() => handleAction(selectedRefund.id, 'reject')}
                      className="py-3 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-2xl font-black text-xs hover:bg-rose-50 hover:text-rose-600 transition-all"
                    >
                      Tolak
                    </button>
                    <button 
                      onClick={() => handleAction(selectedRefund.id, 'approve')}
                      className="py-3 bg-emerald-500 text-white rounded-2xl font-black text-xs shadow-lg shadow-emerald-200 dark:shadow-none hover:bg-emerald-600 transition-all flex items-center justify-center gap-2"
                    >
                      <CheckCircle2 size={16} />
                      Setujui
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-slate-50 dark:bg-slate-900/50 rounded-[2.5rem] border border-dashed border-slate-200 dark:border-slate-800 p-12 text-center">
              <RotateCcw size={48} strokeWidth={1} className="mx-auto mb-4 text-slate-300" />
              <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">Pilih refund untuk melihat detail</p>
            </div>
          )}

          <div className="bg-indigo-50 dark:bg-indigo-900/20 p-6 rounded-3xl border border-indigo-100 dark:border-indigo-800">
            <div className="flex items-center gap-3 mb-4">
              <AlertCircle className="text-indigo-600" size={20} />
              <h4 className="font-bold text-indigo-900 dark:text-indigo-400">Info Persetujuan</h4>
            </div>
            <p className="text-xs text-indigo-700 dark:text-indigo-500 leading-relaxed">
              Persetujuan refund akan secara otomatis mengembalikan stok produk ke inventaris dan mencatat aksi ini di audit log.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
