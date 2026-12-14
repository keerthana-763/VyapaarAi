export type LanguageCode = 'en' | 'kn' | 'hi';

export type PaymentMethod = 'Cash' | 'UPI' | 'Card' | 'Other';

export type ExpenseCategory =
  | 'Rent'
  | 'Electricity'
  | 'Transportation'
  | 'Employee salary'
  | 'Product purchasing'
  | 'Maintenance'
  | 'Other';

export interface UserRecord {
  id: string;
  fullName: string;
  businessName: string;
  email: string;
  phone: string;
  businessCategory: string;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
}

export interface PublicUser {
  id: string;
  fullName: string;
  businessName: string;
  email: string;
  phone: string;
  businessCategory: string;
  createdAt: string;
}

export interface UserPreferencesRecord {
  userId: string;
  language: LanguageCode;
  lowStockAlertsEnabled: boolean;
  dailySummaryEnabled: boolean;
  currency: string;
  updatedAt: string;
}

export interface ProductRecord {
  id: string;
  userId: string;
  productCode: string;
  name: string;
  category: string;
  purchasePrice: number;
  sellingPrice: number;
  quantity: number;
  minStockLevel: number;
  supplierName: string;
  unit: string;
  isDemo: boolean;
  dateAdded: string;
  updatedAt: string;
}

export interface SaleItem {
  productId: string;
  productCode: string;
  productName: string;
  quantity: number;
  purchasePrice: number;
  sellingPrice: number;
  lineTotal: number;
  lineCost: number;
}

export interface SaleRecord {
  id: string;
  userId: string;
  invoiceNumber: string;
  items: SaleItem[];
  subtotal: number;
  discount: number;
  totalAmount: number;
  totalCost: number;
  grossProfit: number;
  paymentMethod: PaymentMethod;
  customerName: string;
  notes: string;
  isDemo: boolean;
  saleDate: string;
  createdAt: string;
}

export interface ExpenseRecord {
  id: string;
  userId: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  date: string;
  description: string;
  paymentMethod: PaymentMethod;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AlertRecord {
  id: string;
  userId: string;
  productId: string;
  productName: string;
  availableQuantity: number;
  minRequiredQuantity: number;
  suggestedRestockQuantity: number;
  severity: 'warning' | 'critical';
  isRead: boolean;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessageRecord {
  id: string;
  userId: string;
  role: 'user' | 'assistant';
  content: string;
  language: LanguageCode;
  createdAt: string;
}
