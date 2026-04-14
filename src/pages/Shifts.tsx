import React, { useEffect, useState } from 'react';
import { 
  Clock, 
  Lock, 
  Unlock, 
  Banknote, 
  AlertCircle,
  CheckCircle2,
  TrendingUp
} from 'lucide-react';
import { useToast } from '../components/Toast';

export default function ShiftManagement() {
  const [currentShift, setCurrentShift] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [startingCash, setStartingCash] = useState('');
  const [endingCash, setEndingCash] = useState('');
  const { showToast } = useToast();

  const fetchShift = async () => {
    const res = await fetch('/api/shifts/current');
    const data = await res.json();
    setCurrentShift(data);
    setLoading(false);
  };

  useEffect(() => {
    fetchShift();
  }, []);

  const openShift = async () => {
    if (!startingCash) return showToast('Masukkan modal awal!', 'error');
    const res = await fetch('/api/shifts/open', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ starting_cash: parseFloat(startingCash) })
    });
    if (res.ok) {
      showToast('Shift berhasil dibuka', 'success');
      fetchShift();
    }
  };

  const closeShift = async () => {
    if (!endingCash) return showToast('Masukkan uang akhir!', 'error');
    const res = await fetch('/api/shifts/close', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ending_cash: parseFloat(endingCash) })
    });
    if (res.ok) {
      showToast('Shift berhasil ditutup', 'success');
      setCurrentShift(null);
      setEndingCash('');
      setStartingCash('');
      fetchShift();
    }
  };

  if (loading) return <div className="flex items-center justify-center h-full"><Clock className="animate-spin" /></div>;

  return (
    <div className="max-w-2xl mx-auto space-y-8 pb-20 md:pb-6">
      <div className="text-center">
        <h1 className="text-3xl font-black tracking-tight">Manajemen Shift</h1>
        <p className="text-slate-500 mt-2">Kelola waktu kerja dan rekonsiliasi kasir.</p>
      </div>

      {!currentShift ? (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-xl text-center"
        >
          <div className="w-20 h-20 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 rounded-3xl flex items-center justify-center mx-auto mb-6">
            <Unlock size={40} />
          </div>
          <h3 className="text-xl font-bold mb-2">Buka Shift Baru</h3>
          <p className="text-slate-500 text-sm mb-8">Masukkan jumlah modal awal di dalam laci kas sebelum memulai transaksi.</p>
          
          <div className="max-w-xs mx-auto space-y-4">
            <div className="relative">
              <Banknote className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
              <input 
                type="number" 
                value={startingCash}
                onChange={(e) => setStartingCash(e.target.value)}
                placeholder="Modal Awal (Rp)"
                className="w-full pl-12 pr-4 py-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl font-bold focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>
            <button 
              onClick={openShift}
              className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-black shadow-lg shadow-indigo-200 dark:shadow-none hover:bg-indigo-700 transition-all"
            >
              Mulai Shift
            </button>
          </div>
        </motion.div>
      ) : (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          <div className="bg-emerald-500 text-white p-8 rounded-[2.5rem] shadow-xl relative overflow-hidden">
            <div className="relative z-10 flex items-center justify-between">
              <div>
                <p className="text-emerald-100 text-xs font-black uppercase tracking-widest mb-1">Shift Aktif</p>
                <h2 className="text-3xl font-black">Sedang Bertugas</h2>
                <div className="flex items-center gap-2 mt-4 text-emerald-100 text-sm font-bold">
                  <Clock size={16} />
                  Mulai: {new Date(currentShift.start_time).toLocaleTimeString()}
                </div>
              </div>
              <CheckCircle2 size={80} className="opacity-20" />
            </div>
            <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-white/10 rounded-full blur-3xl" />
          </div>

          <div className="grid grid-cols-2 gap-6">
            <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Modal Awal</p>
              <h4 className="text-xl font-black">Rp {currentShift.starting_cash.toLocaleString()}</h4>
            </div>
            <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Estimasi Kas</p>
              <div className="flex items-center gap-2">
                <h4 className="text-xl font-black text-indigo-600">Rp {(currentShift.starting_cash + 1250000).toLocaleString()}</h4>
                <TrendingUp size={16} className="text-emerald-500" />
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-xl">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 bg-rose-50 dark:bg-rose-900/20 text-rose-600 rounded-xl">
                <Lock size={20} />
              </div>
              <h3 className="font-bold">Tutup Shift & Rekonsiliasi</h3>
            </div>
            
            <div className="space-y-6">
              <div className="p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-100 dark:border-amber-800 rounded-2xl flex gap-3">
                <AlertCircle className="text-amber-600 flex-shrink-0" size={20} />
                <p className="text-xs text-amber-700 dark:text-amber-400 font-medium">
                  Pastikan Anda telah menghitung semua uang tunai di laci kas sebelum menutup shift.
                </p>
              </div>

              <div className="space-y-4">
                <div className="relative">
                  <Banknote className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                  <input 
                    type="number" 
                    value={endingCash}
                    onChange={(e) => setEndingCash(e.target.value)}
                    placeholder="Total Uang Akhir (Rp)"
                    className="w-full pl-12 pr-4 py-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl font-bold focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                </div>
                <button 
                  onClick={closeShift}
                  className="w-full py-4 bg-rose-600 text-white rounded-2xl font-black shadow-lg shadow-rose-200 dark:shadow-none hover:bg-rose-700 transition-all"
                >
                  Tutup Shift Sekarang
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}

import { motion } from 'motion/react';
