// src/services/financialService.ts
// Módulo financeiro completo: contas a receber, pagar, fluxo de caixa, DRE e relatórios

import { supabase } from './supabase';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { format, startOfMonth, endOfMonth, startOfYear, endOfYear, subMonths } from 'date-fns';
import { ptBR } from 'date-fns/locale';

// ========================
// TIPOS
// ========================

export type ReceivableStatus = 'pending' | 'partial' | 'paid' | 'overdue' | 'cancelled';
export type PayableStatus = 'pending' | 'paid' | 'overdue' | 'cancelled';

export interface Receivable {
  id: string;
  patient_id?: string;
  budget_id?: string;
  dentist_id?: string;
  description: string;
  total_amount: number;
  paid_amount: number;
  payment_method?: string;
  installments?: number;
  due_date?: string;
  paid_at?: string;
  status: ReceivableStatus;
  notes?: string;
  created_at: string;
  patient?: { full_name: string };
  dentist?: { full_name: string };
}

export interface Payable {
  id: string;
  description: string;
  category: string;
  supplier?: string;
  amount: number;
  due_date: string;
  paid_at?: string;
  is_recurring: boolean;
  recurrence_day?: number;
  status: PayableStatus;
  notes?: string;
  created_at: string;
}

export interface CashFlowEntry {
  date: string;
  type: 'income' | 'expense';
  description: string;
  amount: number;
  category: string;
  balance: number;
}

export interface FinancialSummary {
  totalIncome: number;
  totalExpenses: number;
  netResult: number;
  pendingReceivables: number;
  overdueReceivables: number;
  pendingPayables: number;
  overduePayables: number;
}

// ========================
// CATEGORIAS DE DESPESAS
// ========================
export const EXPENSE_CATEGORIES = [
  { label: '🏢 Aluguel', value: 'rent' },
  { label: '🔧 Manutenção', value: 'maintenance' },
  { label: '🦷 Material Odontológico', value: 'dental_material' },
  { label: '🧹 Material de Limpeza', value: 'cleaning_material' },
  { label: '💊 Farmácia', value: 'pharmacy' },
  { label: '👔 Salários', value: 'salaries' },
  { label: '🧾 Impostos', value: 'taxes' },
  { label: '💡 Utilities (Luz/Água/Internet)', value: 'utilities' },
  { label: '📢 Marketing', value: 'marketing' },
  { label: '🖥️ Software/Tecnologia', value: 'software' },
  { label: '🚗 Transporte', value: 'transport' },
  { label: '📦 Equipamentos', value: 'equipment' },
  { label: '🏦 Taxas Bancárias', value: 'bank_fees' },
  { label: '📚 Cursos/Congressos', value: 'education' },
  { label: '📋 Outros', value: 'other' },
];

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cash: '💵 Dinheiro',
  pix: '🔵 PIX',
  debit: '💳 Débito',
  credit: '💳 Crédito',
  installment: '📅 Parcelado',
  insurance: '🏥 Convênio',
};

// ========================
// CONTAS A RECEBER
// ========================

export async function getReceivables(filters?: {
  status?: ReceivableStatus;
  patientId?: string;
  dateFrom?: string;
  dateTo?: string;
}): Promise<Receivable[]> {
  let query = supabase
    .from('financial_receivables')
    .select(`*, patient:patients(full_name), dentist:profiles(full_name)`)
    .order('due_date', { ascending: true });

  if (filters?.status) query = query.eq('status', filters.status);
  if (filters?.patientId) query = query.eq('patient_id', filters.patientId);
  if (filters?.dateFrom) query = query.gte('due_date', filters.dateFrom);
  if (filters?.dateTo) query = query.lte('due_date', filters.dateTo);

  const { data } = await query.limit(200);
  return (data as Receivable[]) || [];
}

export async function createReceivable(data: Omit<Receivable, 'id' | 'created_at' | 'patient' | 'dentist'>): Promise<Receivable | null> {
  const { data: rec, error } = await supabase
    .from('financial_receivables')
    .insert({ ...data, status: 'pending' })
    .select()
    .single();
  if (error) throw error;
  return rec as Receivable;
}

export async function registerPayment(
  receivableId: string,
  amount: number,
  paymentMethod: string
): Promise<void> {
  const { data: rec } = await supabase
    .from('financial_receivables')
    .select('total_amount, paid_amount')
    .eq('id', receivableId)
    .single();

  if (!rec) return;

  const newPaid = (rec.paid_amount || 0) + amount;
  const status: ReceivableStatus = newPaid >= rec.total_amount ? 'paid' : 'partial';

  await supabase.from('financial_receivables').update({
    paid_amount: newPaid,
    payment_method: paymentMethod,
    status,
    paid_at: status === 'paid' ? new Date().toISOString() : null,
  }).eq('id', receivableId);
}

