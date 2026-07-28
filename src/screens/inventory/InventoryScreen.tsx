// src/screens/inventory/InventoryScreen.tsx
// Tela principal de estoque — lista, alertas, busca e ajuste rápido

import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  TextInput, Alert, Modal, ActivityIndicator,
  RefreshControl, Dimensions,
} from 'react-native';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  getInventoryItems, getLowStockItems, getInventoryStats,
  adjustStock, addStock, deactivateItem,
  INVENTORY_CATEGORIES, UNIT_OPTIONS,
  InventoryItem, getExpiringItems,
} from '../../services/inventoryService';
import { Colors, Typography, Spacing, Radius, Shadows } from '../../theme';
import { ScreenHeader, Button, InputField, SelectField, Section } from '../../components/UI';

const { width } = Dimensions.get('window');

const CATEGORY_LABELS: Record<string, string> = {
  dental_material: '🦷 Material Odontológico',
  medications: '💊 Medicamentos',
  ppe: '🧤 EPI',
  cleaning: '🧹 Limpeza',
  office: '📄 Escritório',
  maintenance: '🔧 Manutenção',
  printing: '🖨️ Impressão',
  other: '📦 Outros',
};

// ========================
// CARD DE ITEM
// ========================
function ItemCard({
  item,
  onAdjust,
  onEdit,
  onDeactivate,
}: {
  item: InventoryItem;
  onAdjust: () => void;
  onEdit: () => void;
  onDeactivate: () => void;
}) {
  const isLow = item.quantity <= item.min_quantity;
  const isOut = item.quantity === 0;
  const isExpiring = item.expiry_date && (() => {
    const exp = new Date(item.expiry_date!);
    const soon = new Date();
    soon.setDate(soon.getDate() + 30);
    return exp <= soon;
  })();

  const stockPercent = Math.min(100, (item.quantity / Math.max(item.min_quantity * 2, 1)) * 100);

  const barColor = isOut
    ? Colors.danger
    : isLow
    ? Colors.warning
    : Colors.success;

  return (
    <View style={[styles.itemCard, isLow && styles.itemCardLow, isOut && styles.itemCardOut]}>
      <View style={styles.itemCardTop}>
        <View style={{ flex: 1 }}>
          <View style={styles.itemNameRow}>
            <Text style={styles.itemName}>{item.name}</Text>
            {isOut && <View style={styles.alertBadge}><Text style={styles.alertBadgeText}>SEM ESTOQUE</Text></View>}
            {isLow && !isOut && <View style={[styles.alertBadge, { backgroundColor: Colors.warningLight }]}><Text style={[styles.alertBadgeText, { color: Colors.warning }]}>BAIXO</Text></View>}
          </View>
          {item.brand && <Text style={styles.itemBrand}>{item.brand}{item.reference ? ` · Ref: ${item.reference}` : ''}</Text>}
          {item.location && <Text style={styles.itemLocation}>📍 {item.location}</Text>}
          {isExpiring && item.expiry_date && (
            <Text style={styles.itemExpiry}>
              ⚠️ Vence: {format(new Date(item.expiry_date), 'dd/MM/yyyy')}
            </Text>
          )}
        </View>
        <View style={styles.itemQtyBlock}>
          <Text style={[styles.itemQty, { color: barColor }]}>{item.quantity}</Text>
          <Text style={styles.itemUnit}>{item.unit}</Text>
          <Text style={styles.itemMin}>mín: {item.min_quantity}</Text>
        </View>
      </View>

      {/* Barra de progresso do estoque */}
      <View style={styles.stockBar}>
        <View style={[
          styles.stockBarFill,
          { width: `${stockPercent}%` as any, backgroundColor: barColor },
        ]} />
      </View>

      {/* Ações */}
      <View style={styles.itemActions}>
        <TouchableOpacity style={[styles.itemActionBtn, { backgroundColor: Colors.successLight }]} onPress={onAdjust}>
          <Text style={styles.itemActionIcon}>📦</Text>
          <Text style={[styles.itemActionText, { color: Colors.success }]}>Ajustar</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.itemActionBtn} onPress={onEdit}>
          <Text style={styles.itemActionIcon}>✏️</Text>
          <Text style={styles.itemActionText}>Editar</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.itemActionBtn, { backgroundColor: Colors.dangerLight }]} onPress={onDeactivate}>
          <Text style={styles.itemActionIcon}>🗑️</Text>
          <Text style={[styles.itemActionText, { color: Colors.danger }]}>Inativar</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ========================
