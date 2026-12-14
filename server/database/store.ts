import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import type {
  AlertRecord,
  ChatMessageRecord,
  ExpenseCategory,
  ExpenseRecord,
  LanguageCode,
  PaymentMethod,
  ProductRecord,
  PublicUser,
  SaleItem,
  SaleRecord,
  UserPreferencesRecord,
  UserRecord,
} from '../types.ts';

export class InsufficientStockError extends Error {
  productName: string;
  available: number;
  requested: number;

  constructor(productName: string, available: number, requested: number) {
    super(`Insufficient stock for "${productName}". Available: ${available}, Requested: ${requested}.`);
    this.name = 'InsufficientStockError';
    this.productName = productName;
    this.available = available;
    this.requested = requested;
  }
}

export class DuplicateResourceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DuplicateResourceError';
  }
}

export interface CreateSaleInput {
  userId: string;
  items: { productId: string; quantity: number }[];
  discount: number;
  paymentMethod: PaymentMethod;
  customerName: string;
  notes: string;
  saleDate: string;
  isDemo?: boolean;
}

export interface DataStore {
  readonly mode: 'sqlite';
  init(): Promise<void>;

  // Users & Preferences
  findUserByEmail(email: string): Promise<UserRecord | null>;
  findUserById(id: string): Promise<UserRecord | null>;
  createUser(input: Omit<UserRecord, 'id' | 'createdAt' | 'updatedAt'>): Promise<UserRecord>;
  updateUser(id: string, patch: Partial<Pick<UserRecord, 'fullName' | 'businessName' | 'phone' | 'businessCategory' | 'passwordHash'>>): Promise<UserRecord | null>;
  getPreferences(userId: string): Promise<UserPreferencesRecord>;
  upsertPreferences(userId: string, patch: Partial<Pick<UserPreferencesRecord, 'language' | 'lowStockAlertsEnabled' | 'dailySummaryEnabled' | 'currency'>>): Promise<UserPreferencesRecord>;

  // Products & Alerts
  listProducts(userId: string): Promise<ProductRecord[]>;
  getProductById(userId: string, productId: string): Promise<ProductRecord | null>;
  createProduct(userId: string, input: Omit<ProductRecord, 'id' | 'userId' | 'dateAdded' | 'updatedAt'> & { dateAdded?: string }): Promise<ProductRecord>;
  updateProduct(userId: string, productId: string, patch: Partial<Omit<ProductRecord, 'id' | 'userId' | 'dateAdded'>>): Promise<ProductRecord | null>;
  deleteProduct(userId: string, productId: string): Promise<boolean>;

  // Alerts
  listAlerts(userId: string): Promise<AlertRecord[]>;
  markAlertRead(userId: string, alertId: string, isRead: boolean): Promise<AlertRecord | null>;
  markAllAlertsRead(userId: string): Promise<void>;

  // Sales
  listSales(userId: string): Promise<SaleRecord[]>;
  getSaleById(userId: string, saleId: string): Promise<SaleRecord | null>;
  createSaleAtomic(input: CreateSaleInput): Promise<SaleRecord>;

  // Expenses
  listExpenses(userId: string): Promise<ExpenseRecord[]>;
  getExpenseById(userId: string, expenseId: string): Promise<ExpenseRecord | null>;
  createExpense(userId: string, input: Omit<ExpenseRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'>): Promise<ExpenseRecord>;
  updateExpense(userId: string, expenseId: string, patch: Partial<Omit<ExpenseRecord, 'id' | 'userId' | 'createdAt'>>): Promise<ExpenseRecord | null>;
  deleteExpense(userId: string, expenseId: string): Promise<boolean>;

  // Chat History
  listChatHistory(userId: string, limit?: number): Promise<ChatMessageRecord[]>;
  appendChatMessage(userId: string, role: 'user' | 'assistant', content: string, language: LanguageCode): Promise<ChatMessageRecord>;
  clearChatHistory(userId: string): Promise<void>;

  // Demo Data
  loadDemoData(userId: string): Promise<{ productsAdded: number; salesAdded: number; expensesAdded: number }>;
  clearDemoData(userId: string): Promise<{ productsRemoved: number; salesRemoved: number; expensesRemoved: number }>;
}

export function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    fullName: user.fullName,
    businessName: user.businessName,
    email: user.email,
    phone: user.phone,
    businessCategory: user.businessCategory,
    createdAt: user.createdAt,
  };
}

function computeAlertFields(product: ProductRecord) {
  const isLow = product.quantity < product.minStockLevel || product.quantity === 0;
  const severity: 'warning' | 'critical' =
    product.quantity === 0 || product.quantity <= Math.max(1, Math.floor(product.minStockLevel * 0.4))
      ? 'critical'
      : 'warning';
  const suggestedRestockQuantity = Math.max(product.minStockLevel * 2 - product.quantity, Math.max(product.minStockLevel, 5));
  return { isLow, severity, suggestedRestockQuantity };
}