export async function createReceivableFromBudget(
  budgetId: string,
  patientId: string,
  dentistId: string,
  total: number,
  description: string
): Promise<void> {
  await supabase.from('financial_receivables').insert({
    patient_id: patientId,
    budget_id: budgetId,
    dentist_id: dentistId,
    description,
    total_amount: total,
    paid_amount: 0,
    status: 'pending',
    due_date: new Date().toISOString().split('T')[0],
  });
}

// ========================
// CONTAS A PAGAR
// ========================

export async function getPayables(filters?: {
  status?: PayableStatus;
  category?: string;
  dateFrom?: string;
  dateTo?: string;
}): Promise<Payable[]> {
  let query = supabase
    .from('financial_payables')
    .select('*')
    .order('due_date', { ascending: true });

  if (filters?.status) query = query.eq('status', filters.status);
  if (filters?.category) query = query.eq('category', filters.category);
  if (filters?.dateFrom) query = query.gte('due_date', filters.dateFrom);
  if (filters?.dateTo) query = query.lte('due_date', filters.dateTo);

  const { data } = await query.limit(200);
  return (data as Payable[]) || [];
}

export async function createPayable(data: Omit<Payable, 'id' | 'created_at'>): Promise<Payable | null> {
  const { data: payable, error } = await supabase
    .from('financial_payables')
    .insert(data)
    .select()
    .single();
  if (error) throw error;
  return payable as Payable;
}

export async function markPayableAsPaid(id: string): Promise<void> {
  await supabase.from('financial_payables').update({
    status: 'paid',
    paid_at: new Date().toISOString(),
  }).eq('id', id);
}

export async function deletePayable(id: string): Promise<void> {
  await supabase.from('financial_payables').delete().eq('id', id);
}

// Atualizar status de vencidos automaticamente
export async function updateOverdueStatuses(): Promise<void> {
  const today = new Date().toISOString().split('T')[0];

  await supabase.from('financial_receivables')
    .update({ status: 'overdue' })
    .eq('status', 'pending')
    .lt('due_date', today);

  await supabase.from('financial_payables')
    .update({ status: 'overdue' })
    .eq('status', 'pending')
    .lt('due_date', today);
}

// ========================
// FLUXO DE CAIXA
// ========================

export async function getCashFlow(
  startDate: Date,
  endDate: Date
): Promise<{ entries: CashFlowEntry[]; summary: FinancialSummary }> {
  const start = startDate.toISOString().split('T')[0];
  const end = endDate.toISOString().split('T')[0];

  const [receivables, payables] = await Promise.all([
    supabase.from('financial_receivables')
      .select('*, patient:patients(full_name)')
      .gte('paid_at', startDate.toISOString())
      .lte('paid_at', endDate.toISOString())
      .eq('status', 'paid'),
    supabase.from('financial_payables')
      .select('*')
      .gte('paid_at', startDate.toISOString())
      .lte('paid_at', endDate.toISOString())
      .eq('status', 'paid'),
  ]);

  const entries: CashFlowEntry[] = [];
  let balance = 0;

  // Receitas
  for (const r of (receivables.data || []) as Receivable[]) {
    entries.push({
      date: r.paid_at!,
      type: 'income',
      description: r.description || r.patient?.full_name || 'Receita',
      amount: r.paid_amount,
      category: 'Receita',
      balance: 0,
    });
  }

  // Despesas
  for (const p of (payables.data || []) as Payable[]) {
    entries.push({
      date: p.paid_at!,
      type: 'expense',
      description: p.description,
      amount: p.amount,
      category: p.category,
      balance: 0,
    });
  }

  // Ordenar por data
  entries.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  // Calcular saldo acumulado
  entries.forEach(e => {
    balance += e.type === 'income' ? e.amount : -e.amount;
    e.balance = balance;
  });

  const totalIncome = entries.filter(e => e.type === 'income').reduce((s, e) => s + e.amount, 0);
  const totalExpenses = entries.filter(e => e.type === 'expense').reduce((s, e) => s + e.amount, 0);

  // Pendentes
  const [pendingRec, overdueRec, pendingPay, overduePay] = await Promise.all([
    supabase.from('financial_receivables').select('total_amount, paid_amount').eq('status', 'pending'),
    supabase.from('financial_receivables').select('total_amount, paid_amount').eq('status', 'overdue'),
    supabase.from('financial_payables').select('amount').eq('status', 'pending'),
    supabase.from('financial_payables').select('amount').eq('status', 'overdue'),
  ]);

  const summary: FinancialSummary = {
    totalIncome,
    totalExpenses,
    netResult: totalIncome - totalExpenses,
    pendingReceivables: (pendingRec.data || []).reduce((s, r) => s + (r.total_amount - r.paid_amount), 0),
    overdueReceivables: (overdueRec.data || []).reduce((s, r) => s + (r.total_amount - r.paid_amount), 0),
    pendingPayables: (pendingPay.data || []).reduce((s, p) => s + p.amount, 0),
    overduePayables: (overduePay.data || []).reduce((s, p) => s + p.amount, 0),
  };

  return { entries, summary };
}

