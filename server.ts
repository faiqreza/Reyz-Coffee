import express from "express";
import { createServer as createViteServer } from "vite";
import { Server as SocketServer } from "socket.io";
import { createServer } from "http";
import path from "path";
import cookieParser from "cookie-parser";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import multer from "multer";
import fs from "fs";
import pool, { initDb, query } from "./database/db.ts";

const JWT_SECRET = process.env.JWT_SECRET || "pos-super-secret-key";
const PORT = 3000;

// Ensure uploads directory exists
const uploadDir = path.resolve(process.cwd(), "public/uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "public/uploads/");
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + path.extname(file.originalname));
  },
});
const upload = multer({ storage });

async function startServer() {
  await initDb();
  const app = express();
  const httpServer = createServer(app);
  const io = new SocketServer(httpServer, {
    cors: { origin: "*" }
  });

  app.use(express.json());
  app.use(cookieParser());
  app.use("/uploads", express.static("public/uploads"));

  // --- Audit Log Helper ---
  const logAction = async (userId: number, action: string, details: string, ip: string = "") => {
    try {
      await query("INSERT INTO audit_logs (user_id, action, details, ip_address) VALUES ($1, $2, $3, $4)", [userId, action, details, ip]);
      io.emit("audit_log", { user_id: userId, action, details, created_at: new Date() });
    } catch (err) {
      console.error("Failed to log action:", err);
    }
  };

  // --- Auth Middleware ---
  const authenticate = (req: any, res: any, next: any) => {
    const token = req.cookies.token;
    if (!token) return res.status(401).json({ error: "Unauthorized" });
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      req.user = decoded;
      next();
    } catch (err) {
      res.status(401).json({ error: "Invalid token" });
    }
  };

  const isAdmin = (req: any, res: any, next: any) => {
    if (req.user.role !== "admin") return res.status(403).json({ error: "Forbidden" });
    next();
  };

  // --- Auth Routes ---
  app.post("/api/auth/login", async (req, res) => {
    const { username, password } = req.body;
    const result = await query("SELECT * FROM users WHERE username = $1", [username]);
    const user = result.rows[0];
    if (!user || !bcrypt.compareSync(password, user.password)) {
      return res.status(401).json({ error: "Invalid credentials" });
    }
    const token = jwt.sign({ id: user.id, username: user.username, role: user.role, fullname: user.fullname }, JWT_SECRET, { expiresIn: "24h" });
    res.cookie("token", token, { httpOnly: true, secure: true, sameSite: "none" });
    
    await logAction(user.id, "LOGIN", `User ${username} logged in`, req.ip);
    
    res.json({ user: { id: user.id, username: user.username, role: user.role, fullname: user.fullname } });
  });

  app.post("/api/auth/logout", authenticate, async (req: any, res) => {
    await logAction(req.user.id, "LOGOUT", `User ${req.user.username} logged out`, req.ip);
    res.clearCookie("token");
    res.json({ message: "Logged out" });
  });

  app.get("/api/auth/me", authenticate, (req: any, res) => {
    res.json({ user: req.user });
  });

  // --- Settings Routes ---
  app.get("/api/settings", async (req, res) => {
    const result = await query("SELECT * FROM settings WHERE id = 1");
    res.json(result.rows[0]);
  });

  app.put("/api/settings", authenticate, isAdmin, upload.single("logo"), async (req: any, res) => {
    const { store_name, store_address, store_phone, tax_percentage } = req.body;
    const logo_url = req.file ? `/uploads/${req.file.filename}` : req.body.logo_url;
    
    await query(`
      UPDATE settings SET 
      store_name = $1, store_address = $2, store_phone = $3, tax_percentage = $4, logo_url = $5
      WHERE id = 1
    `, [store_name, store_address, store_phone, tax_percentage, logo_url]);
    
    res.json({ message: "Settings updated" });
  });

  // --- Product Routes ---
  app.get("/api/products", authenticate, async (req, res) => {
    const result = await query(`
      SELECT p.*, c.name as category_name 
      FROM products p 
      LEFT JOIN categories c ON p.category_id = c.id
      ORDER BY p.id DESC
    `);
    res.json(result.rows);
  });

  app.post("/api/products", authenticate, isAdmin, upload.single("image"), async (req: any, res) => {
    const { name, category_id, price, stock, barcode } = req.body;
    const image_url = req.file ? `/uploads/${req.file.filename}` : null;
    await query(`
      INSERT INTO products (name, category_id, price, stock, barcode, image_url)
      VALUES ($1, $2, $3, $4, $5, $6)
    `, [name, category_id, price, stock, barcode, image_url]);
    res.json({ message: "Product added" });
  });

  app.put("/api/products/:id", authenticate, isAdmin, upload.single("image"), async (req: any, res) => {
    const { name, category_id, price, stock, barcode } = req.body;
    const { id } = req.params;
    let image_url = req.body.image_url;
    if (req.file) {
      image_url = `/uploads/${req.file.filename}`;
    }
    await query(`
      UPDATE products SET name = $1, category_id = $2, price = $3, stock = $4, barcode = $5, image_url = $6
      WHERE id = $7
    `, [name, category_id, price, stock, barcode, image_url, id]);
    res.json({ message: "Product updated" });
  });

  app.delete("/api/products/:id", authenticate, isAdmin, async (req, res) => {
    await query("DELETE FROM products WHERE id = $1", [req.params.id]);
    res.json({ message: "Product deleted" });
  });

  // --- Category Routes ---
  app.get("/api/categories", authenticate, async (req, res) => {
    const result = await query("SELECT * FROM categories");
    res.json(result.rows);
  });

  // --- Transaction Routes ---
  app.post("/api/transactions", authenticate, async (req: any, res) => {
    const { 
      items, total_amount, tax, discount, payable_amount, paid_amount, change_amount, 
      customer_id, points_redeemed, payments, table_id 
    } = req.body;
    const invoice_no = `INV-${Date.now()}`;
    const user_id = req.user.id;
    const points_earned = Math.floor((payable_amount || 0) / 10000);

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      
      const transResult = await client.query(`
        INSERT INTO transactions (invoice_no, user_id, customer_id, total_amount, tax, discount, points_redeemed, points_earned, payable_amount, paid_amount, change_amount)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        RETURNING id
      `, [
        invoice_no, 
        user_id, 
        customer_id || null, 
        total_amount || 0, 
        tax || 0, 
        discount || 0, 
        points_redeemed || 0, 
        points_earned || 0, 
        payable_amount || 0, 
        paid_amount || 0, 
        change_amount || 0
      ]);

      const transaction_id = transResult.rows[0].id;

      for (const item of items) {
        await client.query(`
          INSERT INTO transaction_details (transaction_id, product_id, quantity, price, subtotal)
          VALUES ($1, $2, $3, $4, $5)
        `, [transaction_id, item.id, item.quantity, item.price, item.quantity * item.price]);

        await client.query("UPDATE products SET stock = stock - $1 WHERE id = $2", [item.quantity, item.id]);
      }

      if (payments && Array.isArray(payments)) {
        for (const p of payments) {
          await client.query(`
            INSERT INTO transaction_payments (transaction_id, payment_method, amount, reference_no)
            VALUES ($1, $2, $3, $4)
          `, [transaction_id, p.method, p.amount, p.reference || null]);
        }
      } else {
        await client.query(`
          INSERT INTO transaction_payments (transaction_id, payment_method, amount)
          VALUES ($1, $2, $3)
        `, [transaction_id, 'cash', paid_amount]);
      }

      if (customer_id) {
        await client.query("UPDATE customers SET points = points + $1 - $2 WHERE id = $3", [points_earned, points_redeemed || 0, customer_id]);
      }

      if (table_id) {
        await client.query("UPDATE tables SET status = 'dirty' WHERE id = $1", [table_id]);
      }

      await client.query('COMMIT');
      
      await logAction(user_id, "TRANSACTION", `New transaction ${invoice_no}`, req.ip);
      io.emit("new_transaction", { invoice_no, total: payable_amount });
      io.emit("kds_update", { type: "NEW_ORDER", items, table_id });

      res.json({ message: "Transaction successful", transaction_id, invoice_no });
    } catch (err) {
      await client.query('ROLLBACK');
      console.error(err);
      res.status(500).json({ error: "Transaction failed" });
    } finally {
      client.release();
    }
  });

  app.get("/api/transactions", authenticate, async (req, res) => {
    const result = await query(`
      SELECT t.*, u.fullname as cashier_name 
      FROM transactions t
      JOIN users u ON t.user_id = u.id
      ORDER BY t.created_at DESC
    `);
    res.json(result.rows);
  });

  app.get("/api/transactions/:id", authenticate, async (req, res) => {
    const transResult = await query(`
      SELECT t.*, u.fullname as cashier_name 
      FROM transactions t
      JOIN users u ON t.user_id = u.id
      WHERE t.id = $1
    `, [req.params.id]);

    const detailsResult = await query(`
      SELECT td.*, p.name as product_name
      FROM transaction_details td
      JOIN products p ON td.product_id = p.id
      WHERE td.transaction_id = $1
    `, [req.params.id]);

    res.json({ ...transResult.rows[0], details: detailsResult.rows });
  });

  // --- Refund Routes ---
  app.post("/api/refunds/request", authenticate, async (req: any, res) => {
    const { transaction_id, items, reason, total_amount } = req.body;
    const user_id = req.user.id;

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const refundResult = await client.query(`
        INSERT INTO refunds (transaction_id, user_id, amount, reason, status)
        VALUES ($1, $2, $3, $4, 'pending')
        RETURNING id
      `, [transaction_id, user_id, total_amount, reason]);

      const refund_id = refundResult.rows[0].id;

      for (const item of items) {
        await client.query(`
          INSERT INTO refund_details (refund_id, product_id, quantity, amount)
          VALUES ($1, $2, $3, $4)
        `, [refund_id, item.product_id, item.quantity, item.amount]);
      }

      await client.query('COMMIT');
      await logAction(user_id, "REFUND_REQUEST", `Refund requested for transaction ${transaction_id}, amount: ${total_amount}`, req.ip);
      io.emit("refund_update", { type: "NEW_REQUEST", refund_id });
      res.json({ message: "Refund request submitted for approval", refund_id });
    } catch (err) {
      await client.query('ROLLBACK');
      res.status(500).json({ error: "Failed to request refund" });
    } finally {
      client.release();
    }
  });

  app.get("/api/refunds", authenticate, isAdmin, async (req, res) => {
    const result = await query(`
      SELECT r.*, t.invoice_no, u.username as requester_name, a.username as approver_name
      FROM refunds r
      JOIN transactions t ON r.transaction_id = t.id
      JOIN users u ON r.user_id = u.id
      LEFT JOIN users a ON r.approved_by = a.id
      ORDER BY r.created_at DESC
    `);
    res.json(result.rows);
  });

  app.get("/api/refunds/:id", authenticate, async (req, res) => {
    const refundResult = await query(`
      SELECT r.*, t.invoice_no, u.username as requester_name
      FROM refunds r
      JOIN transactions t ON r.transaction_id = t.id
      JOIN users u ON r.user_id = u.id
      WHERE r.id = $1
    `, [req.params.id]);

    const detailsResult = await query(`
      SELECT rd.*, p.name as product_name
      FROM refund_details rd
      JOIN products p ON rd.product_id = p.id
      WHERE rd.refund_id = $1
    `, [req.params.id]);

    res.json({ ...refundResult.rows[0], details: detailsResult.rows });
  });

  app.post("/api/refunds/:id/approve", authenticate, isAdmin, async (req: any, res) => {
    const { id } = req.params;
    const admin_id = req.user.id;

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const refundResult = await client.query("SELECT * FROM refunds WHERE id = $1", [id]);
      const refund = refundResult.rows[0];
      if (!refund || refund.status !== 'pending') {
        throw new Error("Invalid refund request");
      }

      await client.query("UPDATE refunds SET status = 'approved', approved_by = $1 WHERE id = $2", [admin_id, id]);

      const detailsResult = await client.query("SELECT * FROM refund_details WHERE refund_id = $1", [id]);
      for (const item of detailsResult.rows) {
        await client.query("UPDATE products SET stock = stock + $1 WHERE id = $2", [item.quantity, item.product_id]);
      }

      await client.query('COMMIT');
      await logAction(admin_id, "REFUND_APPROVE", `Refund approved for ID ${id}`, req.ip);
      io.emit("refund_update", { type: "APPROVED", refund_id: id });
      res.json({ message: "Refund approved and stock restored" });
    } catch (err: any) {
      await client.query('ROLLBACK');
      res.status(400).json({ error: err.message });
    } finally {
      client.release();
    }
  });

  app.post("/api/refunds/:id/reject", authenticate, isAdmin, async (req: any, res) => {
    const { id } = req.params;
    const admin_id = req.user.id;

    await query("UPDATE refunds SET status = 'rejected', approved_by = $1 WHERE id = $2", [admin_id, id]);
    await logAction(admin_id, "REFUND_REJECT", `Refund rejected for ID ${id}`, req.ip);
    io.emit("refund_update", { type: "REJECTED", refund_id: id });
    res.json({ message: "Refund request rejected" });
  });

  // --- Customer & Loyalty Routes ---
  app.get("/api/customers", authenticate, async (req, res) => {
    const result = await query("SELECT * FROM customers ORDER BY name ASC");
    res.json(result.rows);
  });

  app.post("/api/customers", authenticate, async (req, res) => {
    const { name, phone, email } = req.body;
    try {
      await query("INSERT INTO customers (name, phone, email) VALUES ($1, $2, $3)", [name, phone, email]);
      res.json({ message: "Customer added" });
    } catch (err) {
      res.status(400).json({ error: "Phone number already exists" });
    }
  });

  app.get("/api/customers/:id/history", authenticate, async (req, res) => {
    const result = await query(`
      SELECT t.*, u.fullname as cashier_name
      FROM transactions t
      JOIN users u ON t.user_id = u.id
      WHERE t.customer_id = $1
      ORDER BY t.created_at DESC
    `, [req.params.id]);
    res.json(result.rows);
  });

  // --- Advanced Stats ---
  app.get("/api/stats/advanced", authenticate, isAdmin, async (req, res) => {
    const hourlySales = await query(`
      SELECT TO_CHAR(created_at, 'HH24') as hour, COUNT(*) as count, SUM(payable_amount) as total
      FROM transactions
      GROUP BY hour
      ORDER BY hour ASC
    `);

    const clvData = await query(`
      SELECT c.name, SUM(t.payable_amount) as total_spent, COUNT(t.id) as visit_count
      FROM customers c
      JOIN transactions t ON c.id = t.customer_id
      GROUP BY c.id, c.name
      ORDER BY total_spent DESC
      LIMIT 10
    `);

    const churnData = await query(`
      SELECT name, phone, MAX(created_at) as last_visit
      FROM customers c
      JOIN transactions t ON c.id = t.customer_id
      GROUP BY c.id, c.name, c.phone
      HAVING MAX(created_at) < CURRENT_DATE - INTERVAL '30 days'
      ORDER BY last_visit DESC
    `);

    const expiryAlerts = await query(`
      SELECT p.name, b.batch_number, b.expiry_date, b.quantity
      FROM product_batches b
      JOIN products p ON b.product_id = p.id
      WHERE b.expiry_date <= CURRENT_DATE + INTERVAL '30 days'
      ORDER BY b.expiry_date ASC
    `);

    res.json({ 
      hourlySales: hourlySales.rows, 
      clvData: clvData.rows, 
      churnData: churnData.rows, 
      expiryAlerts: expiryAlerts.rows 
    });
  });

  // --- Table Routes ---
  app.get("/api/tables", authenticate, async (req, res) => {
    const result = await query("SELECT * FROM tables");
    res.json(result.rows);
  });

  app.put("/api/tables/:id/status", authenticate, async (req, res) => {
    const { status } = req.body;
    await query("UPDATE tables SET status = $1 WHERE id = $2", [status, req.params.id]);
    io.emit("table_update", { id: req.params.id, status });
    res.json({ message: "Table status updated" });
  });

  // --- Shift Routes ---
  app.get("/api/shifts/current", authenticate, async (req: any, res) => {
    const result = await query("SELECT * FROM shifts WHERE user_id = $1 AND status = 'open'", [req.user.id]);
    res.json(result.rows[0] || null);
  });

  app.post("/api/shifts/open", authenticate, async (req: any, res) => {
    const { starting_cash } = req.body;
    await query("INSERT INTO shifts (user_id, starting_cash) VALUES ($1, $2)", [req.user.id, starting_cash]);
    await logAction(req.user.id, "SHIFT_OPEN", `Opened shift with Rp ${starting_cash}`, req.ip);
    res.json({ message: "Shift opened" });
  });

  app.post("/api/shifts/close", authenticate, async (req: any, res) => {
    const { ending_cash } = req.body;
    await query("UPDATE shifts SET end_time = CURRENT_TIMESTAMP, ending_cash = $1, status = 'closed' WHERE user_id = $2 AND status = 'open'", [ending_cash, req.user.id]);
    await logAction(req.user.id, "SHIFT_CLOSE", `Closed shift with Rp ${ending_cash}`, req.ip);
    res.json({ message: "Shift closed" });
  });

  // --- Waste Log Routes ---
  app.post("/api/inventory/waste", authenticate, async (req: any, res) => {
    const { product_id, quantity, reason } = req.body;
    await query("INSERT INTO waste_logs (product_id, quantity, reason, user_id) VALUES ($1, $2, $3, $4)", [product_id, quantity, reason, req.user.id]);
    await query("UPDATE products SET stock = stock - $1 WHERE id = $2", [quantity, product_id]);
    await logAction(req.user.id, "WASTE_LOG", `Logged waste for product ${product_id}: ${quantity}`, req.ip);
    res.json({ message: "Waste logged" });
  });

  // --- Audit Log Routes ---
  app.get("/api/audit-logs", authenticate, isAdmin, async (req, res) => {
    const result = await query(`
      SELECT l.*, u.username 
      FROM audit_logs l 
      JOIN users u ON l.user_id = u.id 
      ORDER BY l.created_at DESC 
      LIMIT 100
    `);
    res.json(result.rows);
  });

  // --- Dashboard Stats ---
  app.get("/api/stats", authenticate, async (req, res) => {
    const salesToday = await query("SELECT SUM(payable_amount) as total FROM transactions WHERE created_at::DATE = CURRENT_DATE");
    const transToday = await query("SELECT COUNT(*) as count FROM transactions WHERE created_at::DATE = CURRENT_DATE");
    const totalRevenue = await query("SELECT SUM(payable_amount) as total FROM transactions");
    const lowStock = await query("SELECT COUNT(*) as count FROM products WHERE stock <= 5");
    
    const topProducts = await query(`
      SELECT p.name, SUM(td.quantity) as sold
      FROM transaction_details td
      JOIN products p ON td.product_id = p.id
      GROUP BY td.product_id, p.name
      ORDER BY sold DESC
      LIMIT 5
    `);

    const dailySales = await query(`
      SELECT created_at::DATE as date, SUM(payable_amount) as total
      FROM transactions
      GROUP BY date
      ORDER BY date DESC
      LIMIT 7
    `);

    res.json({
      salesToday: salesToday.rows[0].total || 0,
      transToday: transToday.rows[0].count || 0,
      totalRevenue: totalRevenue.rows[0].total || 0,
      lowStock: lowStock.rows[0].count || 0,
      topProducts: topProducts.rows,
      dailySales: dailySales.rows.reverse()
    });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static("dist"));
    app.get("*", (req, res) => {
      res.sendFile(path.resolve("dist/index.html"));
    });
  }

  io.on("connection", (socket) => {
    console.log("Client connected:", socket.id);
    socket.on("disconnect", () => console.log("Client disconnected"));
  });

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
