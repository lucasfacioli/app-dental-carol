// src/services/budgetService.ts
// Orçamentos: criar, editar, aprovar, assinar, gerar PDF e compartilhar

import { supabase, Budget, BudgetItem, PriceTableItem } from './supabase';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { format, addDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';

// ========================
// BUSCAR ORÇAMENTOS
// ========================

export async function getBudgetsByPatient(patientId: string): Promise<Budget[]> {
  const { data } = await supabase
    .from('budgets')
    .select(`*, dentist:profiles(full_name), patient:patients(full_name)`)
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false });
  return (data as Budget[]) || [];
}

export async function getBudgetById(id: string): Promise<Budget | null> {
  const { data } = await supabase
    .from('budgets')
    .select(`*, dentist:profiles(full_name), patient:patients(full_name, phone, whatsapp, email)`)
    .eq('id', id)
    .single();
  return data as Budget;
}

export async function getAllBudgets(filters?: {
  status?: string;
  dentistId?: string;
  dateFrom?: string;
  dateTo?: string;
}): Promise<Budget[]> {
  let query = supabase
    .from('budgets')
    .select(`*, dentist:profiles(full_name), patient:patients(full_name)`)
    .order('created_at', { ascending: false });

  if (filters?.status) query = query.eq('status', filters.status);
  if (filters?.dentistId) query = query.eq('dentist_id', filters.dentistId);
  if (filters?.dateFrom) query = query.gte('created_at', filters.dateFrom);
  if (filters?.dateTo) query = query.lte('created_at', filters.dateTo);

  const { data } = await query.limit(100);
  return (data as Budget[]) || [];
}

// ========================
// CRIAR / EDITAR
// ========================

export interface CreateBudgetData {
  patient_id: string;
  dentist_id: string;
  items: BudgetItem[];
  discount?: number;
  payment_method?: string;
  installments?: number;
  notes?: string;
  valid_days?: number;
}

export function calculateBudgetTotals(items: BudgetItem[], globalDiscount = 0) {
  const subtotal = items.reduce((sum, item) => sum + item.total, 0);
  const discountAmount = globalDiscount;
  const total = Math.max(0, subtotal - discountAmount);
  return { subtotal, discount: discountAmount, total };
}

export async function createBudget(data: CreateBudgetData): Promise<Budget | null> {
  const { subtotal, discount, total } = calculateBudgetTotals(data.items, data.discount || 0);
  const validUntil = addDays(new Date(), data.valid_days || 30);

  const { data: budget, error } = await supabase
    .from('budgets')
    .insert({
      patient_id: data.patient_id,
      dentist_id: data.dentist_id,
      items: data.items,
      subtotal,
      discount,
      total,
      payment_method: data.payment_method || null,
      installments: data.installments || 1,
      status: 'pending',
      valid_until: validUntil.toISOString().split('T')[0],
      notes: data.notes || null,
    })
    .select()
    .single();

  if (error) throw error;
  return budget as Budget;
}

export async function updateBudget(id: string, updates: Partial<Budget>): Promise<void> {
  await supabase.from('budgets').update({
    ...updates,
    updated_at: new Date().toISOString(),
  }).eq('id', id);
}

export async function updateBudgetStatus(
  id: string,
  status: Budget['status']
): Promise<void> {
  await supabase.from('budgets')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', id);
}

// ========================
// ASSINATURA DIGITAL
// ========================

export async function saveBudgetSignature(
  budgetId: string,
  signatureBase64: string
): Promise<void> {
  try {
    const cleanBase64 = signatureBase64.replace(/^data:image\/\w+;base64,/, '');
    const fileName = `${budgetId}/signature.png`;

    const byteCharacters = atob(cleanBase64);
    const byteArray = new Uint8Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteArray[i] = byteCharacters.charCodeAt(i);
    }

    await supabase.storage.from('budgets-signed').upload(fileName, byteArray, {
      contentType: 'image/png', upsert: true,
    });

    const { data: urlData } = supabase.storage
      .from('budgets-signed').getPublicUrl(fileName);

    await supabase.from('budgets').update({
      signature_url: urlData.publicUrl,
      signed_at: new Date().toISOString(),
      status: 'approved',
    }).eq('id', budgetId);
  } catch (e) {
    console.error('Erro ao salvar assinatura do orçamento:', e);
    throw e;
  }
}