// ========================
// DRE SIMPLIFICADO
// ========================

export async function getDRE(year: number, month?: number) {
  const startDate = month
    ? startOfMonth(new Date(year, month - 1))
    : startOfYear(new Date(year, 0));
  const endDate = month
    ? endOfMonth(new Date(year, month - 1))
    : endOfYear(new Date(year, 0));

  const { entries, summary } = await getCashFlow(startDate, endDate);

  // Receita por forma de pagamento
  const receivables = await getReceivables({
    status: 'paid',
    dateFrom: startDate.toISOString().split('T')[0],
    dateTo: endDate.toISOString().split('T')[0],
  });

  const byPaymentMethod: Record<string, number> = {};
  receivables.forEach(r => {
    const method = r.payment_method || 'other';
    byPaymentMethod[method] = (byPaymentMethod[method] || 0) + r.paid_amount;
  });

  // Despesas por categoria
  const payables = await getPayables({
    status: 'paid',
    dateFrom: startDate.toISOString().split('T')[0],
    dateTo: endDate.toISOString().split('T')[0],
  });

  const byCategory: Record<string, number> = {};
  payables.forEach(p => {
    byCategory[p.category] = (byCategory[p.category] || 0) + p.amount;
  });

  return {
    period: month
      ? format(startDate, "MMMM 'de' yyyy", { locale: ptBR })
      : String(year),
    grossRevenue: summary.totalIncome,
    totalExpenses: summary.totalExpenses,
    netResult: summary.netResult,
    margin: summary.totalIncome > 0
      ? (summary.netResult / summary.totalIncome) * 100
      : 0,
    byPaymentMethod,
    byCategory,
    monthlyComparison: await getMonthlyComparison(year),
  };
}

async function getMonthlyComparison(year: number) {
  const months = [];
  for (let m = 1; m <= 12; m++) {
    const start = startOfMonth(new Date(year, m - 1));
    const end = endOfMonth(new Date(year, m - 1));
    if (start > new Date()) break;

    const { summary } = await getCashFlow(start, end);
    months.push({
      month: format(start, 'MMM', { locale: ptBR }),
      income: summary.totalIncome,
      expenses: summary.totalExpenses,
      net: summary.netResult,
    });
  }
  return months;
}

// ========================
// RELATÓRIOS EM PDF
// ========================

