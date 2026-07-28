// src/screens/inventory/ShoppingListScreen.tsx
// Lista de compras automática + pedidos de compra

import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  Alert, TextInput, ActivityIndicator, Modal,
} from 'react-native';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  generateShoppingList, createPurchaseOrder, getPurchaseOrders,
  receivePurchaseOrder, cancelPurchaseOrder,
  generateShoppingListPDF, printShoppingList, shareShoppingList,
  PurchaseOrder, InventoryItem,
} from '../../services/inventoryService';
import { Colors, Typography, Spacing, Radius, Shadows } from '../../theme';
import { ScreenHeader, Button, InputField } from '../../components/UI';

const STATUS_CONFIG = {
  pending:   { label: 'Pendente',   color: Colors.warning, emoji: '⏳' },
  ordered:   { label: 'Pedido',     color: Colors.accent,  emoji: '📦' },
  received:  { label: 'Recebido',   color: Colors.success, emoji: '✅' },
  cancelled: { label: 'Cancelado',  color: Colors.textMuted, emoji: '❌' },
};

// ========================
// MODAL: REGISTRAR RECEBIMENTO
// ========================
function ReceiveOrderModal({
  order, onConfirm, onClose,
}: {
  order: PurchaseOrder;
  onConfirm: (qty: number, price?: number) => void;
  onClose: () => void;
}) {
  const [qty, setQty] = useState(String(order.quantity_requested));
  const [price, setPrice] = useState('');

  return (
    <Modal visible transparent animationType="fade">
      <View style={styles.modalOverlay}>
        <View style={styles.modal}>
          <Text style={styles.modalTitle}>✅ Registrar Recebimento</Text>
          <Text style={styles.modalItem}>{order.item_name}</Text>
          <Text style={styles.modalSub}>Pedido: {order.quantity_requested} unidades</Text>

          <InputField label="Quantidade recebida" value={qty} onChangeText={setQty}
            keyboardType="decimal-pad" icon="📦" required />
          <InputField label="Preço unitário (R$) — opcional" value={price}
            onChangeText={setPrice} keyboardType="decimal-pad" icon="💰"
            placeholder="Para registrar custo" />

          {qty && price && (
            <View style={styles.totalPreview}>
              <Text style={styles.totalPreviewText}>
                Total: R$ {(parseFloat(qty) * parseFloat(price.replace(',', '.'))).toFixed(2)}
              </Text>
            </View>
          )}

          <View style={styles.modalActions}>
            <Button label="Confirmar recebimento" onPress={() => {
              const q = parseFloat(qty);
              if (isNaN(q) || q <= 0) { Alert.alert('Quantidade inválida'); return; }
              const p = price ? parseFloat(price.replace(',', '.')) : undefined;
              onConfirm(q, p);
            }} fullWidth size="lg" icon="✅" />
            <Button label="Cancelar" onPress={onClose} variant="ghost" fullWidth />
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ========================
// TELA PRINCIPAL
// ========================
export default function ShoppingListScreen({ navigation }: any) {
  const [tab, setTab] = useState<'auto' | 'orders'>('auto');
  const [autoList, setAutoList] = useState<{ item: InventoryItem; suggestedQty: number }[]>([]);
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const [receivingOrder, setReceivingOrder] = useState<PurchaseOrder | null>(null);
  const [generatingPDF, setGeneratingPDF] = useState(false);

  useEffect(() => { loadData(); }, [tab]);

  const loadData = async () => {
    setLoading(true);
    if (tab === 'auto') {
      const list = await generateShoppingList();
      setAutoList(list);
      // Selecionar todos por padrão
      setSelectedItems(new Set(list.map(e => e.item.id)));
    } else {
      const o = await getPurchaseOrders();
      setOrders(o);
    }
    setLoading(false);
  };

  const toggleItem = (id: string) => {
    setSelectedItems(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleCreateOrders = async () => {
    const selected = autoList.filter(e => selectedItems.has(e.item.id));
    if (selected.length === 0) { Alert.alert('Selecione pelo menos um item'); return; }

    Alert.alert(
      'Criar pedidos de compra',
      `Criar ${selected.length} pedido(s) de compra?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Criar', onPress: async () => {
            await Promise.all(selected.map(e =>
              createPurchaseOrder({
                item_id: e.item.id,
                item_name: e.item.name,
                quantity_requested: e.suggestedQty,
                supplier: e.item.preferred_supplier,
              })
            ));
            Alert.alert('✅ Pedidos criados!', 'Acesse "Pedidos de Compra" para acompanhar.');
            setTab('orders');
          }
        }
      ]
    );
  };

  const handleGeneratePDF = async () => {
    const selected = autoList.filter(e => selectedItems.has(e.item.id));
    if (selected.length === 0) { Alert.alert('Selecione pelo menos um item'); return; }
    setGeneratingPDF(true);
    try {
      const pdf = await generateShoppingListPDF(selected);
      Alert.alert('Lista gerada!', 'Como deseja?', [
        { text: '🖨️ Imprimir', onPress: () => printShoppingList(pdf) },
        { text: '📤 Compartilhar', onPress: () => shareShoppingList(pdf) },
        { text: 'Fechar', style: 'cancel' },
      ]);
    } catch {
      Alert.alert('Erro', 'Não foi possível gerar o PDF');
    } finally {
      setGeneratingPDF(false);
    }
  };

  const handleReceive = async (order: PurchaseOrder, qty: number, price?: number) => {
    await receivePurchaseOrder(order.id, qty, price);
    setReceivingOrder(null);
    loadData();
    Alert.alert('✅ Recebimento registrado!', `${qty} unidade(s) de "${order.item_name}" adicionadas ao estoque.`);
  };

  const handleCancelOrder = (order: PurchaseOrder) => {
    Alert.alert('Cancelar pedido', `Cancelar pedido de "${order.item_name}"?`, [
      { text: 'Não', style: 'cancel' },
      {
        text: 'Cancelar pedido', style: 'destructive',
        onPress: async () => { await cancelPurchaseOrder(order.id); loadData(); }
      }
    ]);
  };

  const pendingOrdersCount = orders.filter(o => ['pending', 'ordered'].includes(o.status)).length;

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Compras"
        subtitle="Lista de reposição e pedidos"
        onBack={() => navigation.goBack()}
      />

      {/* Abas */}
      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, tab === 'auto' && styles.tabActive]}
          onPress={() => setTab('auto')}
        >
          <Text style={[styles.tabText, tab === 'auto' && styles.tabTextActive]}>
            🛒 Lista de compras
          </Text>
          {autoList.length > 0 && tab !== 'auto' && (
            <View style={styles.tabBadge}><Text style={styles.tabBadgeText}>{autoList.length}</Text></View>
          )}
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, tab === 'orders' && styles.tabActive]}
          onPress={() => setTab('orders')}
        >
          <Text style={[styles.tabText, tab === 'orders' && styles.tabTextActive]}>
            📦 Pedidos
          </Text>
          {pendingOrdersCount > 0 && (
            <View style={styles.tabBadge}><Text style={styles.tabBadgeText}>{pendingOrdersCount}</Text></View>
          )}
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color={Colors.primary} /></View>
      ) : tab === 'auto' ? (
        // ── ABA: LISTA AUTOMÁTICA ──
        <>
          {autoList.length === 0 ? (
            <View style={styles.center}>
              <Text style={{ fontSize: 52, marginBottom: Spacing.md }}>✅</Text>
              <Text style={styles.emptyTitle}>Estoque em dia!</Text>
              <Text style={styles.emptySubtitle}>Todos os materiais estão acima do mínimo.</Text>
            </View>
          ) : (
            <>
              <View style={styles.listHeader}>
                <Text style={styles.listHeaderText}>
                  {selectedItems.size} de {autoList.length} item{autoList.length > 1 ? 's' : ''} selecionado{selectedItems.size > 1 ? 's' : ''}
                </Text>
                <TouchableOpacity onPress={() =>
                  setSelectedItems(selectedItems.size === autoList.length
                    ? new Set()
                    : new Set(autoList.map(e => e.item.id)))
                }>
                  <Text style={styles.selectAllText}>
                    {selectedItems.size === autoList.length ? 'Desmarcar todos' : 'Selecionar todos'}
                  </Text>
                </TouchableOpacity>
              </View>

              <ScrollView contentContainerStyle={styles.content}>
                {autoList.map(({ item, suggestedQty }) => {
                  const selected = selectedItems.has(item.id);
                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={[styles.listItem, selected && styles.listItemSelected]}
                      onPress={() => toggleItem(item.id)}
                      activeOpacity={0.8}
                    >
                      <View style={[styles.checkbox, selected && styles.checkboxChecked]}>
                        {selected && <Text style={styles.checkmark}>✓</Text>}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.listItemName}>{item.name}</Text>
                        {item.brand && <Text style={styles.listItemBrand}>{item.brand}</Text>}
                        {item.preferred_supplier && (
                          <Text style={styles.listItemSupplier}>🏢 {item.preferred_supplier}</Text>
                        )}
                      </View>
                      <View style={styles.listItemQty}>
                        <Text style={styles.listItemCurrent}>
                          Atual: <Text style={{ color: Colors.danger, fontWeight: Typography.bold }}>{item.quantity}</Text>
                        </Text>
                        <Text style={styles.listItemSuggested}>
                          Comprar: <Text style={{ color: Colors.success, fontWeight: Typography.bold }}>{suggestedQty}</Text> {item.unit}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <View style={styles.bottomBar}>
                <Button
                  label={generatingPDF ? 'Gerando...' : '🖨️ PDF / WhatsApp'}
                  onPress={handleGeneratePDF}
                  loading={generatingPDF}
                  variant="secondary" size="md"
                />
                <Button
                  label="📦 Criar pedidos"
                  onPress={handleCreateOrders}
                  size="md"
                />
              </View>
            </>
          )}
        </>
      ) : (
        // ── ABA: PEDIDOS ──
        <ScrollView contentContainerStyle={styles.content}>
          {orders.length === 0 ? (
            <View style={styles.center}>
              <Text style={{ fontSize: 52, marginBottom: Spacing.md }}>📭</Text>
              <Text style={styles.emptyTitle}>Nenhum pedido</Text>
              <Text style={styles.emptySubtitle}>Crie pedidos a partir da lista de compras</Text>
            </View>
          ) : (
            orders.map(order => {
              const cfg = STATUS_CONFIG[order.status];
              return (
                <View key={order.id} style={[styles.orderCard, { borderLeftColor: cfg.color }]}>
                  <View style={styles.orderCardTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.orderName}>{order.item_name}</Text>
                      <Text style={styles.orderDate}>
                        Criado em {format(new Date(order.requested_at), 'dd/MM/yyyy')}
                      </Text>
                      {order.supplier && (
                        <Text style={styles.orderSupplier}>🏢 {order.supplier}</Text>
                      )}
                      {order.received_at && (
                        <Text style={styles.orderReceived}>
                          ✅ Recebido em {format(new Date(order.received_at), 'dd/MM/yyyy')}
                        </Text>
                      )}
                    </View>
                    <View style={styles.orderRight}>
                      <Text style={styles.orderQty}>
                        {order.quantity_received != null
                          ? `${order.quantity_received}/${order.quantity_requested}`
                          : order.quantity_requested} un
                      </Text>
                      {order.total_price && (
                        <Text style={styles.orderPrice}>R$ {order.total_price.toFixed(2)}</Text>
                      )}
                      <View style={[styles.statusBadge, { backgroundColor: cfg.color + '20' }]}>
                        <Text style={[styles.statusText, { color: cfg.color }]}>
                          {cfg.emoji} {cfg.label}
                        </Text>
                      </View>
                    </View>
                  </View>

                  {['pending', 'ordered'].includes(order.status) && (
                    <View style={styles.orderActions}>
                      <TouchableOpacity
                        style={[styles.orderActionBtn, { backgroundColor: Colors.successLight }]}
                        onPress={() => setReceivingOrder(order)}
                      >
                        <Text style={[styles.orderActionText, { color: Colors.success }]}>
                          ✅ Registrar recebimento
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.orderActionBtn, { backgroundColor: Colors.dangerLight }]}
                        onPress={() => handleCancelOrder(order)}
                      >
                        <Text style={[styles.orderActionText, { color: Colors.danger }]}>
                          ❌ Cancelar
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      {receivingOrder && (
        <ReceiveOrderModal
          order={receivingOrder}
          onConfirm={(qty, price) => handleReceive(receivingOrder, qty, price)}
          onClose={() => setReceivingOrder(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl },
  content: { padding: Spacing.base, paddingBottom: Spacing.xxxl * 2 },

  tabs: {
    flexDirection: 'row', backgroundColor: Colors.white,
    borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  tab: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: Spacing.md, gap: Spacing.xs,
    borderBottomWidth: 2, borderBottomColor: 'transparent',
  },
  tabActive: { borderBottomColor: Colors.primary },
  tabText: { fontSize: Typography.sm, color: Colors.textSecondary, fontWeight: Typography.medium },
  tabTextActive: { color: Colors.primary, fontWeight: Typography.bold },
  tabBadge: {
    backgroundColor: Colors.danger, borderRadius: Radius.full,
    width: 18, height: 18, alignItems: 'center', justifyContent: 'center',
  },
  tabBadgeText: { color: Colors.white, fontSize: 10, fontWeight: Typography.bold },

  listHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: Spacing.base, paddingVertical: Spacing.sm,
    backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  listHeaderText: { fontSize: Typography.sm, color: Colors.textSecondary },
  selectAllText: { fontSize: Typography.sm, color: Colors.primaryLight, fontWeight: Typography.semibold },

  listItem: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.white, borderRadius: Radius.md,
    marginBottom: Spacing.xs, padding: Spacing.md,
    gap: Spacing.md, borderWidth: 1.5, borderColor: Colors.border,
    ...Shadows.sm,
  },
  listItemSelected: { borderColor: Colors.primary, backgroundColor: Colors.primaryFade },
  checkbox: {
    width: 24, height: 24, borderRadius: Radius.sm,
    borderWidth: 2, borderColor: Colors.border,
    alignItems: 'center', justifyContent: 'center',
  },
  checkboxChecked: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  checkmark: { color: Colors.white, fontWeight: Typography.heavy, fontSize: 14 },
  listItemName: { fontSize: Typography.sm, fontWeight: Typography.bold, color: Colors.textPrimary },
  listItemBrand: { fontSize: Typography.xs, color: Colors.textSecondary, marginTop: 2 },
  listItemSupplier: { fontSize: Typography.xs, color: Colors.accent, marginTop: 2 },
  listItemQty: { alignItems: 'flex-end' },
  listItemCurrent: { fontSize: Typography.xs, color: Colors.textSecondary },
  listItemSuggested: { fontSize: Typography.xs, color: Colors.textSecondary, marginTop: 2 },

  bottomBar: {
    flexDirection: 'row', gap: Spacing.sm,
    padding: Spacing.base, backgroundColor: Colors.white,
    borderTopWidth: 1, borderTopColor: Colors.divider,
  },

  orderCard: {
    backgroundColor: Colors.white, borderRadius: Radius.lg,
    marginBottom: Spacing.sm, borderLeftWidth: 4,
    overflow: 'hidden', ...Shadows.sm,
  },
  orderCardTop: { flexDirection: 'row', padding: Spacing.md, gap: Spacing.sm },
  orderName: { fontSize: Typography.sm, fontWeight: Typography.bold, color: Colors.textPrimary },
  orderDate: { fontSize: Typography.xs, color: Colors.textSecondary, marginTop: 2 },
  orderSupplier: { fontSize: Typography.xs, color: Colors.accent, marginTop: 2 },
  orderReceived: { fontSize: Typography.xs, color: Colors.success, marginTop: 2 },
  orderRight: { alignItems: 'flex-end', gap: 4 },
  orderQty: { fontSize: Typography.base, fontWeight: Typography.heavy, color: Colors.textPrimary },
  orderPrice: { fontSize: Typography.xs, color: Colors.success, fontWeight: Typography.semibold },
  statusBadge: { borderRadius: Radius.full, paddingHorizontal: Spacing.sm, paddingVertical: 2 },
  statusText: { fontSize: 10, fontWeight: Typography.bold },
  orderActions: {
    flexDirection: 'row', gap: Spacing.sm,
    padding: Spacing.sm, borderTopWidth: 1, borderTopColor: Colors.divider,
  },
  orderActionBtn: {
    flex: 1, borderRadius: Radius.sm,
    paddingVertical: Spacing.sm, alignItems: 'center',
  },
  orderActionText: { fontSize: Typography.xs, fontWeight: Typography.semibold },

  emptyTitle: { fontSize: Typography.lg, fontWeight: Typography.bold, color: Colors.textPrimary },
  emptySubtitle: { fontSize: Typography.sm, color: Colors.textSecondary, textAlign: 'center', marginTop: Spacing.sm },

  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center', padding: Spacing.xl,
  },
  modal: {
    backgroundColor: Colors.white, borderRadius: Radius.xl,
    padding: Spacing.xl, ...Shadows.lg,
  },
  modalTitle: { fontSize: Typography.xl, fontWeight: Typography.heavy, color: Colors.textPrimary, marginBottom: 4 },
  modalItem: { fontSize: Typography.base, fontWeight: Typography.semibold, color: Colors.primary, marginBottom: 4 },
  modalSub: { fontSize: Typography.xs, color: Colors.textSecondary, marginBottom: Spacing.lg },
  totalPreview: {
    backgroundColor: Colors.primaryFade, borderRadius: Radius.sm,
    padding: Spacing.sm, marginBottom: Spacing.sm, alignItems: 'center',
  },
  totalPreviewText: { fontSize: Typography.sm, fontWeight: Typography.bold, color: Colors.primary },
  modalActions: { gap: Spacing.sm, marginTop: Spacing.lg },
});
