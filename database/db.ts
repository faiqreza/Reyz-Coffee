import pg from 'pg';
const { Pool } = pg;
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false
  }
});

// Helper for queries
export const query = (text: string, params?: any[]) => pool.query(text, params);

// Initialize tables
export async function initDb() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        fullname TEXT NOT NULL,
        role TEXT CHECK(role IN ('admin', 'cashier')) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS categories (
        id SERIAL PRIMARY KEY,
        name TEXT UNIQUE NOT NULL
      );

      CREATE TABLE IF NOT EXISTS customers (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        phone TEXT UNIQUE,
        email TEXT,
        points INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS suppliers (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        contact_person TEXT,
        phone TEXT,
        address TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS stores (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        location TEXT,
        is_main INTEGER DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS products (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        category_id INTEGER REFERENCES categories(id),
        price DECIMAL(12,2) NOT NULL,
        stock INTEGER NOT NULL,
        barcode TEXT UNIQUE,
        image_url TEXT,
        min_stock_level INTEGER DEFAULT 5,
        store_id INTEGER DEFAULT 1 REFERENCES stores(id),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS product_batches (
        id SERIAL PRIMARY KEY,
        product_id INTEGER REFERENCES products(id),
        batch_number TEXT,
        expiry_date DATE,
        quantity INTEGER NOT NULL,
        supplier_id INTEGER REFERENCES suppliers(id),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS transactions (
        id SERIAL PRIMARY KEY,
        invoice_no TEXT UNIQUE NOT NULL,
        user_id INTEGER REFERENCES users(id),
        customer_id INTEGER REFERENCES customers(id),
        total_amount DECIMAL(12,2) NOT NULL,
        tax DECIMAL(12,2) DEFAULT 0,
        discount DECIMAL(12,2) DEFAULT 0,
        points_redeemed INTEGER DEFAULT 0,
        points_earned INTEGER DEFAULT 0,
        payable_amount DECIMAL(12,2) NOT NULL,
        paid_amount DECIMAL(12,2) NOT NULL,
        change_amount DECIMAL(12,2) NOT NULL,
        store_id INTEGER DEFAULT 1 REFERENCES stores(id),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS transaction_details (
        id SERIAL PRIMARY KEY,
        transaction_id INTEGER REFERENCES transactions(id),
        product_id INTEGER REFERENCES products(id),
        quantity INTEGER NOT NULL,
        price DECIMAL(12,2) NOT NULL,
        subtotal DECIMAL(12,2) NOT NULL
      );

      CREATE TABLE IF NOT EXISTS settings (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        store_name TEXT DEFAULT 'Reyz Coffee',
        store_address TEXT DEFAULT 'Jl. Kopi No. 123, Jakarta',
        store_phone TEXT DEFAULT '08123456789',
        tax_percentage DECIMAL(5,2) DEFAULT 10,
        logo_url TEXT
      );

      CREATE TABLE IF NOT EXISTS tables (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        status TEXT CHECK(status IN ('available', 'occupied', 'dirty', 'reserved')) DEFAULT 'available',
        capacity INTEGER DEFAULT 4
      );

      CREATE TABLE IF NOT EXISTS reservations (
        id SERIAL PRIMARY KEY,
        customer_id INTEGER REFERENCES customers(id),
        table_id INTEGER REFERENCES tables(id),
        reservation_time TIMESTAMP NOT NULL,
        status TEXT CHECK(status IN ('pending', 'confirmed', 'cancelled', 'completed')) DEFAULT 'pending',
        notes TEXT
      );

      CREATE TABLE IF NOT EXISTS shifts (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id),
        start_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        end_time TIMESTAMP,
        starting_cash DECIMAL(12,2) DEFAULT 0,
        ending_cash DECIMAL(12,2),
        status TEXT CHECK(status IN ('open', 'closed')) DEFAULT 'open'
      );

      CREATE TABLE IF NOT EXISTS audit_logs (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id),
        action TEXT NOT NULL,
        details TEXT,
        ip_address TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS waste_logs (
        id SERIAL PRIMARY KEY,
        product_id INTEGER REFERENCES products(id),
        quantity INTEGER NOT NULL,
        reason TEXT,
        user_id INTEGER REFERENCES users(id),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS transaction_payments (
        id SERIAL PRIMARY KEY,
        transaction_id INTEGER REFERENCES transactions(id),
        payment_method TEXT NOT NULL,
        amount DECIMAL(12,2) NOT NULL,
        reference_no TEXT
      );

      CREATE TABLE IF NOT EXISTS refunds (
        id SERIAL PRIMARY KEY,
        transaction_id INTEGER REFERENCES transactions(id),
        user_id INTEGER REFERENCES users(id),
        amount DECIMAL(12,2) NOT NULL,
        reason TEXT,
        status TEXT CHECK(status IN ('pending', 'approved', 'rejected')) DEFAULT 'pending',
        approved_by INTEGER REFERENCES users(id),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS refund_details (
        id SERIAL PRIMARY KEY,
        refund_id INTEGER REFERENCES refunds(id),
        product_id INTEGER REFERENCES products(id),
        quantity INTEGER NOT NULL,
        amount DECIMAL(12,2) NOT NULL
      );
    `);

    // Seed default tables
    const tablesCount = await pool.query('SELECT COUNT(*) as count FROM tables');
    if (parseInt(tablesCount.rows[0].count) === 0) {
      for (let i = 1; i <= 10; i++) {
        await pool.query('INSERT INTO tables (name, capacity) VALUES ($1, $2)', [`Meja ${i}`, 4]);
      }
    }

    // Insert default admin
    const adminExists = await pool.query('SELECT * FROM users WHERE username = $1', ['admin']);
    if (adminExists.rows.length === 0) {
      const hashedPassword = bcrypt.hashSync('admin123', 10);
      await pool.query(
        'INSERT INTO users (username, password, fullname, role) VALUES ($1, $2, $3, $4)',
        ['admin', hashedPassword, 'System Administrator', 'admin']
      );
    }

    // Insert default store
    const storeExists = await pool.query('SELECT * FROM stores WHERE id = 1');
    if (storeExists.rows.length === 0) {
      await pool.query(
        'INSERT INTO stores (id, name, location, is_main) VALUES ($1, $2, $3, $4)',
        [1, 'Reyz Coffee Utama', 'Jakarta Pusat', 1]
      );
    }

    // Seed settings
    const settingsExists = await pool.query('SELECT * FROM settings WHERE id = 1');
    if (settingsExists.rows.length === 0) {
      await pool.query(
        'INSERT INTO settings (id, store_name, store_address, store_phone, tax_percentage) VALUES (1, $1, $2, $3, $4)',
        ['Reyz Coffee', 'Jl. Kopi No. 123, Jakarta', '08123456789', 10]
      );
    }

    // Seed categories
    const categoriesCount = await pool.query('SELECT COUNT(*) as count FROM categories');
    if (parseInt(categoriesCount.rows[0].count) === 0) {
      const cats = ['Makanan', 'Minuman', 'Snack', 'Lainnya'];
      for (const cat of cats) {
        await pool.query('INSERT INTO categories (name) VALUES ($1)', [cat]);
      }
    }

    console.log('Database initialized successfully');
  } catch (error) {
    console.error('Error initializing database:', error);
  }
}

export default pool;