// ========================
// SIMULAÇÃO DE PARCELAMENTO
// ========================

export interface InstallmentSimulation {
  installments: number;
  monthlyValue: number;
  totalValue: number;
  interestRate: number;
  label: string;
}

export function simulateInstallments(
  total: number,
  maxInstallments = 12
): InstallmentSimulation[] {
  const options: InstallmentSimulation[] = [];

  // À vista — sem juros
  options.push({
    installments: 1,
    monthlyValue: total,
    totalValue: total,
    interestRate: 0,
    label: `À vista — R$ ${total.toFixed(2)}`,
  });

  // Parcelado sem juros (até 3x)
  for (let i = 2; i <= Math.min(3, maxInstallments); i++) {
    const monthly = total / i;
    options.push({
      installments: i,
      monthlyValue: monthly,
      totalValue: total,
      interestRate: 0,
      label: `${i}x de R$ ${monthly.toFixed(2)} sem juros`,
    });
  }

  // Parcelado com juros (1,99% ao mês)
  const MONTHLY_INTEREST = 0.0199;
  for (let i = 4; i <= maxInstallments; i++) {
    const monthly = total * (MONTHLY_INTEREST * Math.pow(1 + MONTHLY_INTEREST, i))
      / (Math.pow(1 + MONTHLY_INTEREST, i) - 1);
    const totalWithInterest = monthly * i;
    options.push({
      installments: i,
      monthlyValue: monthly,
      totalValue: totalWithInterest,
      interestRate: MONTHLY_INTEREST * 100,
      label: `${i}x de R$ ${monthly.toFixed(2)} (total R$ ${totalWithInterest.toFixed(2)})`,
    });
  }

  return options;
}

// ========================
// GERAR PDF DO ORÇAMENTO
// ========================