function generateInvoiceNumber(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = crypto.randomInt(1000, 9999);
  return `INV-${datePart}-${randPart}`;
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

// ============================================================================
// SQLite DataStore (Automatic Zero-Config Server-Side Persistence)
// ============================================================================
class SqliteDataStore implements DataStore {
  readonly mode = 'sqlite' as const;
  private db!: DatabaseSync;

  async init(): Promise<void> {
    const dataDir = path.resolve(process.cwd(), 'data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const dbPath = path.join(dataDir, 'vyapaarai.db');
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.db.exec('PRAGMA busy_timeout = 5000;');

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        full_name TEXT NOT NULL,
        business_name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        phone TEXT NOT NULL DEFAULT '',
        business_category TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS user_preferences (
        user_id TEXT PRIMARY KEY,
        language TEXT NOT NULL DEFAULT 'en',
        low_stock_alerts_enabled INTEGER NOT NULL DEFAULT 1,
        daily_summary_enabled INTEGER NOT NULL DEFAULT 1,
        currency TEXT NOT NULL DEFAULT 'INR',
        updated_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS products (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        product_code TEXT NOT NULL,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        purchase_price REAL NOT NULL,
        selling_price REAL NOT NULL,
        quantity REAL NOT NULL,
        min_stock_level REAL NOT NULL,
        supplier_name TEXT NOT NULL,
        unit TEXT NOT NULL DEFAULT 'pcs',
        is_demo INTEGER NOT NULL DEFAULT 0,
        date_added TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE(user_id, product_code),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_products_user ON products(user_id);

      CREATE TABLE IF NOT EXISTS sales (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        invoice_number TEXT NOT NULL,
        items_json TEXT NOT NULL,
        subtotal REAL NOT NULL,
        discount REAL NOT NULL,
        total_amount REAL NOT NULL,
        total_cost REAL NOT NULL,
        gross_profit REAL NOT NULL,
        payment_method TEXT NOT NULL,
        customer_name TEXT NOT NULL,
        notes TEXT NOT NULL,
        is_demo INTEGER NOT NULL DEFAULT 0,
        sale_date TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_sales_user_date ON sales(user_id, sale_date DESC);

      CREATE TABLE IF NOT EXISTS expenses (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        title TEXT NOT NULL,
        category TEXT NOT NULL,
        amount REAL NOT NULL,
        date TEXT NOT NULL,
        description TEXT NOT NULL,
        payment_method TEXT NOT NULL,
        is_demo INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_expenses_user_date ON expenses(user_id, date DESC);

      CREATE TABLE IF NOT EXISTS alerts (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        product_id TEXT NOT NULL,
        product_name TEXT NOT NULL,
        available_quantity REAL NOT NULL,
        min_required_quantity REAL NOT NULL,
        suggested_restock_quantity REAL NOT NULL,
        severity TEXT NOT NULL,
        is_read INTEGER NOT NULL DEFAULT 0,
        is_demo INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE(user_id, product_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_alerts_user ON alerts(user_id, is_read);

      CREATE TABLE IF NOT EXISTS chat_history (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        language TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_chat_user ON chat_history(user_id, created_at ASC);
    `);
  }

  private withTransaction<T>(fn: () => T): T {
    this.db.exec('BEGIN IMMEDIATE;');
    try {
      const result = fn();
      this.db.exec('COMMIT;');
      return result;
    } catch (err) {
      try {
        this.db.exec('ROLLBACK;');
      } catch {
        // ignore rollback error if transaction was not active
      }
      throw err;
    }
  }

  private mapUser(row: Record<string, unknown>): UserRecord {
    return {
      id: String(row.id),
      fullName: String(row.full_name),
      businessName: String(row.business_name),
      email: String(row.email),
      phone: String(row.phone ?? ''),
      businessCategory: String(row.business_category),
      passwordHash: String(row.password_hash),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  private mapProduct(row: Record<string, unknown>): ProductRecord {
    return {
      id: String(row.id),
      userId: String(row.user_id),
      productCode: String(row.product_code),
      name: String(row.name),
      category: String(row.category),
      purchasePrice: Number(row.purchase_price),
      sellingPrice: Number(row.selling_price),
      quantity: Number(row.quantity),
      minStockLevel: Number(row.min_stock_level),
      supplierName: String(row.supplier_name),
      unit: String(row.unit),
      isDemo: Boolean(row.is_demo),
      dateAdded: String(row.date_added),
      updatedAt: String(row.updated_at),
    };
  }

  private mapSale(row: Record<string, unknown>): SaleRecord {
    return {
      id: String(row.id),
      userId: String(row.user_id),
      invoiceNumber: String(row.invoice_number),
      items: JSON.parse(String(row.items_json)) as SaleItem[],
      subtotal: Number(row.subtotal),
      discount: Number(row.discount),
      totalAmount: Number(row.total_amount),
      totalCost: Number(row.total_cost),
      grossProfit: Number(row.gross_profit),
      paymentMethod: String(row.payment_method) as PaymentMethod,
      customerName: String(row.customer_name),
      notes: String(row.notes),
      isDemo: Boolean(row.is_demo),
      saleDate: String(row.sale_date),
      createdAt: String(row.created_at),
    };
  }

  private mapExpense(row: Record<string, unknown>): ExpenseRecord {
    return {
      id: String(row.id),
      userId: String(row.user_id),
      title: String(row.title),
      category: String(row.category) as ExpenseCategory,
      amount: Number(row.amount),
      date: String(row.date),
      description: String(row.description),
      paymentMethod: String(row.payment_method) as PaymentMethod,
      isDemo: Boolean(row.is_demo),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  private mapAlert(row: Record<string, unknown>): AlertRecord {
    return {
      id: String(row.id),
      userId: String(row.user_id),
      productId: String(row.product_id),
      productName: String(row.product_name),
      availableQuantity: Number(row.available_quantity),
      minRequiredQuantity: Number(row.min_required_quantity),
      suggestedRestockQuantity: Number(row.suggested_restock_quantity),
      severity: String(row.severity) as 'warning' | 'critical',
      isRead: Boolean(row.is_read),
      isDemo: Boolean(row.is_demo),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }



  private syncAlertSync(product: ProductRecord): void {
    const { isLow, severity, suggestedRestockQuantity } = computeAlertFields(product);
    const now = new Date().toISOString();

    if (!isLow) {
      this.db
        .prepare('DELETE FROM alerts WHERE user_id = ? AND product_id = ?')
        .run(product.userId, product.id);
      return;
    }

    const existing = this.db
      .prepare('SELECT id FROM alerts WHERE user_id = ? AND product_id = ?')
      .get(product.userId, product.id) as { id: string } | undefined;

    if (existing) {
      this.db
        .prepare(
          `UPDATE alerts SET product_name = ?, available_quantity = ?, min_required_quantity = ?,
           suggested_restock_quantity = ?, severity = ?, is_read = 0, is_demo = ?, updated_at = ?
           WHERE id = ?`
        )
        .run(
          product.name,
          product.quantity,
          product.minStockLevel,
          suggestedRestockQuantity,
          severity,
          product.isDemo ? 1 : 0,
          now,
          existing.id
        );
    } else {
      this.db
        .prepare(
          `INSERT INTO alerts (id, user_id, product_id, product_name, available_quantity, min_required_quantity,
           suggested_restock_quantity, severity, is_read, is_demo, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`
        )
        .run(
          crypto.randomUUID(),
          product.userId,
          product.id,
          product.name,
          product.quantity,
          product.minStockLevel,
          suggestedRestockQuantity,
          severity,
          product.isDemo ? 1 : 0,
          now,
          now
        );
    }
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const row = this.db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase()) as Record<string, unknown> | undefined;
    return row ? this.mapUser(row) : null;
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    const row = this.db.prepare('SELECT * FROM users WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    return row ? this.mapUser(row) : null;
  }

  async createUser(input: Omit<UserRecord, 'id' | 'createdAt' | 'updatedAt'>): Promise<UserRecord> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const email = input.email.toLowerCase();
    try {
      this.withTransaction(() => {
        this.db
          .prepare(
            `INSERT INTO users (id, full_name, business_name, email, phone, business_category, password_hash, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            id,
            input.fullName,
            input.businessName,
            email,
            input.phone || '',
            input.businessCategory,
            input.passwordHash,
            now,
            now
          );
        this.db
          .prepare(
            `INSERT OR IGNORE INTO user_preferences (user_id, language, low_stock_alerts_enabled, daily_summary_enabled, currency, updated_at)
             VALUES (?, 'en', 1, 1, 'INR', ?)`
          )
          .run(id, now);
      });
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes('UNIQUE')) {
        throw new DuplicateResourceError('An account with this email address already exists.');
      }
      throw err;
    }
    const created = await this.findUserById(id);
    if (!created) throw new Error('Failed to create user.');
    return created;
  }

  async updateUser(
    id: string,
    patch: Partial<Pick<UserRecord, 'fullName' | 'businessName' | 'phone' | 'businessCategory' | 'passwordHash'>>
  ): Promise<UserRecord | null> {
    const existing = await this.findUserById(id);
    if (!existing) return null;
    const now = new Date().toISOString();
    this.db
      .prepare(
        `UPDATE users SET full_name = ?, business_name = ?, phone = ?, business_category = ?, password_hash = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(
        patch.fullName ?? existing.fullName,
        patch.businessName ?? existing.businessName,
        patch.phone ?? existing.phone,
        patch.businessCategory ?? existing.businessCategory,
        patch.passwordHash ?? existing.passwordHash,
        now,
        id
      );
    return this.findUserById(id);
  }

  async getPreferences(userId: string): Promise<UserPreferencesRecord> {
    const row = this.db
      .prepare('SELECT * FROM user_preferences WHERE user_id = ?')
      .get(userId) as Record<string, unknown> | undefined;
    if (!row) {
      const now = new Date().toISOString();
      this.db
        .prepare(
          `INSERT OR IGNORE INTO user_preferences (user_id, language, low_stock_alerts_enabled, daily_summary_enabled, currency, updated_at)
           VALUES (?, 'en', 1, 1, 'INR', ?)`
        )
        .run(userId, now);
      return {
        userId,
        language: 'en',
        lowStockAlertsEnabled: true,
        dailySummaryEnabled: true,
        currency: 'INR',
        updatedAt: now,
      };
    }
    return {
      userId: String(row.user_id),
      language: String(row.language) as LanguageCode,
      lowStockAlertsEnabled: Boolean(row.low_stock_alerts_enabled),
      dailySummaryEnabled: Boolean(row.daily_summary_enabled),
      currency: String(row.currency),
      updatedAt: String(row.updated_at),
    };
  }

  async upsertPreferences(
    userId: string,
    patch: Partial<Pick<UserPreferencesRecord, 'language' | 'lowStockAlertsEnabled' | 'dailySummaryEnabled' | 'currency'>>
  ): Promise<UserPreferencesRecord> {
    const existing = await this.getPreferences(userId);
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO user_preferences (user_id, language, low_stock_alerts_enabled, daily_summary_enabled, currency, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET
           language = excluded.language,
           low_stock_alerts_enabled = excluded.low_stock_alerts_enabled,
           daily_summary_enabled = excluded.daily_summary_enabled,
           currency = excluded.currency,
           updated_at = excluded.updated_at`
      )
      .run(
        userId,
        patch.language ?? existing.language,
        patch.lowStockAlertsEnabled !== undefined
          ? patch.lowStockAlertsEnabled
            ? 1
            : 0
          : existing.lowStockAlertsEnabled
          ? 1
          : 0,
        patch.dailySummaryEnabled !== undefined
          ? patch.dailySummaryEnabled
            ? 1
            : 0
          : existing.dailySummaryEnabled
          ? 1
          : 0,
        patch.currency ?? existing.currency,
        now
      );
    return this.getPreferences(userId);
  }



  async listProducts(userId: string): Promise<ProductRecord[]> {
    const rows = this.db
      .prepare('SELECT * FROM products WHERE user_id = ? ORDER BY date_added DESC')
      .all(userId) as Record<string, unknown>[];
    return rows.map((r) => this.mapProduct(r));
  }

  async getProductById(userId: string, productId: string): Promise<ProductRecord | null> {
    const row = this.db
      .prepare('SELECT * FROM products WHERE id = ? AND user_id = ?')
      .get(productId, userId) as Record<string, unknown> | undefined;
    return row ? this.mapProduct(row) : null;
  }

  async createProduct(
    userId: string,
    input: Omit<ProductRecord, 'id' | 'userId' | 'dateAdded' | 'updatedAt'> & { dateAdded?: string }
  ): Promise<ProductRecord> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const dateAdded = input.dateAdded || now;
    try {
      const created = this.withTransaction(() => {
        this.db
          .prepare(
            `INSERT INTO products (id, user_id, product_code, name, category, purchase_price, selling_price, quantity, min_stock_level, supplier_name, unit, is_demo, date_added, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            id,
            userId,
            input.productCode.trim(),
            input.name.trim(),
            input.category.trim(),
            roundMoney(input.purchasePrice),
            roundMoney(input.sellingPrice),
            input.quantity,
            input.minStockLevel,
            input.supplierName.trim(),
            input.unit.trim() || 'pcs',
            input.isDemo ? 1 : 0,
            dateAdded,
            now
          );
        const row = this.db
          .prepare('SELECT * FROM products WHERE id = ? AND user_id = ?')
          .get(id, userId) as Record<string, unknown>;
        const product = this.mapProduct(row);
        this.syncAlertSync(product);
        return product;
      });
      return created;
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes('UNIQUE')) {
        throw new DuplicateResourceError(`Product ID "${input.productCode}" already exists in your inventory.`);
      }
      throw err;
    }
  }

  async updateProduct(
    userId: string,
    productId: string,
    patch: Partial<Omit<ProductRecord, 'id' | 'userId' | 'dateAdded'>>
  ): Promise<ProductRecord | null> {
    const existing = await this.getProductById(userId, productId);
    if (!existing) return null;
    const now = new Date().toISOString();
    try {
      const updated = this.withTransaction(() => {
        this.db
          .prepare(
            `UPDATE products SET product_code = ?, name = ?, category = ?, purchase_price = ?, selling_price = ?,
             quantity = ?, min_stock_level = ?, supplier_name = ?, unit = ?, updated_at = ?
             WHERE id = ? AND user_id = ?`
          )
          .run(
            patch.productCode?.trim() ?? existing.productCode,
            patch.name?.trim() ?? existing.name,
            patch.category?.trim() ?? existing.category,
            patch.purchasePrice !== undefined ? roundMoney(patch.purchasePrice) : existing.purchasePrice,
            patch.sellingPrice !== undefined ? roundMoney(patch.sellingPrice) : existing.sellingPrice,
            patch.quantity !== undefined ? patch.quantity : existing.quantity,
            patch.minStockLevel !== undefined ? patch.minStockLevel : existing.minStockLevel,
            patch.supplierName?.trim() ?? existing.supplierName,
            patch.unit?.trim() ?? existing.unit,
            now,
            productId,
            userId
          );
        const row = this.db
          .prepare('SELECT * FROM products WHERE id = ? AND user_id = ?')
          .get(productId, userId) as Record<string, unknown>;
        const product = this.mapProduct(row);
        this.syncAlertSync(product);
        return product;
      });
      return updated;
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes('UNIQUE')) {
        throw new DuplicateResourceError('Another product already uses this Product ID.');
      }
      throw err;
    }
  }

  async deleteProduct(userId: string, productId: string): Promise<boolean> {
    return this.withTransaction(() => {
      this.db.prepare('DELETE FROM alerts WHERE user_id = ? AND product_id = ?').run(userId, productId);
      const result = this.db.prepare('DELETE FROM products WHERE id = ? AND user_id = ?').run(productId, userId);
      return Number(result.changes) > 0;
    });
  }

  async listAlerts(userId: string): Promise<AlertRecord[]> {
    const rows = this.db
      .prepare('SELECT * FROM alerts WHERE user_id = ? ORDER BY is_read ASC, updated_at DESC')
      .all(userId) as Record<string, unknown>[];
    return rows.map((r) => this.mapAlert(r));
  }

  async markAlertRead(userId: string, alertId: string, isRead: boolean): Promise<AlertRecord | null> {
    const now = new Date().toISOString();
    this.db
      .prepare('UPDATE alerts SET is_read = ?, updated_at = ? WHERE id = ? AND user_id = ?')
      .run(isRead ? 1 : 0, now, alertId, userId);
    const row = this.db
      .prepare('SELECT * FROM alerts WHERE id = ? AND user_id = ?')
      .get(alertId, userId) as Record<string, unknown> | undefined;
    return row ? this.mapAlert(row) : null;
  }

  async markAllAlertsRead(userId: string): Promise<void> {
    const now = new Date().toISOString();
    this.db.prepare('UPDATE alerts SET is_read = 1, updated_at = ? WHERE user_id = ?').run(now, userId);
  }

  async listSales(userId: string): Promise<SaleRecord[]> {
    const rows = this.db
      .prepare('SELECT * FROM sales WHERE user_id = ? ORDER BY sale_date DESC, created_at DESC')
      .all(userId) as Record<string, unknown>[];
    return rows.map((r) => this.mapSale(r));
  }

  async getSaleById(userId: string, saleId: string): Promise<SaleRecord | null> {
    const row = this.db
      .prepare('SELECT * FROM sales WHERE id = ? AND user_id = ?')
      .get(saleId, userId) as Record<string, unknown> | undefined;
    return row ? this.mapSale(row) : null;
  }

  async createSaleAtomic(input: CreateSaleInput): Promise<SaleRecord> {
    if (!input.items.length) {
      throw new Error('At least one product item is required to record a sale.');
    }

    // Aggregate duplicate product rows in the cart before validating stock
    const mergedQuantities = new Map<string, number>();
    for (const item of input.items) {
      mergedQuantities.set(item.productId, (mergedQuantities.get(item.productId) || 0) + item.quantity);
    }

    const now = new Date().toISOString();
    const saleId = crypto.randomUUID();
    const invoiceNumber = generateInvoiceNumber();

    this.db.exec('BEGIN IMMEDIATE;');
    try {
      const resolvedItems: SaleItem[] = [];
      let subtotal = 0;
      let totalCost = 0;

      for (const [productId, reqQty] of mergedQuantities.entries()) {
        const row = this.db
          .prepare('SELECT * FROM products WHERE id = ? AND user_id = ?')
          .get(productId, input.userId) as Record<string, unknown> | undefined;

        if (!row) {
          throw new Error('Selected product was not found in your inventory.');
        }

        const product = this.mapProduct(row);
        if (product.quantity < reqQty) {
          throw new InsufficientStockError(product.name, product.quantity, reqQty);
        }

        const newQty = roundMoney(product.quantity - reqQty);
        const updateRes = this.db
          .prepare('UPDATE products SET quantity = ?, updated_at = ? WHERE id = ? AND user_id = ? AND quantity >= ?')
          .run(newQty, now, product.id, input.userId, reqQty);

        if (Number(updateRes.changes) === 0) {
          throw new InsufficientStockError(product.name, product.quantity, reqQty);
        }

        const lineTotal = roundMoney(product.sellingPrice * reqQty);
        const lineCost = roundMoney(product.purchasePrice * reqQty);
        subtotal = roundMoney(subtotal + lineTotal);
        totalCost = roundMoney(totalCost + lineCost);

        resolvedItems.push({
          productId: product.id,
          productCode: product.productCode,
          productName: product.name,
          quantity: reqQty,
          purchasePrice: product.purchasePrice,
          sellingPrice: product.sellingPrice,
          lineTotal,
          lineCost,
        });

        this.syncAlertSync({ ...product, quantity: newQty, updatedAt: now });
      }

      const discount = Math.min(Math.max(0, roundMoney(input.discount)), subtotal);
      const totalAmount = roundMoney(subtotal - discount);
      const grossProfit = roundMoney(totalAmount - totalCost);

      this.db
        .prepare(
          `INSERT INTO sales (id, user_id, invoice_number, items_json, subtotal, discount, total_amount, total_cost, gross_profit, payment_method, customer_name, notes, is_demo, sale_date, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          saleId,
          input.userId,
          invoiceNumber,
          JSON.stringify(resolvedItems),
          subtotal,
          discount,
          totalAmount,
          totalCost,
          grossProfit,
          input.paymentMethod,
          input.customerName.trim() || 'Walk-in Customer',
          input.notes.trim(),
          input.isDemo ? 1 : 0,
          input.saleDate,
          now
        );

      this.db.exec('COMMIT;');

      return {
        id: saleId,
        userId: input.userId,
        invoiceNumber,
        items: resolvedItems,
        subtotal,
        discount,
        totalAmount,
        totalCost,
        grossProfit,
        paymentMethod: input.paymentMethod,
        customerName: input.customerName.trim() || 'Walk-in Customer',
        notes: input.notes.trim(),
        isDemo: Boolean(input.isDemo),
        saleDate: input.saleDate,
        createdAt: now,
      };
    } catch (err) {
      this.db.exec('ROLLBACK;');
      throw err;
    }
  }

  async listExpenses(userId: string): Promise<ExpenseRecord[]> {
    const rows = this.db
      .prepare('SELECT * FROM expenses WHERE user_id = ? ORDER BY date DESC, created_at DESC')
      .all(userId) as Record<string, unknown>[];
    return rows.map((r) => this.mapExpense(r));
  }

  async getExpenseById(userId: string, expenseId: string): Promise<ExpenseRecord | null> {
    const row = this.db
      .prepare('SELECT * FROM expenses WHERE id = ? AND user_id = ?')
      .get(expenseId, userId) as Record<string, unknown> | undefined;
    return row ? this.mapExpense(row) : null;
  }

  async createExpense(
    userId: string,
    input: Omit<ExpenseRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
  ): Promise<ExpenseRecord> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO expenses (id, user_id, title, category, amount, date, description, payment_method, is_demo, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        userId,
        input.title.trim(),
        input.category,
        roundMoney(input.amount),
        input.date,
        input.description.trim(),
        input.paymentMethod,
        input.isDemo ? 1 : 0,
        now,
        now
      );
    return (await this.getExpenseById(userId, id))!;
  }

  async updateExpense(
    userId: string,
    expenseId: string,
    patch: Partial<Omit<ExpenseRecord, 'id' | 'userId' | 'createdAt'>>
  ): Promise<ExpenseRecord | null> {
    const existing = await this.getExpenseById(userId, expenseId);
    if (!existing) return null;
    const now = new Date().toISOString();
    this.db
      .prepare(
        `UPDATE expenses SET title = ?, category = ?, amount = ?, date = ?, description = ?, payment_method = ?, updated_at = ?
         WHERE id = ? AND user_id = ?`
      )
      .run(
        patch.title?.trim() ?? existing.title,
        patch.category ?? existing.category,
        patch.amount !== undefined ? roundMoney(patch.amount) : existing.amount,
        patch.date ?? existing.date,
        patch.description?.trim() ?? existing.description,
        patch.paymentMethod ?? existing.paymentMethod,
        now,
        expenseId,
        userId
      );
    return this.getExpenseById(userId, expenseId);
  }

  async deleteExpense(userId: string, expenseId: string): Promise<boolean> {
    const res = this.db.prepare('DELETE FROM expenses WHERE id = ? AND user_id = ?').run(expenseId, userId);
    return Number(res.changes) > 0;
  }

  async listChatHistory(userId: string, limit = 50): Promise<ChatMessageRecord[]> {
    const rows = this.db
      .prepare('SELECT * FROM chat_history WHERE user_id = ? ORDER BY created_at ASC LIMIT ?')
      .all(userId, limit) as Record<string, unknown>[];
    return rows.map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      role: String(r.role) as 'user' | 'assistant',
      content: String(r.content),
      language: String(r.language) as LanguageCode,
      createdAt: String(r.created_at),
    }));
  }

  async appendChatMessage(
    userId: string,
    role: 'user' | 'assistant',
    content: string,
    language: LanguageCode
  ): Promise<ChatMessageRecord> {
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    this.db
      .prepare('INSERT INTO chat_history (id, user_id, role, content, language, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(id, userId, role, content, language, createdAt);
    return { id, userId, role, content, language, createdAt };
  }

  async clearChatHistory(userId: string): Promise<void> {
    this.db.prepare('DELETE FROM chat_history WHERE user_id = ?').run(userId);
  }

  async loadDemoData(userId: string): Promise<{ productsAdded: number; salesAdded: number; expensesAdded: number }> {
    return seedDemoRecordsForUser(this, userId);
  }

  async clearDemoData(userId: string): Promise<{ productsRemoved: number; salesRemoved: number; expensesRemoved: number }> {
    return this.withTransaction(() => {
      const pRes = this.db.prepare('DELETE FROM products WHERE user_id = ? AND is_demo = 1').run(userId);
      const sRes = this.db.prepare('DELETE FROM sales WHERE user_id = ? AND is_demo = 1').run(userId);
      const eRes = this.db.prepare('DELETE FROM expenses WHERE user_id = ? AND is_demo = 1').run(userId);
      this.db.prepare('DELETE FROM alerts WHERE user_id = ? AND is_demo = 1').run(userId);
      return {
        productsRemoved: Number(pRes.changes),
        salesRemoved: Number(sRes.changes),
        expensesRemoved: Number(eRes.changes),
      };
    });
  }
}

async function seedDemoRecordsForUser(
  store: DataStore,
  userId: string
): Promise<{ productsAdded: number; salesAdded: number; expensesAdded: number }> {
  const existingProducts = await store.listProducts(userId);
  const hasDemo = existingProducts.some((p) => p.isDemo);
  if (hasDemo) {
    return { productsAdded: 0, salesAdded: 0, expensesAdded: 0 };
  }

  const demoCatalog = [
    {
      productCode: 'DEMO-RICE-01',
      name: 'Rice (Sona Masoori 25kg)',
      category: 'Grains & Staples',
      purchasePrice: 1180,
      sellingPrice: 1380,
      quantity: 22,
      minStockLevel: 8,
      supplierName: 'Annapurna Agro Traders',
      unit: 'bag',
    },
    {
      productCode: 'DEMO-SUGAR-02',
      name: 'Sugar (Refined 1kg)',
      category: 'Grains & Staples',
      purchasePrice: 38,
      sellingPrice: 46,
      quantity: 6,
      minStockLevel: 15,
      supplierName: 'Deccan Sugar Mills',
      unit: 'pack',
    },
    {
      productCode: 'DEMO-OIL-03',
      name: 'Cooking Oil (Sunflower 1L)',
      category: 'Oil & Ghee',
      purchasePrice: 122,
      sellingPrice: 148,
      quantity: 30,
      minStockLevel: 10,
      supplierName: 'Kaveri Oil Depot',
      unit: 'bottle',
    },
    {
      productCode: 'DEMO-BISC-04',
      name: 'Biscuits (Marie Gold Family Pack)',
      category: 'Snacks & Bakery',
      purchasePrice: 22,
      sellingPrice: 30,
      quantity: 45,
      minStockLevel: 12,
      supplierName: 'Metro FMCG Distributors',
      unit: 'pack',
    },
    {
      productCode: 'DEMO-MILK-05',
      name: 'Milk (Fresh Toned 500ml)',
      category: 'Dairy & Fresh',
      purchasePrice: 23,
      sellingPrice: 28,
      quantity: 4,
      minStockLevel: 12,
      supplierName: 'Nandini Dairy Agency',
      unit: 'pouch',
    },
    {
      productCode: 'DEMO-SOAP-06',
      name: 'Soap (Herbal Bath Bar 4-Pack)',
      category: 'Personal Care',
      purchasePrice: 92,
      sellingPrice: 120,
      quantity: 18,
      minStockLevel: 6,
      supplierName: 'Metro FMCG Distributors',
      unit: 'pack',
    },
  ];

  const createdProducts: ProductRecord[] = [];
  for (const item of demoCatalog) {
    const p = await store.createProduct(userId, { ...item, isDemo: true });
    createdProducts.push(p);
  }

  const daysAgo = (n: number) => {
    const d = new Date();
    d.setDate(d.getDate() - n);
    return d.toISOString().slice(0, 10);
  };

  const demoSalesSpec: Array<{
    items: { productId: string; quantity: number }[];
    discount: number;
    paymentMethod: PaymentMethod;
    customerName: string;
    saleDate: string;
  }> = [
    {
      items: [
        { productId: createdProducts[0].id, quantity: 2 },
        { productId: createdProducts[2].id, quantity: 3 },
      ],
      discount: 20,
      paymentMethod: 'UPI',
      customerName: 'Ramesh Gowda (Demo)',
      saleDate: daysAgo(6),
    },
    {
      items: [
        { productId: createdProducts[3].id, quantity: 6 },
        { productId: createdProducts[1].id, quantity: 3 },
      ],
      discount: 0,
      paymentMethod: 'Cash',
      customerName: 'Lakshmi Devi (Demo)',
      saleDate: daysAgo(4),
    },
    {
      items: [
        { productId: createdProducts[2].id, quantity: 4 },
        { productId: createdProducts[5].id, quantity: 2 },
      ],
      discount: 15,
      paymentMethod: 'UPI',
      customerName: 'Suresh Kulkarni (Demo)',
      saleDate: daysAgo(2),
    },
    {
      items: [
        { productId: createdProducts[0].id, quantity: 1 },
        { productId: createdProducts[3].id, quantity: 5 },
        { productId: createdProducts[4].id, quantity: 2 },
      ],
      discount: 10,
      paymentMethod: 'Card',
      customerName: 'Anita Sharma (Demo)',
      saleDate: daysAgo(1),
    },
    {
      items: [
        { productId: createdProducts[2].id, quantity: 2 },
        { productId: createdProducts[1].id, quantity: 2 },
      ],
      discount: 0,
      paymentMethod: 'Cash',
      customerName: 'Walk-in Customer (Demo)',
      saleDate: daysAgo(0),
    },
  ];

  let salesAdded = 0;
  for (const s of demoSalesSpec) {
    await store.createSaleAtomic({
      userId,
      items: s.items,
      discount: s.discount,
      paymentMethod: s.paymentMethod,
      customerName: s.customerName,
      notes: 'Sample demo transaction',
      saleDate: s.saleDate,
      isDemo: true,
    });
    salesAdded += 1;
  }

  const demoExpenses: Array<{
    title: string;
    category: ExpenseCategory;
    amount: number;
    date: string;
    description: string;
    paymentMethod: PaymentMethod;
  }> = [
    {
      title: 'Shop Monthly Rent (Demo)',
      category: 'Rent',
      amount: 1200,
      date: daysAgo(5),
      description: 'Weekly share of monthly shop rent',
      paymentMethod: 'UPI',
    },
    {
      title: 'Electricity Bill (Demo)',
      category: 'Electricity',
      amount: 420,
      date: daysAgo(3),
      description: 'Refrigerator and shop lighting bill',
      paymentMethod: 'UPI',
    },
    {
      title: 'Auto Tempo Delivery (Demo)',
      category: 'Transportation',
      amount: 260,
      date: daysAgo(1),
      description: 'Wholesale market stock transport',
      paymentMethod: 'Cash',
    },
  ];

  for (const e of demoExpenses) {
    await store.createExpense(userId, { ...e, isDemo: true });
  }

  return {
    productsAdded: createdProducts.length,
    salesAdded,
    expensesAdded: demoExpenses.length,
  };
}

let activeStore: DataStore | null = null;

export async function getDataStore(): Promise<DataStore> {
  if (activeStore) return activeStore;

  const sqlite = new SqliteDataStore();
  await sqlite.init();
  activeStore = sqlite;
  console.log('[VyapaarAI DB] Initialized SQLite database at ./data/vyapaarai.db');
  return activeStore;
}
