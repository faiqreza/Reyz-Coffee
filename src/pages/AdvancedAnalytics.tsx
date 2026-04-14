import React, { useEffect, useState } from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
  LineChart, Line, AreaChart, Area, PieChart, Pie
} from 'recharts';
import { 
  Users, TrendingUp, Clock, AlertTriangle, 
  ArrowUpRight, ArrowDownRight, UserCheck, UserMinus 
} from 'lucide-react';
import { Skeleton } from '../components/Skeleton';

export default function AdvancedAnalytics() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/stats/advanced')
      .then(res => res.json())
      .then(d => {
        setData(d);
        setLoading(false);
      });
  }, []);

  if (loading) return <div className="p-6"><Skeleton className="h-[800px] w-full" /></div>;

  const COLORS = ['#4F46E5', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Business Intelligence</h1>
        <p className="text-slate-500">Analisis mendalam performa bisnis dan perilaku pelanggan.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Heatmap: Sales by Hour */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <h3 className="font-bold flex items-center gap-2">
              <Clock className="text-indigo-600" size={20} />
              Peta Panas Jam Ramai
            </h3>
            <span className="text-xs text-slate-500">Berdasarkan 30 hari terakhir</span>
          </div>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.hourlySales}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis dataKey="hour" axisLine={false} tickLine={false} tick={{fontSize: 12}} />
                <YAxis axisLine={false} tickLine={false} tick={{fontSize: 12}} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#1E293B', border: 'none', borderRadius: '12px', color: '#fff' }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {data.hourlySales.map((entry: any, index: number) => (
                    <Cell key={`cell-${index}`} fill={entry.count > 10 ? '#4F46E5' : '#C7D2FE'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* CLV: Customer Lifetime Value */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <h3 className="font-bold flex items-center gap-2">
              <TrendingUp className="text-emerald-600" size={20} />
              Customer Lifetime Value (CLV)
            </h3>
            <span className="text-xs text-slate-500">Top 10 Pelanggan</span>
          </div>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.clvData}>
                <defs>
                  <linearGradient id="colorCLV" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fontSize: 10}} />
                <YAxis axisLine={false} tickLine={false} tick={{fontSize: 12}} />
                <Tooltip />
                <Area type="monotone" dataKey="total_spent" stroke="#10B981" fillOpacity={1} fill="url(#colorCLV)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Churn Prediction */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <h3 className="font-bold mb-6 flex items-center gap-2">
            <UserMinus className="text-red-500" size={20} />
            Prediksi Churn (Tidak Aktif {'>'} 30 Hari)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="text-slate-500 border-b border-slate-100 dark:border-slate-800">
                  <th className="pb-4">Nama Pelanggan</th>
                  <th className="pb-4">Telepon</th>
                  <th className="pb-4">Kunjungan Terakhir</th>
                  <th className="pb-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                {data.churnData.map((c: any, i: number) => (
                  <tr key={i}>
                    <td className="py-4 font-medium">{c.name}</td>
                    <td className="py-4 text-slate-500">{c.phone}</td>
                    <td className="py-4 text-red-500 font-bold">{new Date(c.last_visit).toLocaleDateString()}</td>
                    <td className="py-4 text-right">
                      <button className="text-indigo-600 font-bold hover:underline">Kirim Promo</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Expiry Alerts (FIFO) */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <h3 className="font-bold mb-6 flex items-center gap-2">
            <AlertTriangle className="text-amber-500" size={20} />
            Peringatan Kadaluarsa (FIFO)
          </h3>
          <div className="space-y-4">
            {data.expiryAlerts.map((e: any, i: number) => (
              <div key={i} className="p-4 bg-amber-50 dark:bg-amber-900/10 rounded-2xl border border-amber-100 dark:border-amber-900/20">
                <div className="flex justify-between items-start mb-2">
                  <p className="font-bold text-sm">{e.name}</p>
                  <span className="text-[10px] font-bold bg-amber-200 dark:bg-amber-900 text-amber-800 dark:text-amber-400 px-2 py-0.5 rounded-full">
                    {e.quantity} Pcs
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500">Batch: {e.batch_number}</span>
                  <span className="text-red-500 font-bold">Exp: {e.expiry_date}</span>
                </div>
              </div>
            ))}
            {data.expiryAlerts.length === 0 && (
              <div className="text-center py-10 text-slate-400">
                <UserCheck size={48} className="mx-auto mb-2 opacity-20" />
                <p className="text-sm">Semua stok aman</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
