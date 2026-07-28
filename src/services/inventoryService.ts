// src/services/inventoryService.ts
// Estoque: materiais, compras, alertas de reabastecimento e fornecedores

import { supabase } from './supabase';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

// ========================
// TIPOS
// ========================

export interface InventoryItem {
  id: string;
  name: string;
  brand?: string;
  reference?: string;
  category: string;
  unit: string;
  quantity: number;
  min_quantity: number;
  location?: string;
  expiry_date?: string;
  preferred_supplier?: string;
  notes?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PurchaseOrder {
  id: string;
  item_id: string;
  item_name: string;
  quantity_requested: number;
  quantity_received?: number;
  unit_price?: number;
  total_price?: number;
  supplier?: string;
  status: 'pending' | 'ordered' | 'received' | 'cancelled';
  notes?: string;
  requested_by?: string;
  requested_at: string;
  received_at?: string;
  invoice_url?: string;
  item?: InventoryItem;
}

export interface StockMovement {
  id: string;
  item_id: string;
  type: 'in' | 'out' | 'adjustment';
  quantity: number;
  reason?: string;
  performed_by?: string;
  created_at: string;
  item?: InventoryItem;
}

// ========================
// CATEGORIAS
// ========================
export const INVENTORY_CATEGORIES = [
  { label: '🦷 Material Odontológico', value: 'dental_material' },
  { label: '💊 Medicamentos', value: 'medications' },
  { label: '🧤 EPI / Proteção', value: 'ppe' },
  { label: '🧹 Limpeza e Higiene', value: 'cleaning' },
  { label: '📄 Material de Escritório', value: 'office' },
  { label: '🔧 Manutenção', value: 'maintenance' },
  { label: '🖨️ Impressão', value: 'printing' },
  { label: '📦 Outros', value: 'other' },
];

export const UNIT_OPTIONS = [
  { label: 'Unidade (un)', value: 'un' },
  { label: 'Caixa (cx)', value: 'cx' },
  { label: 'Pacote (pct)', value: 'pct' },
  { label: 'Frasco (fr)', value: 'fr' },
  { label: 'Tubo (tb)', value: 'tb' },
  { label: 'Rolo (rl)', value: 'rl' },
  { label: 'Par (par)', value: 'par' },
  { label: 'Litro (L)', value: 'L' },
  { label: 'Mililitro (mL)', value: 'mL' },
  { label: 'Grama (g)', value: 'g' },
  { label: 'Kilograma (kg)', value: 'kg' },
  { label: 'Metro (m)', value: 'm' },
];

// Itens padrão para consultório odontológico
export const DEFAULT_INVENTORY_ITEMS = [
  { name: 'Luva de Procedimento (M)', category: 'ppe', unit: 'cx', min_quantity: 2 },
  { name: 'Luva de Procedimento (G)', category: 'ppe', unit: 'cx', min_quantity: 2 },
  { name: 'Máscara Cirúrgica', category: 'ppe', unit: 'cx', min_quantity: 3 },
  { name: 'Gorro Descartável', category: 'ppe', unit: 'pct', min_quantity: 2 },
  { name: 'Avental Descartável', category: 'ppe', unit: 'pct', min_quantity: 1 },
  { name: 'Óculos de Proteção', category: 'ppe', unit: 'un', min_quantity: 3 },
  { name: 'Anestésico Tópico (Benzocaína)', category: 'dental_material', unit: 'fr', min_quantity: 2 },
  { name: 'Anestésico Injetável (Lidocaína 2%)', category: 'dental_material', unit: 'cx', min_quantity: 2 },
  { name: 'Agulha Curta 30g', category: 'dental_material', unit: 'cx', min_quantity: 2 },
  { name: 'Agulha Longa 27g', category: 'dental_material', unit: 'cx', min_quantity: 1 },
  { name: 'Resina Composta A2', category: 'dental_material', unit: 'un', min_quantity: 3 },
  { name: 'Resina Composta A3', category: 'dental_material', unit: 'un', min_quantity: 3 },
  { name: 'Resina Flow', category: 'dental_material', unit: 'un', min_quantity: 2 },
  { name: 'Adesivo (Bond)', category: 'dental_material', unit: 'un', min_quantity: 2 },
  { name: 'Fotopolimerizador (lâmpada)', category: 'dental_material', unit: 'un', min_quantity: 1 },
  { name: 'Clorexidina 0,12% (bochecho)', category: 'dental_material', unit: 'fr', min_quantity: 5 },
  { name: 'Hipoclorito de Sódio 1%', category: 'dental_material', unit: 'fr', min_quantity: 3 },
  { name: 'Algodão em Rolo', category: 'dental_material', unit: 'pct', min_quantity: 3 },
  { name: 'Gaze Estéril', category: 'dental_material', unit: 'pct', min_quantity: 5 },
  { name: 'Sugador Descartável', category: 'dental_material', unit: 'pct', min_quantity: 5 },
  { name: 'Papel Articular', category: 'dental_material', unit: 'cx', min_quantity: 2 },
  { name: 'Lixa de Acabamento', category: 'dental_material', unit: 'pct', min_quantity: 3 },
  { name: 'Álcool 70%', category: 'cleaning', unit: 'fr', min_quantity: 3 },
  { name: 'Sabonete Líquido', category: 'cleaning', unit: 'fr', min_quantity: 3 },
  { name: 'Toalha de Papel', category: 'cleaning', unit: 'pct', min_quantity: 5 },
  { name: 'Papel para Receita', category: 'office', unit: 'pct', min_quantity: 2 },
  { name: 'Bainha para Raio-X', category: 'dental_material', unit: 'pct', min_quantity: 2 },
];

// ========================
// OPERAÇÕES DE ESTOQUE
// ========================

export async function getInventoryItems(filters?: {
  category?: string;
  showLowStock?: boolean;
  showExpiring?: boolean;
  search?: string;
}): Promise<InventoryItem[]> {
  let query = supabase
    .from('inventory')
    .select('*')
    .eq('is_active', true)
    .order('category')
    .order('name');

  if (filters?.category) query = query.eq('category', filters.category);
  if (filters?.search) query = query.ilike('name', `%${filters.search}%`);

  const { data } = await query;
  let items = (data as InventoryItem[]) || [];

  if (filters?.showLowStock) {
    items = items.filter(i => i.quantity <= i.min_quantity);
  }

  if (filters?.showExpiring) {
    const thirtyDays = new Date();
    thirtyDays.setDate(thirtyDays.getDate() + 30);
    items = items.filter(i => i.expiry_date && new Date(i.expiry_date) <= thirtyDays);
  }

  return items;
}

export async function getLowStockItems(): Promise<InventoryItem[]> {
  const { data } = await supabase
    .from('inventory')
    .select('*')
    .eq('is_active', true)
    .order('name');

  const items = (data as InventoryItem[]) || [];
  return items.filter(i => i.quantity <= i.min_quantity);
}

export async function getInventoryStats() {
  const items = await getInventoryItems();
  const lowStock = items.filter(i => i.quantity <= i.min_quantity);
  const outOfStock = items.filter(i => i.quantity === 0);

  const thirtyDays = new Date();
  thirtyDays.setDate(thirtyDays.getDate() + 30);
  const expiring = items.filter(
    i => i.expiry_date && new Date(i.expiry_date) <= thirtyDays
  );

  return {
    total: items.length,
    lowStock: lowStock.length,
    outOfStock: outOfStock.length,
    expiring: expiring.length,
  };
}

export async function createInventoryItem(
  item: Omit<InventoryItem, 'id' | 'created_at' | 'updated_at'>
): Promise<InventoryItem | null> {
  const { data, error } = await supabase
    .from('inventory')
    .insert({ ...item, is_active: true })
    .select()
    .single();
  if (error) throw error;
  return data as InventoryItem;
}

export async function updateInventoryItem(
  id: string,
  updates: Partial<InventoryItem>
): Promise<void> {
  await supabase
    .from('inventory')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id);
}