export async function generateBudgetPDF(
  budget: Budget & { patient?: any; dentist?: any },
  clinicName = 'Dra. Caroline Mendes Odontologia',
  clinicPhone = '',
  clinicAddress = ''
): Promise<string> {
  const date = format(new Date(budget.created_at), "dd 'de' MMMM 'de' yyyy", { locale: ptBR });
  const validUntil = format(new Date(budget.valid_until), "dd/MM/yyyy", { locale: ptBR });
  const items = budget.items as BudgetItem[];

  const statusLabels: Record<string, string> = {
    pending: '⏳ Pendente',
    approved: '✅ Aprovado',
    partial: '🔶 Parcialmente aprovado',
    rejected: '❌ Recusado',
    expired: '🕐 Expirado',
  };

  const paymentLabels: Record<string, string> = {
    cash: 'Dinheiro',
    pix: 'PIX',
    debit: 'Cartão de Débito',
    credit: 'Cartão de Crédito',
    installment: `Parcelado em ${budget.installments}x`,
    insurance: 'Convênio',
  };

  const itemsHTML = items.map(item => `
    <tr>
      <td style="padding:10px 12px;font-size:13px;color:#333;border-bottom:1px solid #eee;">
        ${item.procedure_name}
      </td>
      <td style="padding:10px 12px;font-size:13px;text-align:center;border-bottom:1px solid #eee;">
        ${item.quantity}
      </td>
      <td style="padding:10px 12px;font-size:13px;text-align:right;border-bottom:1px solid #eee;">
        R$ ${item.unit_price.toFixed(2)}
      </td>
      <td style="padding:10px 12px;font-size:13px;text-align:right;border-bottom:1px solid #eee;color:#E74C3C;">
        ${item.discount > 0 ? `- R$ ${item.discount.toFixed(2)}` : '—'}
      </td>
      <td style="padding:10px 12px;font-size:13px;font-weight:700;text-align:right;border-bottom:1px solid #eee;color:#0B3D6B;">
        R$ ${item.total.toFixed(2)}
      </td>
    </tr>
  `).join('');

  const html = `
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
      <meta charset="UTF-8">
      <style>
        body{font-family:Arial,sans-serif;margin:0;padding:28px;color:#1A2B45;font-size:13px;}
        .header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #0B3D6B;padding-bottom:16px;margin-bottom:20px;}
        .clinic-name{font-size:24px;font-weight:800;color:#0B3D6B;}
        .clinic-info{font-size:12px;color:#5A6D85;margin-top:4px;}
        .doc-info{text-align:right;}
        .doc-number{font-size:13px;font-weight:700;color:#0B3D6B;}
        .doc-date{font-size:12px;color:#5A6D85;margin-top:4px;}
        .status-badge{display:inline-block;padding:4px 12px;border-radius:20px;font-size:12px;font-weight:700;margin-top:8px;
          background:${budget.status==='approved'?'#E9F7EF':budget.status==='rejected'?'#FDEDEC':'#FEF9E7'};
          color:${budget.status==='approved'?'#27AE60':budget.status==='rejected'?'#E74C3C':'#F39C12'};}
        .patient-section{display:flex;gap:32px;background:#F5F7FA;border-radius:8px;padding:14px;margin-bottom:20px;}
        .field label{font-size:10px;text-transform:uppercase;color:#9BAABB;letter-spacing:0.5px;}
        .field span{font-size:14px;font-weight:700;color:#1A2B45;display:block;margin-top:2px;}
        table{width:100%;border-collapse:collapse;margin-bottom:20px;}
        thead{background:#0B3D6B;}
        th{color:white;padding:10px 12px;font-size:11px;text-align:left;text-transform:uppercase;letter-spacing:0.5px;}
        th:not(:first-child){text-align:right;}
        .totals{display:flex;justify-content:flex-end;margin-bottom:20px;}
        .totals-box{width:280px;background:#F5F7FA;border-radius:8px;padding:14px;}
        .total-row{display:flex;justify-content:space-between;padding:6px 0;font-size:13px;border-bottom:1px solid #eee;}
        .total-final{font-weight:800;font-size:16px;color:#0B3D6B;border-bottom:none;}
        .payment-box{background:#E8F1FA;border-radius:8px;padding:12px;margin-bottom:20px;}
        .payment-title{font-size:12px;font-weight:700;color:#0B3D6B;text-transform:uppercase;margin-bottom:6px;}
        .validity{font-size:12px;color:#E74C3C;margin-bottom:16px;}
        .signature-area{border-top:2px solid #0B3D6B;padding-top:20px;margin-top:20px;}
        .sig-title{font-size:13px;font-weight:700;color:#0B3D6B;margin-bottom:12px;}
        .sig-box{border:1px solid #DDE3EC;border-radius:8px;padding:10px;text-align:center;}
        .sig-img{max-height:70px;max-width:250px;}
        .sig-meta{font-size:11px;color:#9BAABB;margin-top:6px;}
        .notes-box{background:#FFFDE7;border-left:4px solid #F39C12;padding:12px;border-radius:4px;margin-bottom:16px;}
        .footer{margin-top:28px;text-align:center;font-size:10px;color:#9BAABB;border-top:1px solid #EEF1F6;padding-top:10px;}
      </style>
    </head>
    <body>
      <div class="header">
        <div>
          <div class="clinic-name">🦷 ${clinicName}</div>
          <div class="clinic-info">${clinicPhone}${clinicAddress ? ' · ' + clinicAddress : ''}</div>
        </div>
        <div class="doc-info">
          <div class="doc-number">ORÇAMENTO</div>
          <div class="doc-date">Emitido em ${date}</div>
          <div class="status-badge">${statusLabels[budget.status] || budget.status}</div>
        </div>
      </div>

      <div class="patient-section">
        <div class="field"><label>Paciente</label><span>${budget.patient?.full_name || '—'}</span></div>
        <div class="field"><label>Dentista</label><span>Dr(a). ${budget.dentist?.full_name || '—'}</span></div>
        <div class="field"><label>Válido até</label><span>${validUntil}</span></div>
      </div>

      <table>
        <thead>
          <tr>
            <th style="width:50%">Procedimento</th>
            <th>Qtd</th>
            <th>Valor Unit.</th>
            <th>Desconto</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>${itemsHTML}</tbody>
      </table>

      <div class="totals">
        <div class="totals-box">
          <div class="total-row"><span>Subtotal</span><span>R$ ${budget.subtotal.toFixed(2)}</span></div>
          ${budget.discount > 0 ? `<div class="total-row" style="color:#E74C3C"><span>Desconto</span><span>- R$ ${budget.discount.toFixed(2)}</span></div>` : ''}
          <div class="total-row total-final"><span>TOTAL</span><span>R$ ${budget.total.toFixed(2)}</span></div>
        </div>
      </div>

      ${budget.payment_method ? `
        <div class="payment-box">
          <div class="payment-title">💳 Forma de Pagamento</div>
          <div>${paymentLabels[budget.payment_method] || budget.payment_method}</div>
          ${budget.installments && budget.installments > 1
            ? `<div>Parcelado em ${budget.installments}x de R$ ${(budget.total / budget.installments).toFixed(2)}</div>`
            : ''}
        </div>
      ` : ''}

      <p class="validity">⚠️ Este orçamento é válido até ${validUntil}. Após esta data, os valores poderão ser revisados.</p>

      ${budget.notes ? `
        <div class="notes-box"><strong>Observações:</strong> ${budget.notes}</div>
      ` : ''}

      <div class="signature-area">
        <div class="sig-title">Aprovação e Assinatura do Paciente</div>
        <p style="font-size:12px;color:#5A6D85;margin-bottom:14px;">
          Ao assinar, o paciente declara estar de acordo com os procedimentos e valores descritos neste orçamento.
        </p>
        ${budget.signature_url ? `
          <div class="sig-box">
            <img src="${budget.signature_url}" class="sig-img" alt="Assinatura" />
            <div class="sig-meta">
              Aprovado digitalmente em ${budget.signed_at
                ? format(new Date(budget.signed_at), "dd/MM/yyyy 'às' HH:mm")
                : '—'}
            </div>
          </div>
        ` : `
          <div style="height:70px;border-bottom:1px solid #333;margin:0 40px 8px;"></div>
          <div style="text-align:center;font-size:12px;color:#9BAABB;">Assinatura do paciente</div>
        `}
      </div>

      <div class="footer">
        Documento gerado pelo sistema Clínica Dental · ${format(new Date(), 'dd/MM/yyyy HH:mm')}
      </div>
    </body>
    </html>
  `;

  const { uri } = await Print.printToFileAsync({ html });
  return uri;
}

