import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Users, 
  CheckCircle2, 
  Clock, 
  AlertCircle,
  Plus,
  Search,
  Filter
} from 'lucide-react';
import { useSocket } from '../hooks/useSocket';

interface Table {
  id: number;
  name: string;
  status: 'available' | 'occupied' | 'dirty' | 'reserved';
  capacity: number;
}

export default function Tables() {
  const [tables, setTables] = useState<Table[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const { socket } = useSocket();

  const fetchTables = () => {
    fetch('/api/tables')
      .then(res => res.json())
      .then(data => {
        setTables(data);
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchTables();

    if (socket) {
      socket.on('table_update', ({ id, status }) => {
        setTables(prev => prev.map(t => t.id === Number(id) ? { ...t, status } : t));
      });
    }

    return () => {
      socket?.off('table_update');
    };
  }, [socket]);

  const updateStatus = async (id: number, status: string) => {
    await fetch(`/api/tables/${id}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'available': return 'bg-emerald-500';
      case 'occupied': return 'bg-indigo-500';
      case 'dirty': return 'bg-amber-500';
      case 'reserved': return 'bg-rose-500';
      default: return 'bg-slate-500';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'available': return 'Tersedia';
      case 'occupied': return 'Terisi';
      case 'dirty': return 'Kotor';
      case 'reserved': return 'Dipesan';
      default: return status;
    }
  };

  const filteredTables = tables.filter(t => filter === 'all' || t.status === filter);

  if (loading) return (
    <div className="flex items-center justify-center h-full">
      <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
    </div>
  );

  return (
    <div className="space-y-6 pb-20 md:pb-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Manajemen Meja</h1>
          <p className="text-slate-500 text-sm">Kelola status meja dan reservasi secara real-time.</p>
        </div>
        <div className="flex items-center gap-2">
          <button className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl font-bold text-sm shadow-lg shadow-indigo-200 dark:shadow-none hover:bg-indigo-700 transition-all">
            <Plus size={18} />
            Tambah Meja
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {['all', 'available', 'occupied', 'dirty', 'reserved'].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all ${
              filter === f 
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-md' 
                : 'bg-white dark:bg-slate-900 text-slate-500 border border-slate-200 dark:border-slate-800'
            }`}
          >
            {f === 'all' ? 'Semua' : getStatusLabel(f)}
          </button>
        ))}
      </div>

      {/* Tables Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
        <AnimatePresence mode="popLayout">
          {filteredTables.map((table) => (
            <motion.div
              layout
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              key={table.id}
              className="relative group"
            >
              <div className={`
                aspect-square rounded-[2rem] p-6 flex flex-col items-center justify-center gap-3 transition-all duration-300 border-2
                ${table.status === 'available' ? 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800 hover:border-emerald-500' : ''}
                ${table.status === 'occupied' ? 'bg-indigo-50 dark:bg-indigo-900/20 border-indigo-200 dark:border-indigo-800' : ''}
                ${table.status === 'dirty' ? 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800' : ''}
                ${table.status === 'reserved' ? 'bg-rose-50 dark:bg-rose-900/20 border-rose-200 dark:border-rose-800' : ''}
              `}>
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-lg ${getStatusColor(table.status)}`}>
                  <Users size={24} />
                </div>
                <div className="text-center">
                  <h3 className="font-black text-lg tracking-tight">{table.name}</h3>
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Kapasitas: {table.capacity}</p>
                </div>
                
                <div className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                  table.status === 'available' ? 'bg-emerald-100 text-emerald-600' :
                  table.status === 'occupied' ? 'bg-indigo-100 text-indigo-600' :
                  table.status === 'dirty' ? 'bg-amber-100 text-amber-600' :
                  'bg-rose-100 text-rose-600'
                }`}>
                  {getStatusLabel(table.status)}
                </div>

                {/* Quick Actions Overlay */}
                <div className="absolute inset-0 bg-slate-900/90 rounded-[2rem] opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2 p-4">
                  {table.status === 'dirty' && (
                    <button 
                      onClick={() => updateStatus(table.id, 'available')}
                      className="w-full py-2 bg-emerald-500 text-white rounded-xl text-xs font-bold hover:bg-emerald-600 transition-colors"
                    >
                      Selesai Bersihkan
                    </button>
                  )}
                  {table.status === 'available' && (
                    <>
                      <button 
                        onClick={() => updateStatus(table.id, 'occupied')}
                        className="w-full py-2 bg-indigo-500 text-white rounded-xl text-xs font-bold hover:bg-indigo-600 transition-colors"
                      >
                        Check In
                      </button>
                      <button 
                        onClick={() => updateStatus(table.id, 'reserved')}
                        className="w-full py-2 bg-rose-500 text-white rounded-xl text-xs font-bold hover:bg-rose-600 transition-colors"
                      >
                        Reservasi
                      </button>
                    </>
                  )}
                  {table.status === 'occupied' && (
                    <button 
                      onClick={() => updateStatus(table.id, 'dirty')}
                      className="w-full py-2 bg-amber-500 text-white rounded-xl text-xs font-bold hover:bg-amber-600 transition-colors"
                    >
                      Check Out
                    </button>
                  )}
                  {table.status === 'reserved' && (
                    <button 
                      onClick={() => updateStatus(table.id, 'occupied')}
                      className="w-full py-2 bg-indigo-500 text-white rounded-xl text-xs font-bold hover:bg-indigo-600 transition-colors"
                    >
                      Tamu Datang
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Stats Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-8">
        {[
          { label: 'Total Meja', value: tables.length, icon: Filter, color: 'text-slate-600' },
          { label: 'Tersedia', value: tables.filter(t => t.status === 'available').length, icon: CheckCircle2, color: 'text-emerald-600' },
          { label: 'Terisi', value: tables.filter(t => t.status === 'occupied').length, icon: Clock, color: 'text-indigo-600' },
          { label: 'Perlu Bersih', value: tables.filter(t => t.status === 'dirty').length, icon: AlertCircle, color: 'text-amber-600' },
        ].map((stat, i) => (
          <div key={i} className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center gap-4">
            <div className={`p-2 rounded-lg bg-slate-50 dark:bg-slate-800 ${stat.color}`}>
              <stat.icon size={20} />
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{stat.label}</p>
              <p className="text-xl font-black">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
