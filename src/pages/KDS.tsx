import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Clock, 
  CheckCircle2, 
  ChefHat,
  AlertCircle,
  Timer
} from 'lucide-react';
import { useSocket } from '../hooks/useSocket';
import { formatDistanceToNow } from 'date-fns';
import { id } from 'date-fns/locale';

interface Order {
  id: string;
  table_id: string;
  items: any[];
  status: 'pending' | 'preparing' | 'ready' | 'served';
  created_at: Date;
}

export default function KDS() {
  const [orders, setOrders] = useState<Order[]>([]);
  const { socket } = useSocket();

  useEffect(() => {
    if (socket) {
      socket.on('kds_update', (data) => {
        if (data.type === 'NEW_ORDER') {
          const newOrder: Order = {
            id: Math.random().toString(36).substr(2, 9),
            table_id: data.table_id,
            items: data.items,
            status: 'pending',
            created_at: new Date()
          };
          setOrders(prev => [...prev, newOrder]);
        }
      });
    }

    return () => {
      socket?.off('kds_update');
    };
  }, [socket]);

  const updateStatus = (id: string, status: Order['status']) => {
    setOrders(prev => prev.map(o => o.id === id ? { ...o, status } : o));
    if (status === 'served') {
      setTimeout(() => {
        setOrders(prev => prev.filter(o => o.id !== id));
      }, 3000);
    }
  };

  return (
    <div className="h-[calc(100vh-120px)] flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-600 text-white rounded-2xl shadow-lg shadow-indigo-200 dark:shadow-none">
            <ChefHat size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight">Kitchen Display System</h1>
            <p className="text-slate-500 text-sm font-bold uppercase tracking-widest">Antrean Pesanan Aktif</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
            <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
            <span className="text-xs font-bold uppercase tracking-wider">Live Connection</span>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-x-auto pb-4 flex gap-6">
        <AnimatePresence mode="popLayout">
          {orders.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-300">
              <ChefHat size={80} strokeWidth={1} className="mb-4 opacity-20" />
              <p className="font-black uppercase tracking-widest">Belum ada pesanan masuk</p>
            </div>
          ) : orders.map((order) => (
            <motion.div
              layout
              initial={{ opacity: 0, x: 50 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, scale: 0.9 }}
              key={order.id}
              className="w-80 flex-shrink-0 flex flex-col bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden"
            >
              <div className={`p-6 ${
                order.status === 'pending' ? 'bg-rose-500' :
                order.status === 'preparing' ? 'bg-amber-500' :
                'bg-emerald-500'
              } text-white`}>
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-2xl font-black tracking-tight">Meja {order.table_id || 'TA'}</h3>
                    <p className="text-[10px] font-black uppercase tracking-widest opacity-80">Order #{order.id}</p>
                  </div>
                  <div className="bg-white/20 p-2 rounded-xl backdrop-blur-md">
                    <Timer size={20} />
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs font-bold">
                  <Clock size={14} />
                  {formatDistanceToNow(order.created_at, { addSuffix: true, locale: id })}
                </div>
              </div>

              <div className="flex-1 p-6 space-y-4 overflow-y-auto">
                {order.items.map((item, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-black text-indigo-600 flex-shrink-0">
                      {item.quantity}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold leading-tight">{item.name}</p>
                      {item.notes && <p className="text-[10px] text-rose-500 font-bold mt-1 italic">Note: {item.notes}</p>}
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-6 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800">
                {order.status === 'pending' && (
                  <button 
                    onClick={() => updateStatus(order.id, 'preparing')}
                    className="w-full py-4 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-2xl font-black text-sm shadow-lg transition-all active:scale-95"
                  >
                    Mulai Masak
                  </button>
                )}
                {order.status === 'preparing' && (
                  <button 
                    onClick={() => updateStatus(order.id, 'ready')}
                    className="w-full py-4 bg-amber-500 text-white rounded-2xl font-black text-sm shadow-lg transition-all active:scale-95"
                  >
                    Pesanan Siap
                  </button>
                )}
                {order.status === 'ready' && (
                  <button 
                    onClick={() => updateStatus(order.id, 'served')}
                    className="w-full py-4 bg-emerald-500 text-white rounded-2xl font-black text-sm shadow-lg transition-all active:scale-95 flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 size={18} />
                    Sajikan
                  </button>
                )}
                {order.status === 'served' && (
                  <div className="text-center py-4 text-emerald-600 font-black text-sm animate-bounce">
                    PESANAN SELESAI!
                  </div>
                )}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