export async function adjustStock(
  itemId: string,
  newQuantity: number,
  reason: string
): Promise<void> {
  await supabase
    .from('inventory')
    .update({ quantity: newQuantity, updated_at: new Date().toISOString() })
    .eq('id', itemId);
}

export async function addStock(
  itemId: string,
  quantityToAdd: number
): Promise<void> {
  const { data } = await supabase
    .from('inventory')
    .select('quantity')
    .eq('id', itemId)
    .single();
  if (!data) return;
  await supabase
    .from('inventory')
    .update({
      quantity: (data.quantity || 0) + quantityToAdd,
      updated_at: new Date().toISOString(),
    })
    .eq('id', itemId);
}

export async function deactivateItem(id: string): Promise<void> {
  await supabase.from('inventory').update({ is_active: false }).eq('id', id);
}

// ========================
// LISTA DE COMPRAS
// ========================

export async function getPurchaseOrders(status?: string): Promise<PurchaseOrder[]> {
  let query = supabase
    .from('purchase_orders')
    .select(`*, item:inventory(*)`)
    .order('requested_at', { ascending: false });

  if (status) query = query.eq('status', status);

  const { data } = await query.limit(100);
  return (data as PurchaseOrder[]) || [];
}

export async function createPurchaseOrder(order: {
  item_id: string;
  item_name: string;
  quantity_requested: number;
  supplier?: string;
  notes?: string;
  requested_by?: string;
}): Promise<PurchaseOrder | null> {
  const { data, error } = await supabase
    .from('purchase_orders')
    .insert({ ...order, status: 'pending', requested_at: new Date().toISOString() })
    .select()
    .single();
  if (error) throw error;
  return data as PurchaseOrder;
}

