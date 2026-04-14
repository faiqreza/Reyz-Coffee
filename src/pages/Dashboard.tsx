import React, { useEffect, useState } from 'react';
import { 
  TrendingUp, 
  Users, 
  ShoppingBag, 
  AlertTriangle,
  History,
  Activity
} from 'lucide-react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie
} from 'recharts';
import { useSocket } from '../hooks/useSocket';
import { formatDistanceToNow } from 'date-fns';
import { id } from 'date-fns/locale';

export default function Dashboard() {
  const [stats, setStats] = useState<any>(null);
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { socket } = useSocket();

  const fetchStats = () => {
    fetch('/api/stats')
      .then(res => res.json())
      .then(data => {
        setStats(data);
        setLoading(false);
      });
  };

  const fetchLogs = () => {
    fetch('/api/audit-logs')
      .then(res => res.json())
      .then(data => setLogs(data));
  };

  useEffect(() => {
    fetchStats();
    fetchLogs();

    if (socket) {
      socket.on('new_transaction', () => {
        fetchStats();
      });
      socket.on('audit_log', (log) => {
        setLogs(prev => [log, ...prev.slice(0, 9)]);
      });
    }

    return () => {
      socket?.off('new_transaction');
      socket?.off('audit_log');
    };
  }, [socket]);

  if (loading) return (
    <div className="flex flex-col items-center justify-center h-full space-y-4">
      <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
      <p className="text-slate-500 font-medium animate-pulse">Sinkronisasi data real-time...</p>
    </div>
  );

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val);
  };

  const COLORS = ['#4F46E5', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];

  return (
    <div className="space-y-6 pb-20 md:pb-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard Enterprise</h1>
          <p className="text-slate-500 text-sm">Monitoring performa bisnis Anda secara real-time.</p>
        </div>
        <div className="flex items-center gap-2 bg-white dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <button className="px-4 py-2 text-xs font-bold bg-indigo-600 text-white rounded-lg shadow-lg shadow-indigo-200 dark:shadow-none transition-all">Live View</button>
          <button className="px-4 py-2 text-xs font-bold text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors">Laporan Detail</button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {[
          { label: 'Penjualan Hari Ini', value: formatCurrency(stats.salesToday), icon: TrendingUp, color: 'text-emerald-600', bg: 'bg-emerald-50 dark:bg-emerald-900/20', trend: '+12.5%' },
          { label: 'Transaksi Hari Ini', value: stats.transToday, icon: ShoppingBag, color: 'text-indigo-600', bg: 'bg-indigo-50 dark:bg-indigo-900/20', trend: '+5.2%' },
          { label: 'Total Pendapatan', value: formatCurrency(stats.totalRevenue), icon: Users, color: 'text-blue-600', bg: 'bg-blue-50 dark:bg-blue-900/20', trend: '+8.1%' },
          { label: 'Stok Hampir Habis', value: stats.lowStock, icon: AlertTriangle, color: 'text-amber-600', bg: 'bg-amber-50 dark:bg-amber-900/20', trend: 'Perlu Cek' },
        ].map((card, i) => (
          <div key={i} className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-all group">
            <div className="flex items-center justify-between mb-4">
              <div className={`p-3 rounded-xl ${card.bg} ${card.color} group-hover:scale-110 transition-transform`}>
                <card.icon size={24} />
              </div>
              <span className={`text-[10px] font-black px-2 py-1 rounded-full uppercase tracking-wider ${card.trend.includes('+') ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-600'}`}>
                {card.trend}
              </span>
            </div>
            <p className="text-xs text-slate-500 font-bold uppercase tracking-widest">{card.label}</p>
            <h3 className="text-2xl font-black mt-1 tracking-tight">{card.value}</h3>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sales Chart */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <Activity size={20} className="text-indigo-600" />
              <h3 className="font-bold text-lg">Analisis Penjualan</h3>
            </div>
            <select className="bg-slate-50 dark:bg-slate-800 border-none rounded-lg text-xs font-bold outline-none px-3 py-2 cursor-pointer">
              <option>7 Hari Terakhir</option>
              <option>30 Hari Terakhir</option>
            </select>
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.dailySales}>
                <defs>
                  <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#4F46E5" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{fontSize: 10, fontWeight: 600, fill: '#94A3B8'}} />
                <YAxis axisLine={false} tickLine={false} tick={{fontSize: 10, fontWeight: 600, fill: '#94A3B8'}} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#1E293B', border: 'none', borderRadius: '12px', color: '#fff', fontSize: '12px', fontWeight: 'bold' }}
                  itemStyle={{ color: '#fff' }}
                  formatter={(value: any) => formatCurrency(value)}
                />
                <Area type="monotone" dataKey="total" stroke="#4F46E5" strokeWidth={3} fillOpacity={1} fill="url(#colorTotal)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Activity Log */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <History size={20} className="text-indigo-600" />
              <h3 className="font-bold text-lg">Log Aktivitas</h3>
            </div>
            <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.6)]"></span>
          </div>
          <div className="flex-1 space-y-4 overflow-y-auto max-h-[350px] pr-2 custom-scrollbar">
            {logs.length > 0 ? logs.map((log: any, i: number) => (
              <div key={i} className="flex gap-3 items-start pb-4 border-b border-slate-50 dark:border-slate-800 last:border-0">
                <div className={`mt-1 w-2 h-2 rounded-full flex-shrink-0 ${
                  log.action.includes('LOGIN') ? 'bg-blue-500' : 
                  log.action.includes('TRANSACTION') ? 'bg-emerald-500' : 
                  log.action.includes('WASTE') ? 'bg-amber-500' : 'bg-slate-400'
                }`} />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-0.5">{log.action}</p>
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300 leading-snug">{log.details}</p>
                  <p className="text-[10px] font-bold text-slate-400 mt-1">
                    {formatDistanceToNow(new Date(log.created_at), { addSuffix: true, locale: id })}
                  </p>
                </div>
              </div>
            )) : (
              <div className="flex flex-col items-center justify-center h-full text-slate-400 py-10">
                <History size={40} strokeWidth={1} className="mb-2 opacity-20" />
                <p className="text-xs font-bold">Belum ada aktivitas</p>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Products */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <h3 className="font-bold text-lg mb-6">Produk Terlaris</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
            <div className="space-y-4">
              {stats.topProducts.map((product: any, i: number) => (
                <div key={i} className="flex items-center gap-4 group">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-black text-xs text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                    {i + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold truncate">{product.name}</p>
                    <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full mt-1">
                      <div 
                        className="bg-indigo-600 h-full rounded-full transition-all duration-1000" 
                        style={{ width: `${(product.sold / stats.topProducts[0].sold) * 100}%` }}
                      />
                    </div>
                  </div>
                  <span className="text-[10px] font-black text-slate-400 uppercase">{product.sold} Unit</span>
                </div>
              ))}
            </div>
            <div className="flex flex-col items-center justify-center border-l border-slate-50 dark:border-slate-800 pl-8">
              <div className="h-[180px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={stats.topProducts}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={70}
                      paddingAngle={8}
                      dataKey="sold"
                    >
                      {stats.topProducts.map((entry: any, index: number) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-2">Distribusi Penjualan</p>
            </div>
          </div>
        </div>

        {/* Quick Actions / Enterprise Shortcuts */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <h3 className="font-bold text-lg mb-6">Aksi Cepat Enterprise</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {[
              { label: 'Buka Shift', icon: Activity, color: 'bg-blue-500' },
              { label: 'Input Waste', icon: AlertTriangle, color: 'bg-amber-500' },
              { label: 'Cek Meja', icon: ShoppingBag, color: 'bg-indigo-500' },
              { label: 'Loyalty', icon: Users, color: 'bg-emerald-500' },
              { label: 'Audit Log', icon: History, color: 'bg-slate-500' },
              { label: 'Settings', icon: Activity, color: 'bg-rose-500' },
            ].map((action, i) => (
              <button key={i} className="flex flex-col items-center justify-center p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all group">
                <div className={`p-3 rounded-xl ${action.color} text-white mb-2 group-hover:scale-110 transition-transform`}>
                  <action.icon size={20} />
                </div>
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">{action.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