// MODAL DE AJUSTE DE ESTOQUE
// ========================
function AdjustStockModal({
  item, onConfirm, onClose,
}: {
  item: InventoryItem;
  onConfirm: (newQty: number, reason: string) => void;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<'add' | 'set'>('add');
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('');

  const handleConfirm = () => {
    const v = parseFloat(quantity.replace(',', '.'));
    if (isNaN(v) || v < 0) { Alert.alert('Quantidade inválida'); return; }
    const newQty = mode === 'add' ? item.quantity + v : v;
    if (newQty < 0) { Alert.alert('Quantidade não pode ser negativa'); return; }
    onConfirm(newQty, reason || (mode === 'add' ? 'Entrada de estoque' : 'Ajuste manual'));
  };

  return (
    <Modal visible transparent animationType="fade">
      <View style={styles.modalOverlay}>
        <View style={styles.modal}>
          <Text style={styles.modalTitle}>📦 Ajustar Estoque</Text>
          <Text style={styles.modalItem}>{item.name}</Text>
          <View style={styles.currentQtyBox}>
            <Text style={styles.currentQtyLabel}>Quantidade atual</Text>
            <Text style={styles.currentQtyValue}>{item.quantity} {item.unit}</Text>
          </View>

          {/* Toggle modo */}
          <View style={styles.modeToggle}>
            <TouchableOpacity
              style={[styles.modeBtn, mode === 'add' && styles.modeBtnActive]}
              onPress={() => setMode('add')}
            >
              <Text style={[styles.modeBtnText, mode === 'add' && styles.modeBtnTextActive]}>
                ＋ Adicionar
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modeBtn, mode === 'set' && styles.modeBtnActive]}
              onPress={() => setMode('set')}
            >
              <Text style={[styles.modeBtnText, mode === 'set' && styles.modeBtnTextActive]}>
                = Definir total
              </Text>
            </TouchableOpacity>
          </View>

          <InputField
            label={mode === 'add' ? `Quantidade a adicionar (${item.unit})` : `Nova quantidade total (${item.unit})`}
            value={quantity}
            onChangeText={setQuantity}
            keyboardType="decimal-pad"
            icon={mode === 'add' ? '➕' : '🔢'}
            required
          />

          {quantity && (
            <View style={styles.previewBox}>
              <Text style={styles.previewText}>
                Resultado: {item.quantity} → {' '}
                <Text style={{ fontWeight: Typography.bold, color: Colors.primary }}>
                  {mode === 'add'
                    ? (item.quantity + (parseFloat(quantity) || 0)).toFixed(0)
                    : (parseFloat(quantity) || 0).toFixed(0)
                  } {item.unit}
                </Text>
              </Text>
            </View>
          )}

          <InputField
            label="Motivo (opcional)"
            value={reason}
            onChangeText={setReason}
            placeholder="Ex: Compra realizada, inventário, descarte..."
          />

          <View style={styles.modalActions}>
            <Button label="Confirmar" onPress={handleConfirm} fullWidth size="lg" icon="✅" />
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
export default function InventoryScreen({ navigation }: any) {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [stats, setStats] = useState({ total: 0, lowStock: 0, outOfStock: 0, expiring: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'low' | 'expiring'>('all');
  const [adjustingItem, setAdjustingItem] = useState<InventoryItem | null>(null);

  useEffect(() => { loadData(); }, [filterCategory, filterMode, search]);

  const loadData = async () => {
    setRefreshing(true);
    const [data, s] = await Promise.all([
      getInventoryItems({
        category: filterCategory || undefined,
        showLowStock: filterMode === 'low',
        showExpiring: filterMode === 'expiring',
        search: search || undefined,
      }),
      getInventoryStats(),
    ]);
    setItems(data);
    setStats(s);
    setLoading(false);
    setRefreshing(false);
  };

  const handleAdjust = async (item: InventoryItem, newQty: number, reason: string) => {
    await adjustStock(item.id, newQty, reason);
    setAdjustingItem(null);
    loadData();
  };

  const handleDeactivate = (item: InventoryItem) => {
    Alert.alert('Inativar item', `Inativar "${item.name}"? O histórico será mantido.`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Inativar', style: 'destructive', onPress: async () => {
        await deactivateItem(item.id);
        loadData();
      }},
    ]);
  };

  // Agrupar por categoria
  const grouped = items.reduce((acc, item) => {
    const cat = item.category;
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(item);
    return acc;
  }, {} as Record<string, InventoryItem[]>);

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Estoque"
        subtitle={`${stats.total} itens cadastrados`}
        onBack={() => navigation.goBack()}
        rightAction={{
          label: 'Novo item',
          icon: '＋',
          onPress: () => navigation.navigate('InventoryForm'),
        }}
      />

      <ScrollView
        style={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadData} tintColor={Colors.primary} />}
      >
        {/* Cards de alerta */}
        <View style={styles.alertCards}>
          {stats.lowStock > 0 && (
            <TouchableOpacity
              style={[styles.alertCard, { borderColor: Colors.warning, backgroundColor: Colors.warningLight }]}
              onPress={() => setFilterMode('low')}
            >
              <Text style={styles.alertCardEmoji}>⚠️</Text>
              <Text style={[styles.alertCardValue, { color: Colors.warning }]}>{stats.lowStock}</Text>
              <Text style={styles.alertCardLabel}>Estoque baixo</Text>
            </TouchableOpacity>
          )}
          {stats.outOfStock > 0 && (
            <TouchableOpacity
              style={[styles.alertCard, { borderColor: Colors.danger, backgroundColor: Colors.dangerLight }]}
              onPress={() => setFilterMode('low')}
            >
              <Text style={styles.alertCardEmoji}>🚨</Text>
              <Text style={[styles.alertCardValue, { color: Colors.danger }]}>{stats.outOfStock}</Text>
              <Text style={styles.alertCardLabel}>Sem estoque</Text>
            </TouchableOpacity>
          )}
          {stats.expiring > 0 && (
            <TouchableOpacity
              style={[styles.alertCard, { borderColor: Colors.accent, backgroundColor: Colors.accentLight }]}
              onPress={() => setFilterMode('expiring')}
            >
              <Text style={styles.alertCardEmoji}>📅</Text>
              <Text style={[styles.alertCardValue, { color: Colors.accent }]}>{stats.expiring}</Text>
              <Text style={styles.alertCardLabel}>Vencendo</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Botão lista de compras */}
        {stats.lowStock > 0 && (
          <TouchableOpacity
            style={styles.shoppingListBtn}
            onPress={() => navigation.navigate('ShoppingList')}
          >
            <Text style={styles.shoppingListIcon}>🛒</Text>
            <Text style={styles.shoppingListText}>
              Gerar lista de compras ({stats.lowStock} item{stats.lowStock > 1 ? 's' : ''} abaixo do mínimo)
            </Text>
            <Text style={styles.shoppingListArrow}>→</Text>
          </TouchableOpacity>
        )}

        {/* Busca */}
        <View style={styles.searchBar}>
          <Text style={{ fontSize: 18, marginRight: Spacing.sm }}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar material..."
            placeholderTextColor={Colors.textMuted}
            value={search}
            onChangeText={v => { setSearch(v); }}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Text style={{ color: Colors.textMuted, fontSize: 18 }}>✕</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Filtros */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filtersRow}>
          {[
            { key: 'all', label: '📋 Todos', mode: 'all' as const },
            { key: 'low', label: '⚠️ Estoque baixo', mode: 'low' as const },
            { key: 'expiring', label: '📅 Vencendo', mode: 'expiring' as const },
          ].map(f => (
            <TouchableOpacity
              key={f.key}
              style={[styles.filterChip, filterMode === f.mode && styles.filterChipActive]}
              onPress={() => setFilterMode(f.mode)}
            >
              <Text style={[styles.filterChipText, filterMode === f.mode && styles.filterChipTextActive]}>
                {f.label}
              </Text>
            </TouchableOpacity>
          ))}
          <View style={styles.filterDivider} />
          {INVENTORY_CATEGORIES.map(cat => (
            <TouchableOpacity
              key={cat.value}
              style={[styles.filterChip, filterCategory === cat.value && styles.filterChipActive]}
              onPress={() => setFilterCategory(filterCategory === cat.value ? '' : cat.value)}
            >
              <Text style={[styles.filterChipText, filterCategory === cat.value && styles.filterChipTextActive]}>
                {cat.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Lista */}
        <View style={styles.content}>
          {loading ? (
            <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: Spacing.xl }} />
          ) : items.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyEmoji}>📦</Text>
              <Text style={styles.emptyTitle}>Nenhum item encontrado</Text>
              <Text style={styles.emptySubtitle}>
                {filterMode !== 'all' ? 'Tente mudar os filtros' : 'Toque em "Novo item" para cadastrar'}
              </Text>
            </View>
          ) : (
            Object.entries(grouped).sort().map(([cat, catItems]) => (
              <View key={cat} style={styles.group}>
                <View style={styles.groupHeader}>
                  <Text style={styles.groupTitle}>{CATEGORY_LABELS[cat] || cat}</Text>
                  <Text style={styles.groupCount}>{catItems.length} item{catItems.length > 1 ? 's' : ''}</Text>
                </View>
                {catItems.map(item => (
                  <ItemCard
                    key={item.id}
                    item={item}
                    onAdjust={() => setAdjustingItem(item)}
                    onEdit={() => navigation.navigate('InventoryForm', { itemId: item.id })}
                    onDeactivate={() => handleDeactivate(item)}
                  />
                ))}
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {adjustingItem && (
        <AdjustStockModal
          item={adjustingItem}
          onConfirm={(qty, reason) => handleAdjust(adjustingItem, qty, reason)}
          onClose={() => setAdjustingItem(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.base, paddingBottom: Spacing.xxxl * 2 },

  alertCards: {
    flexDirection: 'row',
    padding: Spacing.base,
    gap: Spacing.sm,
  },
  alertCard: {
    flex: 1, borderRadius: Radius.md, padding: Spacing.sm,
    alignItems: 'center', borderWidth: 1.5, ...Shadows.sm,
  },
  alertCardEmoji: { fontSize: 22, marginBottom: 4 },
  alertCardValue: { fontSize: Typography.xl, fontWeight: Typography.heavy },
  alertCardLabel: { fontSize: 10, color: Colors.textSecondary, textAlign: 'center', marginTop: 2 },

  shoppingListBtn: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.warning,
    marginHorizontal: Spacing.base,
    borderRadius: Radius.lg, padding: Spacing.md,
    gap: Spacing.sm, marginBottom: Spacing.md,
    ...Shadows.sm,
  },
  shoppingListIcon: { fontSize: 22 },
  shoppingListText: {
    flex: 1, color: Colors.white,
    fontWeight: Typography.semibold, fontSize: Typography.sm,
  },
  shoppingListArrow: { color: Colors.white, fontSize: 20, fontWeight: Typography.bold },

  searchBar: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.white,
    marginHorizontal: Spacing.base, marginBottom: Spacing.sm,
    borderRadius: Radius.lg, paddingHorizontal: Spacing.md,
    height: 48, ...Shadows.sm,
  },
  searchInput: { flex: 1, fontSize: Typography.base, color: Colors.textPrimary },

  filtersRow: {
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.sm,
  },
  filterChip: {
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs,
    borderRadius: Radius.full, borderWidth: 1.5,
    borderColor: Colors.border, backgroundColor: Colors.white,
    marginRight: Spacing.xs,
  },
  filterChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  filterChipText: { fontSize: 11, fontWeight: Typography.semibold, color: Colors.textSecondary },
  filterChipTextActive: { color: Colors.white },
  filterDivider: { width: 1, backgroundColor: Colors.divider, marginHorizontal: Spacing.xs },

  group: { marginBottom: Spacing.lg },
  groupHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  groupTitle: {
    fontSize: Typography.sm, fontWeight: Typography.bold,
    color: Colors.textPrimary,
  },
  groupCount: { fontSize: Typography.xs, color: Colors.textMuted },

  itemCard: {
    backgroundColor: Colors.white, borderRadius: Radius.lg,
    marginBottom: Spacing.sm, overflow: 'hidden', ...Shadows.sm,
  },
  itemCardLow: { borderWidth: 1.5, borderColor: Colors.warning },
  itemCardOut: { borderWidth: 1.5, borderColor: Colors.danger },
  itemCardTop: { flexDirection: 'row', padding: Spacing.md, gap: Spacing.sm },
  itemNameRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, flexWrap: 'wrap' },
  itemName: { fontSize: Typography.sm, fontWeight: Typography.bold, color: Colors.textPrimary },
  alertBadge: {
    backgroundColor: Colors.dangerLight, borderRadius: Radius.full,
    paddingHorizontal: Spacing.sm, paddingVertical: 1,
  },
  alertBadgeText: { fontSize: 9, fontWeight: Typography.heavy, color: Colors.danger },
  itemBrand: { fontSize: Typography.xs, color: Colors.textSecondary, marginTop: 2 },
  itemLocation: { fontSize: Typography.xs, color: Colors.textMuted, marginTop: 2 },
  itemExpiry: { fontSize: Typography.xs, color: Colors.warning, marginTop: 4, fontWeight: Typography.semibold },
  itemQtyBlock: { alignItems: 'center', minWidth: 64 },
  itemQty: { fontSize: Typography.xl, fontWeight: Typography.heavy },
  itemUnit: { fontSize: Typography.xs, color: Colors.textMuted },
  itemMin: { fontSize: 10, color: Colors.textMuted, marginTop: 2 },

  stockBar: {
    height: 4, backgroundColor: Colors.divider,
    marginHorizontal: Spacing.md, marginBottom: Spacing.sm, borderRadius: Radius.full,
  },
  stockBarFill: { height: '100%', borderRadius: Radius.full, minWidth: 4 },

  itemActions: {
    flexDirection: 'row', borderTopWidth: 1, borderTopColor: Colors.divider,
  },
  itemActionBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    padding: Spacing.sm, gap: 4, backgroundColor: Colors.background,
  },
  itemActionIcon: { fontSize: 14 },
  itemActionText: { fontSize: 11, fontWeight: Typography.semibold, color: Colors.textSecondary },

  empty: { alignItems: 'center', padding: Spacing.xxxl },
  emptyEmoji: { fontSize: 52, marginBottom: Spacing.md },
  emptyTitle: { fontSize: Typography.lg, fontWeight: Typography.bold, color: Colors.textPrimary },
  emptySubtitle: { fontSize: Typography.sm, color: Colors.textSecondary, textAlign: 'center', marginTop: Spacing.sm },

  // Modal ajuste
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center', padding: Spacing.xl,
  },
  modal: {
    backgroundColor: Colors.white, borderRadius: Radius.xl,
    padding: Spacing.xl, ...Shadows.lg,
  },
  modalTitle: { fontSize: Typography.xl, fontWeight: Typography.heavy, color: Colors.textPrimary, marginBottom: 4 },
  modalItem: { fontSize: Typography.sm, color: Colors.textSecondary, marginBottom: Spacing.md },
  currentQtyBox: {
    backgroundColor: Colors.primaryFade, borderRadius: Radius.md,
    padding: Spacing.md, alignItems: 'center', marginBottom: Spacing.md,
  },
  currentQtyLabel: { fontSize: Typography.xs, color: Colors.textSecondary },
  currentQtyValue: { fontSize: Typography.xxl, fontWeight: Typography.heavy, color: Colors.primary, marginTop: 4 },
  modeToggle: {
    flexDirection: 'row', backgroundColor: Colors.background,
    borderRadius: Radius.full, padding: 3, marginBottom: Spacing.md,
  },
  modeBtn: {
    flex: 1, paddingVertical: Spacing.xs,
    borderRadius: Radius.full, alignItems: 'center',
  },
  modeBtnActive: { backgroundColor: Colors.primary },
  modeBtnText: { fontSize: Typography.sm, color: Colors.textSecondary, fontWeight: Typography.semibold },
  modeBtnTextActive: { color: Colors.white },
  previewBox: {
    backgroundColor: Colors.primaryFade, borderRadius: Radius.sm,
    padding: Spacing.sm, marginBottom: Spacing.sm,
  },
  previewText: { fontSize: Typography.sm, color: Colors.textPrimary, textAlign: 'center' },
  modalActions: { gap: Spacing.sm, marginTop: Spacing.md },
});
