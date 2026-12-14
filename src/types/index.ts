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

export interface PublicUser {
  id: string;
  fullName: string;
  businessName: string;
  email: string;
  phone: string;
  businessCategory: string;
  createdAt: string;
}

export interface UserPreferences {
  userId: string;
  language: LanguageCode;
  lowStockAlertsEnabled: boolean;
  dailySummaryEnabled: boolean;
  currency: string;
  updatedAt: string;
}

export interface Product {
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

export interface Sale {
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

export interface Expense {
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

export interface AlertItem {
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

export interface ChatMessage {
  id: string;
  userId: string;
  role: 'user' | 'assistant';
  content: string;
  language: LanguageCode;
  createdAt: string;
}

export interface BusinessInsight {
  id: string;
  category:
    | 'best_seller'
    | 'slow_moving'
    | 'sales_trend'
    | 'expense_alert'
    | 'stock_prediction'
    | 'restock'
    | 'opportunity';
  severity: 'positive' | 'warning' | 'critical' | 'info';
  title: string;
  explanation: string;
  supportingData: string;
  suggestedAction: string;
}

export interface InsightsPayload {
  sufficientData: boolean;
  insufficientReason?: string;
  generatedAt: string;
  language: LanguageCode;
  insights: BusinessInsight[];
}

export interface BusinessMetricsSummary {
  period: 'daily' | 'weekly' | 'monthly' | 'all';
  startDate: string | null;
  endDate: string | null;
  hasDemoData: boolean;
  summary: {
    salesCountToday: number;
    totalSalesToday: number;
    totalSalesCount: number;
    totalRevenue: number;
    totalCostOfGoodsSold: number;
    totalGrossProfit: number;
    totalOperatingExpenses: number;
    totalPurchaseExpenses: number;
    totalAllExpenses: number;
    estimatedNetProfit: number;
    totalProducts: number;
    availableStockUnits: number;
    lowStockProducts: number;
    outOfStockProducts: number;
    inventoryCostValue: number;
    inventoryRetailValue: number;
    unreadAlertsCount: number;
  };
  dailySeries: Array<{
    date: string;
    label: string;
    revenue: number;
    grossProfit: number;
    operatingExpenses: number;
    netProfit: number;
    salesCount: number;
  }>;
  weeklySeries: Array<{
    weekStart: string;
    label: string;
    revenue: number;
    grossProfit: number;
    operatingExpenses: number;
    netProfit: number;
    salesCount: number;
  }>;
  monthlySeries: Array<{
    month: string;
    label: string;
    revenue: number;
    grossProfit: number;
    operatingExpenses: number;
    netProfit: number;
    salesCount: number;
  }>;
  categorySales: Array<{
    category: string;
    revenue: number;
    unitsSold: number;
  }>;
  productPerformance: Array<{
    productId: string;
    productCode: string;
    name: string;
    category: string;
    unitsSold: number;
    revenue: number;
    grossProfit: number;
    currentStock: number;
    minStockLevel: number;
  }>;
  expenseBreakdown: Array<{
    category: string;
    amount: number;
    isOperating: boolean;
  }>;
  recentActivity: Array<{
    id: string;
    type: 'sale' | 'expense' | 'product';
    title: string;
    subtitle: string;
    amount: number | null;
    timestamp: string;
    isDemo: boolean;
  }>;
}
