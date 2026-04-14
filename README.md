# Reyz Coffee - Digital Point of Sale System

Reyz Coffee adalah sistem kasir digital (Point of Sale) yang dirancang dengan antarmuka modern layaknya aplikasi SaaS profesional. Sistem ini dibangun untuk memenuhi kebutuhan operasional cafe, restoran, dan toko retail modern.

## 1. Deskripsi Sistem
Reyz Coffee adalah solusi manajemen transaksi yang mengintegrasikan inventaris, penjualan, dan analitik bisnis dalam satu platform. Dengan desain yang responsif dan fitur barcode scanning, sistem ini mempercepat proses transaksi di kasir.

## 2. Tujuan Sistem
- Mempermudah pencatatan transaksi penjualan secara akurat.
- Memberikan visibilitas stok barang secara real-time.
- Menyediakan analitik bisnis untuk pengambilan keputusan yang lebih baik.
- Meningkatkan efisiensi layanan pelanggan dengan sistem kasir yang cepat.

## 3. Fitur Utama
- **Dashboard Analitik**: Grafik penjualan harian, total pendapatan, dan produk terlaris menggunakan Recharts.
- **Multi-Tab POS**: Kasir dapat melayani beberapa pelanggan sekaligus dengan sistem tab transaksi.
- **Barcode Scanner**: Integrasi kamera untuk scan barcode produk secara otomatis.
- **Manajemen Produk**: CRUD produk lengkap dengan kategori dan upload foto.
- **Laporan Penjualan**: Riwayat transaksi mendetail dengan fitur cetak struk digital.
- **Role-Based Access**: Akses berbeda untuk Admin (Full Access) dan Kasir (Transaksi Only).
- **Dark/Light Mode**: Tema antarmuka yang dapat disesuaikan untuk kenyamanan mata.

## 4. Use Case Sistem
- **Admin**: Login -> Kelola Produk -> Lihat Laporan -> Atur Profil Toko -> Logout.
- **Kasir**: Login -> Cari Produk/Scan Barcode -> Tambah ke Keranjang -> Proses Pembayaran -> Cetak Struk -> Logout.

## 5. ERD Database (Sederhana)
- **Users**: id, username, password, role, fullname.
- **Products**: id, name, category_id, price, stock, barcode, image_url.
- **Categories**: id, name.
- **Transactions**: id, invoice_no, user_id, total_amount, tax, discount, payable_amount, paid_amount, change_amount.
- **Transaction_Details**: id, transaction_id, product_id, quantity, price, subtotal.
- **Settings**: id, store_name, store_address, store_phone, tax_percentage, logo_url.

## 6. Struktur Folder Project
```
pos-system/
├── server.ts (Entry point backend)
├── database/
│   └── db.ts (SQLite config & init)
├── src/
│   ├── App.tsx (Routing)
│   ├── components/ (UI Components & Layout)
│   ├── pages/ (Dashboard, POS, Products, etc.)
│   ├── store/ (Zustand state management)
│   └── index.css (Global styles & Tailwind)
├── public/
│   └── uploads/ (Product images)
└── package.json
```

## 7. Cara Instalasi & Menjalankan
1. Pastikan Node.js sudah terinstal.
2. Jalankan `npm install` untuk menginstal dependensi.
3. Jalankan `npm run dev` untuk memulai server pengembangan.
4. Buka browser di `http://localhost:3000`.
5. Login default:
   - Username: `admin`
   - Password: `admin123`

## 8. Penjelasan Cara Kerja
Sistem menggunakan arsitektur full-stack dengan Express melayani API dan Vite melayani frontend React secara bersamaan. Database SQLite digunakan untuk persistensi data yang ringan namun handal. State management menggunakan Zustand untuk mengelola keranjang belanja dan sesi pengguna secara efisien.