export async function generateFinancialReportPDF(
  dre: Awaited<ReturnType<typeof getDRE>>,
  clinicName = 'Dra. Caroline Mendes Odontologia'
): Promise<string> {
  const categoryLabel = (cat: string) =>
    EXPENSE_CATEGORIES.find(c => c.value === cat)?.label || cat;

  const monthRows = dre.monthlyComparison.map(m => `
    <tr>
      <td style="padding:8px 12px;text-transform:capitalize;">${m.month}</td>
      <td style="padding:8px 12px;text-align:right;color:#27AE60;">R$ ${m.income.toFixed(2)}</td>
      <td style="padding:8px 12px;text-align:right;color:#E74C3C;">R$ ${m.expenses.toFixed(2)}</td>
      <td style="padding:8px 12px;text-align:right;font-weight:700;color:${m.net >= 0 ? '#27AE60' : '#E74C3C'};">
        R$ ${m.net.toFixed(2)}
      </td>
    </tr>
  `).join('');

  const catRows = Object.entries(dre.byCategory).sort((a, b) => b[1] - a[1]).map(([cat, val]) => `
    <tr>
      <td style="padding:8px 12px;">${categoryLabel(cat)}</td>
      <td style="padding:8px 12px;text-align:right;color:#E74C3C;">R$ ${val.toFixed(2)}</td>
      <td style="padding:8px 12px;text-align:right;color:#9BAABB;">
        ${dre.totalExpenses > 0 ? ((val / dre.totalExpenses) * 100).toFixed(1) + '%' : '—'}
      </td>
    </tr>
  `).join('');

  const html = `
    <!DOCTYPE html><html lang="pt-BR">
    <head><meta charset="UTF-8">
    <style>
      body{font-family:Arial,sans-serif;margin:0;padding:28px;color:#1A2B45;}
      .header{border-bottom:3px solid #0B3D6B;padding-bottom:14px;margin-bottom:20px;display:flex;justify-content:space-between;align-items:flex-start;}
      .clinic{font-size:22px;font-weight:800;color:#0B3D6B;}
      .doc-title{text-align:right;}
      .doc-title h2{font-size:16px;color:#0B3D6B;margin:0;}
      .doc-title p{font-size:12px;color:#5A6D85;margin:4px 0 0;}
      .kpi-grid{display:flex;gap:16px;margin-bottom:20px;}
      .kpi{flex:1;background:#F5F7FA;border-radius:8px;padding:14px;border-top:3px solid;}
      .kpi-label{font-size:11px;color:#9BAABB;text-transform:uppercase;letter-spacing:0.5px;}
      .kpi-value{font-size:20px;font-weight:800;margin-top:4px;}
      .kpi-sub{font-size:11px;color:#9BAABB;margin-top:4px;}
      table{width:100%;border-collapse:collapse;margin-bottom:20px;}
      thead{background:#0B3D6B;}
      th{color:white;padding:10px 12px;font-size:11px;text-align:left;text-transform:uppercase;}
      th:not(:first-child){text-align:right;}
      tbody tr:nth-child(even){background:#F5F7FA;}
      .section-title{font-size:14px;font-weight:700;color:#0B3D6B;margin:20px 0 10px;text-transform:uppercase;letter-spacing:0.5px;}
      .footer{margin-top:24px;text-align:center;font-size:10px;color:#9BAABB;border-top:1px solid #EEF1F6;padding-top:10px;}
    </style>
    </head>
    <body>
      <div class="header">
        <div>
          <div class="clinic">🦷 ${clinicName}</div>
          <div style="font-size:12px;color:#5A6D85;margin-top:4px;">Demonstrativo de Resultados</div>
        </div>
        <div class="doc-title">
          <h2>DRE — ${dre.period}</h2>
          <p>Gerado em ${format(new Date(), "dd/MM/yyyy 'às' HH:mm")}</p>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi" style="border-top-color:#27AE60;">
          <div class="kpi-label">Receita Bruta</div>
          <div class="kpi-value" style="color:#27AE60;">R$ ${dre.grossRevenue.toFixed(2)}</div>
        </div>
        <div class="kpi" style="border-top-color:#E74C3C;">
          <div class="kpi-label">Total de Despesas</div>
          <div class="kpi-value" style="color:#E74C3C;">R$ ${dre.totalExpenses.toFixed(2)}</div>
        </div>
        <div class="kpi" style="border-top-color:${dre.netResult >= 0 ? '#0B3D6B' : '#E74C3C'};">
          <div class="kpi-label">Resultado Líquido</div>
          <div class="kpi-value" style="color:${dre.netResult >= 0 ? '#0B3D6B' : '#E74C3C'};">
            R$ ${dre.netResult.toFixed(2)}
          </div>
          <div class="kpi-sub">Margem: ${dre.margin.toFixed(1)}%</div>
        </div>
      </div>

      ${dre.monthlyComparison.length > 0 ? `
        <div class="section-title">📅 Evolução Mensal</div>
        <table>
          <thead><tr><th>Mês</th><th>Receita</th><th>Despesas</th><th>Resultado</th></tr></thead>
          <tbody>${monthRows}</tbody>
        </table>
      ` : ''}

      ${catRows ? `
        <div class="section-title">📊 Despesas por Categoria</div>
        <table>
          <thead><tr><th>Categoria</th><th>Valor</th><th>% do Total</th></tr></thead>
          <tbody>${catRows}</tbody>
        </table>
      ` : ''}

      <div class="footer">Documento gerado pelo sistema Clínica Dental · ${format(new Date(), 'dd/MM/yyyy HH:mm')}</div>
    </body></html>
  `;

  const { uri } = await Print.printToFileAsync({ html });
  return uri;
}

export async function printFinancialReport(uri: string): Promise<void> {
  await Print.printAsync({ uri });
}

export async function shareFinancialReport(uri: string): Promise<void> {
  const ok = await Sharing.isAvailableAsync();
  if (ok) await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Relatório Financeiro' });
}

// Ticker médio
export async function getTicketMedio(month: Date): Promise<number> {
  const start = startOfMonth(month);
  const end = endOfMonth(month);
  const { data } = await supabase
    .from('financial_receivables')
    .select('paid_amount')
    .eq('status', 'paid')
    .gte('paid_at', start.toISOString())
    .lte('paid_at', end.toISOString());
  if (!data || data.length === 0) return 0;
  return data.reduce((s, r) => s + r.paid_amount, 0) / data.length;
}
