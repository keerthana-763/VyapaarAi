import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { env } from '../config/env.ts';
import type {
  AlertRecord,
  ChatMessageRecord,
  ExpenseRecord,
  LanguageCode,
  ProductRecord,
  PublicUser,
  SaleRecord,
} from '../types.ts';
import { computeBusinessMetrics } from './analyticsService.ts';

export interface BusinessInsightItem {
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

export interface InsightsResponse {
  sufficientData: boolean;
  insufficientReason?: string;
  generatedAt: string;
  language: LanguageCode;
  insights: BusinessInsightItem[];
}

function getLanguageInstruction(language: LanguageCode): string {
  if (language === 'kn') {
    return 'Respond clearly in Kannada (ಕನ್ನಡ) using simple everyday shopkeeper words. You may keep INR currency symbols (₹) and product names readable.';
  }
  if (language === 'hi') {
    return 'Respond clearly in Hindi (हिन्दी) using simple everyday shopkeeper words. You may keep INR currency symbols (₹) and product names readable.';
  }
  return 'Respond clearly in simple, practical English suitable for a local small business owner in India.';
}

function getGeminiClient(): GoogleGenAI {
  if (!env.geminiApiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey: env.geminiApiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildBusinessContextSnapshot(params: {
  user: PublicUser;
  products: ProductRecord[];
  sales: SaleRecord[];
  expenses: ExpenseRecord[];
  alerts: AlertRecord[];
}) {
  const metrics = computeBusinessMetrics({
    products: params.products,
    sales: params.sales,
    expenses: params.expenses,
    alerts: params.alerts,
    period: 'all',
  });

  const lowOrOutStock = params.products
    .filter((p) => p.quantity < p.minStockLevel || p.quantity === 0)
    .map((p) => ({
      name: p.name,
      category: p.category,
      availableQty: p.quantity,
      unit: p.unit,
      minStockLevel: p.minStockLevel,
      suggestedRestockQty: Math.max(p.minStockLevel * 2 - p.quantity, Math.max(p.minStockLevel, 5)),
    }));

  const slowMovingProducts = metrics.productPerformance
    .filter((p) => p.unitsSold === 0 || p.unitsSold <= 2)
    .slice(0, 8);

  return {
    businessProfile: {
      businessName: params.user.businessName,
      ownerName: params.user.fullName,
      category: params.user.businessCategory,
      currency: 'INR',
      todayDate: new Date().toISOString().slice(0, 10),
    },
    summary: metrics.summary,
    topSellingProducts: metrics.productPerformance.slice(0, 8),
    slowMovingProducts,
    lowAndOutOfStockProducts: lowOrOutStock,
    expenseBreakdown: metrics.expenseBreakdown,
    recentSales: params.sales.slice(0, 12).map((s) => ({
      invoiceNumber: s.invoiceNumber,
      saleDate: s.saleDate,
      totalAmount: s.totalAmount,
      grossProfit: s.grossProfit,
      paymentMethod: s.paymentMethod,
      items: s.items.map((i) => ({ name: i.productName, qty: i.quantity, total: i.lineTotal })),
    })),
    recentExpenses: params.expenses.slice(0, 12).map((e) => ({
      title: e.title,
      category: e.category,
      amount: e.amount,
      date: e.date,
    })),
    dailyTrendLast14Days: metrics.dailySeries.slice(-14),
    weeklyTrend: metrics.weeklySeries.slice(-8),
    monthlyTrend: metrics.monthlySeries.slice(-6),
  };
}

export async function generateBusinessChatReply(params: {
  user: PublicUser;
  products: ProductRecord[];
  sales: SaleRecord[];
  expenses: ExpenseRecord[];
  alerts: AlertRecord[];
  history: ChatMessageRecord[];
  question: string;
  language: LanguageCode;
}): Promise<string> {
  const ai = getGeminiClient();
  const snapshot = buildBusinessContextSnapshot(params);

  const systemInstruction = [
    'You are VyapaarAI, a practical, trustworthy AI business assistant for small shopkeepers and local business owners in India.',
    getLanguageInstruction(params.language),
    'STRICT GROUNDING RULES:',
    '1. Use ONLY the verified business records provided in the JSON snapshot below.',
    '2. NEVER fabricate, guess, or invent sales numbers, product names, profits, or percentages not supported by the snapshot.',
    '3. If the business has insufficient records (for example, 0 sales or 0 products or 0 expenses for the asked topic), clearly tell the owner what data is missing and invite them to log a few transactions first.',
    '4. Explain financial concepts simply (Revenue = money collected from sales; Gross Profit = Sales minus item purchase cost; Net Profit = Gross Profit minus operating expenses like rent/electricity/salaries).',
    '5. Keep answers concise, structured with short bullet points when helpful, and end with 1-2 practical next steps the shopkeeper can take today.',
    '',
    `VERIFIED BUSINESS DATA SNAPSHOT (User: ${params.user.businessName}):`,
    JSON.stringify(snapshot),
  ].join('\n');

  const recentTurns = params.history.slice(-8).map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: [
      ...recentTurns,
      { role: 'user', parts: [{ text: params.question }] },
    ],
    config: {
      systemInstruction,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  const text = (response.text || '').trim();
  if (!text) {
    throw new Error('Gemini returned an empty response. Please try asking again.');
  }
  return text;
}

export async function generateBusinessInsights(params: {
  user: PublicUser;
  products: ProductRecord[];
  sales: SaleRecord[];
  expenses: ExpenseRecord[];
  alerts: AlertRecord[];
  language: LanguageCode;
}): Promise<InsightsResponse> {
  const generatedAt = new Date().toISOString();

  // Honest insufficiency check: never fabricate predictions when data is sparse
  if (params.products.length === 0 || params.sales.length < 2) {
    const reasons: Record<LanguageCode, string> = {
      en: `VyapaarAI needs at least 1 product in inventory and 2 recorded sales transactions to generate reliable, data-backed insights. Currently you have ${params.products.length} product(s) and ${params.sales.length} sale(s). Add a few real transactions or load Sample Shop Data from Settings to preview insights.`,
      kn: `ವಿಶ್ವಾಸಾರ್ಹ ವ್ಯಾಪಾರ ಒಳನೋಟಗಳನ್ನು ನೀಡಲು ಕನಿಷ್ಠ 1 ಉತ್ಪನ್ನ ಮತ್ತು 2 ಮಾರಾಟ ದಾಖಲೆಗಳು ಬೇಕಾಗುತ್ತವೆ. ಪ್ರಸ್ತುತ ನಿಮ್ಮಲ್ಲಿ ${params.products.length} ಉತ್ಪನ್ನ(ಗಳು) ಮತ್ತು ${params.sales.length} ಮಾರಾಟ(ಗಳು) ಇವೆ. ದಯವಿಟ್ಟು ಕೆಲವು ಮಾರಾಟಗಳನ್ನು ಸೇರಿಸಿ.`,
      hi: `सटीक व्यावसायिक सुझाव तैयार करने के लिए कम से कम 1 उत्पाद और 2 बिक्री रिकॉर्ड आवश्यक हैं। अभी आपके खाते में ${params.products.length} उत्पाद और ${params.sales.length} बिक्री दर्ज हैं। कृपया कुछ बिक्री जोड़ें या सेटिंग्स से सैंपल डेटा लोड करें।`,
    };
    return {
      sufficientData: false,
      insufficientReason: reasons[params.language],
      generatedAt,
      language: params.language,
      insights: [],
    };
  }

  const ai = getGeminiClient();
  const snapshot = buildBusinessContextSnapshot(params);

  const systemInstruction = [
    'You are VyapaarAI Business Intelligence Engine.',
    getLanguageInstruction(params.language),
    'Analyze the verified business snapshot and produce 4 to 6 concrete, non-fabricated insights covering:',
    '- Best-selling products and high-margin items',
    '- Slow-moving products (only if any have low/zero sales in the data)',
    '- Sales trend (growth or decline based strictly on the recorded daily/weekly data)',
    '- High-expense categories (if expenses exist)',
    '- Inventory shortage predictions and specific restocking quantities',
    '- Practical business improvement opportunities',
    'NEVER invent statistics. Every supportingData string must quote exact figures from the snapshot.',
  ].join('\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Generate structured business insights from this verified shop snapshot:\n${JSON.stringify(snapshot)}`,
    config: {
      systemInstruction,
      thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          insights: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                category: {
                  type: Type.STRING,
                  description:
                    'One of: best_seller, slow_moving, sales_trend, expense_alert, stock_prediction, restock, opportunity',
                },
                severity: {
                  type: Type.STRING,
                  description: 'One of: positive, warning, critical, info',
                },
                title: { type: Type.STRING },
                explanation: { type: Type.STRING },
                supportingData: { type: Type.STRING },
                suggestedAction: { type: Type.STRING },
              },
              required: ['id', 'category', 'severity', 'title', 'explanation', 'supportingData', 'suggestedAction'],
            },
          },
        },
        required: ['insights'],
      },
    },
  });

  const rawText = (response.text || '').trim();
  const parsed = JSON.parse(rawText) as { insights?: BusinessInsightItem[] };
  const validCategories = new Set([
    'best_seller',
    'slow_moving',
    'sales_trend',
    'expense_alert',
    'stock_prediction',
    'restock',
    'opportunity',
  ]);
  const validSeverities = new Set(['positive', 'warning', 'critical', 'info']);

  const insights: BusinessInsightItem[] = (parsed.insights || []).map((item, idx) => ({
    id: item.id || `insight-${idx + 1}`,
    category: validCategories.has(item.category) ? item.category : 'opportunity',
    severity: validSeverities.has(item.severity) ? item.severity : 'info',
    title: item.title,
    explanation: item.explanation,
    supportingData: item.supportingData,
    suggestedAction: item.suggestedAction,
  }));

  return {
    sufficientData: true,
    generatedAt,
    language: params.language,
    insights,
  };
}
