// Lokalno SQL ogledalo (SQLite preko node:sqlite) za SQL provere bez pristupa Odoo bazi.
import { DatabaseSync } from 'node:sqlite';

export function openMirror(path = ':memory:') {
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS import_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      file_name TEXT NOT NULL,
      order_number TEXT,
      status TEXT NOT NULL CHECK (status IN ('imported', 'rejected', 'error')),
      error_codes TEXT,
      duration_ms INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sales_order (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      customer_ref TEXT NOT NULL,
      odoo_order_id INTEGER,
      odoo_name TEXT,
      state TEXT NOT NULL,
      total REAL NOT NULL CHECK (total > 0),
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sales_order_line (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES sales_order(id) ON DELETE CASCADE,
      line_no INTEGER NOT NULL,
      product_code TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      unit_price REAL NOT NULL CHECK (unit_price > 0)
    );
  `);

  const insertLog = db.prepare(
    'INSERT INTO import_log (file_name, order_number, status, error_codes, duration_ms, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  );
  const findOrder = db.prepare('SELECT id FROM sales_order WHERE order_number = ?');
  const insertOrder = db.prepare(
    'INSERT INTO sales_order (order_number, customer_ref, odoo_order_id, odoo_name, state, total, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  );
  const insertLine = db.prepare(
    'INSERT INTO sales_order_line (order_id, line_no, product_code, quantity, unit_price) VALUES (?, ?, ?, ?, ?)',
  );

  return {
    db,
    recordLog({ fileName, orderNumber, status, errorCodes, durationMs, createdAt }) {
      insertLog.run(fileName, orderNumber ?? null, status, errorCodes || null, durationMs, createdAt);
    },
    recordImported(order, result, createdAt) {
      if (findOrder.get(order.orderNumber)) return; // idempotentno: duplikat se ionako odbija pre upisa
      const info = insertOrder.run(
        order.orderNumber,
        order.customerRef,
        result.odooOrderId ?? null,
        result.odooName ?? null,
        result.state ?? 'sale',
        order.total,
        createdAt,
      );
      const orderId = Number(info.lastInsertRowid);
      for (const l of order.lines) insertLine.run(orderId, l.lineNo, l.productCode, l.quantity, l.unitPrice);
    },
    close() {
      db.close();
    },
  };
}