export async function receivePurchaseOrder(
  id: string,
  quantityReceived: number,
  unitPrice?: number
): Promise<void> {
  const { data: order } = await supabase
    .from('purchase_orders')
    .select('item_id, quantity_requested')
    .eq('id', id)
    .single();

  if (!order) return;

  await Promise.all([
    supabase.from('purchase_orders').update({
      status: 'received',
      quantity_received: quantityReceived,
      unit_price: unitPrice,
      total_price: unitPrice ? unitPrice * quantityReceived : null,
      received_at: new Date().toISOString(),
    }).eq('id', id),
    addStock(order.item_id, quantityReceived),
  ]);
}

export async function cancelPurchaseOrder(id: string): Promise<void> {
  await supabase.from('purchase_orders').update({ status: 'cancelled' }).eq('id', id);
}

// Gerar lista de compras automática (itens abaixo do mínimo)
export async function generateShoppingList(): Promise<{
  item: InventoryItem;
  suggestedQty: number;
}[]> {
  const lowStock = await getLowStockItems();
  return lowStock.map(item => ({
    item,
    suggestedQty: Math.max(item.min_quantity * 2 - item.quantity, 1),
  }));
}

// ========================
// GERAR PDF DA LISTA DE COMPRAS
// ========================

export async function generateShoppingListPDF(
  items: { item: InventoryItem; suggestedQty: number }[],
  clinicName = 'Dra. Caroline Mendes Odontologia'
): Promise<string> {
  const date = format(new Date(), "dd 'de' MMMM 'de' yyyy", { locale: ptBR });

  const grouped = items.reduce((acc, entry) => {
    const cat = entry.item.category;
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(entry);
    return acc;
  }, {} as Record<string, typeof items>);

  const getCatLabel = (cat: string) =>
    INVENTORY_CATEGORIES.find(c => c.value === cat)?.label || cat;

  const bodyHTML = Object.entries(grouped).map(([cat, entries]) => `
    <tr style="background:#0B3D6B;">
      <td colspan="5" style="padding:8px 12px;color:white;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;">
        ${getCatLabel(cat)}
      </td>
    </tr>
    ${entries.map(({ item, suggestedQty }) => `
      <tr style="border-bottom:1px solid #eee;">
        <td style="padding:8px 12px;font-size:13px;">${item.name}</td>
        <td style="padding:8px 12px;font-size:13px;text-align:center;">${item.brand || '—'}</td>
        <td style="padding:8px 12px;font-size:13px;text-align:center;color:#E74C3C;font-weight:700;">
          ${item.quantity} ${item.unit}
        </td>
        <td style="padding:8px 12px;font-size:13px;text-align:center;color:#27AE60;font-weight:700;">
          ${suggestedQty} ${item.unit}
        </td>
        <td style="padding:8px 12px;font-size:13px;">${item.preferred_supplier || '—'}</td>
      </tr>
    `).join('')}
  `).join('');

  const html = `
    <!DOCTYPE html><html lang="pt-BR">
    <head><meta charset="UTF-8">
    <style>
      body{font-family:Arial,sans-serif;margin:0;padding:28px;color:#1A2B45;}
      .header{border-bottom:3px solid #0B3D6B;padding-bottom:14px;margin-bottom:20px;display:flex;justify-content:space-between;}
      .clinic{font-size:22px;font-weight:800;color:#0B3D6B;}
      .doc-info{text-align:right;font-size:12px;color:#5A6D85;}
      table{width:100%;border-collapse:collapse;}
      thead{background:#E8F1FA;}
      th{padding:10px 12px;font-size:11px;text-align:left;text-transform:uppercase;color:#0B3D6B;letter-spacing:0.5px;}
      .footer{margin-top:24px;text-align:center;font-size:10px;color:#9BAABB;border-top:1px solid #EEF1F6;padding-top:10px;}
      .summary{background:#FEF9E7;border-radius:8px;padding:14px;margin-bottom:20px;border-left:4px solid #F39C12;}
    </style>
    </head>
    <body>
      <div class="header">
        <div>
          <div class="clinic">🦷 ${clinicName}</div>
          <div style="font-size:12px;color:#5A6D85;margin-top:4px;">Lista de Compras — Estoque Baixo</div>
        </div>
        <div class="doc-info">
          <div>Gerado em ${date}</div>
          <div style="margin-top:4px;font-weight:700;color:#E74C3C;">${items.length} item(ns) para repor</div>
        </div>
      </div>
      <div class="summary">
        ⚠️ Os itens abaixo estão com quantidade abaixo do mínimo configurado. Solicite a reposição com urgência.
      </div>
      <table>
        <thead>
          <tr>
            <th style="width:35%">Material</th>
            <th>Marca</th>
            <th>Qtd. Atual</th>
            <th>Qtd. Sugerida</th>
            <th>Fornecedor</th>
          </tr>
        </thead>
        <tbody>${bodyHTML}</tbody>
      </table>
      <div class="footer">
        Documento gerado pelo sistema Clínica Dental · ${format(new Date(), 'dd/MM/yyyy HH:mm')}
      </div>
    </body></html>
  `;

  const { uri } = await Print.printToFileAsync({ html });
  return uri;
}

export async function printShoppingList(uri: string): Promise<void> {
  await Print.printAsync({ uri });
}

export async function shareShoppingList(uri: string): Promise<void> {
  const ok = await Sharing.isAvailableAsync();
  if (ok) await Sharing.shareAsync(uri, {
    mimeType: 'application/pdf',
    dialogTitle: 'Lista de Compras',
  });
}

// Verificar validades vencendo
export async function getExpiringItems(daysAhead = 30): Promise<InventoryItem[]> {
  const future = new Date();
  future.setDate(future.getDate() + daysAhead);

  const { data } = await supabase
    .from('inventory')
    .select('*')
    .eq('is_active', true)
    .not('expiry_date', 'is', null)
    .lte('expiry_date', future.toISOString().split('T')[0])
    .order('expiry_date');

  return (data as InventoryItem[]) || [];
}
