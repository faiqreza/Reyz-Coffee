import React, { useState, useEffect } from 'react';
import { 
  Store, 
  MapPin, 
  Phone, 
  Percent, 
  Save, 
  Image as ImageIcon,
  Loader2,
  Shield,
  UserPlus,
  Trash2,
  Printer
} from 'lucide-react';
import { motion } from 'motion/react';
import { printer, PrinterService } from '../services/printerService';
import { useToast } from '../components/Toast';

export default function Settings() {
  const { showToast } = useToast();
  const [settings, setSettings] = useState<any>({
    store_name: '',
    store_address: '',
    store_phone: '',
    tax_percentage: 10,
    logo_url: ''
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/settings')
      .then(res => res.json())
      .then(data => {
        setSettings(data);
        setLogoPreview(data.logo_url);
        setLoading(false);
      });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const formData = new FormData();
    Object.entries(settings).forEach(([key, value]) => formData.append(key, value as string));
    if (logoFile) formData.append('logo', logoFile);

    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        body: formData
      });
      if (res.ok) alert('Pengaturan berhasil disimpan!');
    } catch (err) {
      alert('Gagal menyimpan pengaturan');
    } finally {
      setSaving(false);
    }
  };

  const handleTestPrinter = async () => {
    try {
      const isConnected = await printer.connect();
      if (isConnected) {
        const encoder = new TextEncoder();
        const testData = new Uint8Array([
          ...PrinterService.commands.INIT,
          ...PrinterService.commands.ALIGN_CENTER,
          ...encoder.encode('TEST PRINTER\n'),
          ...encoder.encode('Reyz Coffee\n'),
          ...encoder.encode('--------------------------------\n'),
          ...encoder.encode('Printer Berhasil Terhubung!\n\n\n'),
          ...PrinterService.commands.CUT
        ]);
        await printer.print(testData);
        showToast('Printer berhasil diuji!', 'success');
      } else {
        showToast('Gagal menghubungkan ke printer', 'error');
      }
    } catch (error: any) {
      showToast(error.message || 'Kesalahan saat menguji printer', 'error');
    }
  };

  if (loading) return <div className="flex items-center justify-center h-full">Memuat pengaturan...</div>;

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Pengaturan Sistem</h1>
        <p className="text-slate-500">Konfigurasi profil toko dan parameter sistem Anda.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="md:col-span-2 space-y-6">
          <form onSubmit={handleSave} className="bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
            <h3 className="font-bold text-lg flex items-center gap-2">
              <Store size={20} className="text-indigo-600" />
              Profil Toko
            </h3>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-semibold">Nama Toko</label>
                <div className="relative">
                  <Store className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                  <input 
                    type="text" 
                    value={settings.store_name}
                    onChange={(e) => setSettings({...settings, store_name: e.target.value})}
                    className="w-full pl-12 pr-4 py-3 bg-slate-50 dark:bg-slate-800 border-none rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-semibold">Nomor Telepon</label>
                <div className="relative">
                  <Phone className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                  <input 
                    type="text" 
                    value={settings.store_phone}
                    onChange={(e) => setSettings({...settings, store_phone: e.target.value})}
                    className="w-full pl-12 pr-4 py-3 bg-slate-50 dark:bg-slate-800 border-none rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-semibold">Alamat Toko</label>
              <div className="relative">
                <MapPin className="absolute left-4 top-4 text-slate-400" size={18} />
                <textarea 
                  rows={3}
                  value={settings.store_address}
                  onChange={(e) => setSettings({...settings, store_address: e.target.value})}
                  className="w-full pl-12 pr-4 py-3 bg-slate-50 dark:bg-slate-800 border-none rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-semibold">Pajak Toko (%)</label>
              <div className="relative">
                <Percent className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <input 
                  type="number" 
                  value={settings.tax_percentage}
                  onChange={(e) => setSettings({...settings, tax_percentage: e.target.value})}
                  className="w-full pl-12 pr-4 py-3 bg-slate-50 dark:bg-slate-800 border-none rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>
            </div>

            <button 
              type="submit" 
              disabled={saving}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-70"
            >
              {saving ? <Loader2 className="animate-spin" /> : <><Save size={20} /> Simpan Perubahan</>}
            </button>
          </form>

          <div className="bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
            <h3 className="font-bold text-lg flex items-center gap-2">
              <Shield size={20} className="text-indigo-600" />
              Manajemen User
            </h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-600 font-bold">A</div>
                  <div>
                    <p className="font-bold">Admin Utama</p>
                    <p className="text-xs text-slate-500">Administrator</p>
                  </div>
                </div>
                <span className="px-3 py-1 bg-indigo-600 text-white text-[10px] font-bold rounded-full uppercase">Aktif</span>
              </div>
              <button className="w-full py-3 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl text-slate-500 font-bold text-sm hover:border-indigo-500 hover:text-indigo-600 transition-all flex items-center justify-center gap-2">
                <UserPlus size={18} />
                Tambah User Baru
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm text-center">
            <h3 className="font-bold mb-6">Logo Toko</h3>
            <div 
              onClick={() => document.getElementById('logo-upload')?.click()}
              className="aspect-square rounded-3xl border-2 border-dashed border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center cursor-pointer hover:border-indigo-500 transition-colors overflow-hidden bg-slate-50 dark:bg-slate-800 mb-4"
            >
              {logoPreview ? (
                <img src={logoPreview} className="w-full h-full object-contain p-4" referrerPolicy="no-referrer" />
              ) : (
                <>
                  <ImageIcon size={48} className="text-slate-300 mb-2" />
                  <p className="text-xs text-slate-500 font-medium">Upload Logo</p>
                </>
              )}
            </div>
            <input 
              id="logo-upload"
              type="file" 
              hidden 
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  setLogoFile(file);
                  setLogoPreview(URL.createObjectURL(file));
                }
              }}
            />
            <p className="text-xs text-slate-500">Rekomendasi ukuran 512x512px. Format PNG/JPG.</p>
          </div>

          <div className="bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
            <h3 className="font-bold text-lg flex items-center gap-2">
              <Printer size={20} className="text-indigo-600" />
              Hardware & Printer
            </h3>
            <div className="space-y-4">
              <p className="text-sm text-slate-500">Hubungkan printer thermal USB Anda menggunakan WebUSB.</p>
              <button 
                onClick={handleTestPrinter}
                className="w-full py-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2"
              >
                <Printer size={18} />
                Hubungkan & Test Printer
              </button>
            </div>
          </div>

          <div className="bg-red-50 dark:bg-red-900/10 p-6 rounded-3xl border border-red-100 dark:border-red-900/20 space-y-4">
            <h3 className="font-bold text-red-600 flex items-center gap-2">
              <Trash2 size={18} />
              Zona Bahaya
            </h3>
            <p className="text-xs text-red-500">Menghapus data transaksi atau mereset sistem tidak dapat dibatalkan.</p>
            <button className="w-full py-3 bg-red-600 hover:bg-red-700 text-white rounded-xl text-sm font-bold transition-colors">
              Reset Database
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