export async function printBudget(uri: string): Promise<void> {
  await Print.printAsync({ uri });
}

export async function shareBudget(uri: string, patientName: string): Promise<void> {
  const available = await Sharing.isAvailableAsync();
  if (available) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: `Orçamento — ${patientName}`,
    });
  }
}

// ========================
// TABELA DE PREÇOS
// ========================

export async function getPriceTable(tableType = 'private'): Promise<PriceTableItem[]> {
  const { data } = await supabase
    .from('price_table')
    .select('*')
    .eq('table_type', tableType)
    .eq('is_active', true)
    .order('category')
    .order('name');
  return (data as PriceTableItem[]) || [];
}

export async function getAllPriceItems(): Promise<PriceTableItem[]> {
  const { data } = await supabase
    .from('price_table')
    .select('*')
    .order('category')
    .order('name');
  return (data as PriceTableItem[]) || [];
}

export async function createPriceItem(item: Omit<PriceTableItem, 'id'>): Promise<PriceTableItem | null> {
  const { data, error } = await supabase
    .from('price_table')
    .insert(item)
    .select()
    .single();
  if (error) throw error;
  return data as PriceTableItem;
}

export async function updatePriceItem(id: string, updates: Partial<PriceTableItem>): Promise<void> {
  await supabase.from('price_table').update({
    ...updates,
    updated_at: new Date().toISOString(),
  }).eq('id', id);
}

export async function bulkAdjustPrices(
  percentage: number,
  category?: string
): Promise<void> {
  // Busca itens para ajustar
  let query = supabase.from('price_table').select('id, price').eq('is_active', true);
  if (category) query = query.eq('category', category);
  const { data } = await query;
  if (!data) return;

  // Atualiza cada item com o novo preço
  const factor = 1 + percentage / 100;
  await Promise.all(data.map(item =>
    supabase.from('price_table')
      .update({ price: Math.round(item.price * factor * 100) / 100 })
      .eq('id', item.id)
  ));
}

export async function togglePriceItemStatus(id: string, isActive: boolean): Promise<void> {
  await supabase.from('price_table').update({ is_active: isActive }).eq('id', id);
}

export const PROCEDURE_CATEGORIES = [
  'Geral', 'Preventivo', 'Restaurações', 'Endodontia',
  'Cirurgia', 'Prótese', 'Implantodontia', 'Estética',
  'Ortodontia', 'Periodontia', 'Radiologia', 'Outros',
];
