// src/screens/pricetable/PriceTableScreen.tsx
// Gerenciamento da tabela de preços — cadastro, edição e ajuste em lote

import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  Alert, TextInput, Modal, ActivityIndicator,
} from 'react-native';
import {
  getAllPriceItems, createPriceItem, updatePriceItem,
  togglePriceItemStatus, bulkAdjustPrices, PROCEDURE_CATEGORIES,
} from '../../services/budgetService';
import { PriceTableItem } from '../../services/supabase';
import { Colors, Typography, Spacing, Radius, Shadows } from '../../theme';
import { ScreenHeader, Button, InputField, SelectField, Section } from '../../components/UI';

const TABLE_TYPE_OPTIONS = [
  { label: '💼 Particular', value: 'private' },
  { label: '🏥 Convênio A', value: 'insurance_a' },
  { label: '🏥 Convênio B', value: 'insurance_b' },
];

const CATEGORY_OPTIONS = PROCEDURE_CATEGORIES.map(c => ({ label: c, value: c }));

// ========================
// FORMULÁRIO DE PROCEDIMENTO
// ========================
function ProcedureFormModal({
  item,
  onSave,
  onClose,
}: {
  item?: PriceTableItem | null;
  onSave: (data: Partial<PriceTableItem>) => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState({
    code: item?.code || '',
    name: item?.name || '',
    description: item?.description || '',
    price: item?.price ? item.price.toFixed(2) : '',
    duration_minutes: item?.duration_minutes ? String(item.duration_minutes) : '60',
    category: item?.category || 'Geral',
    table_type: item?.table_type || 'private',
  });

  const set = (field: string) => (value: string) =>
    setForm(prev => ({ ...prev, [field]: value }));

  const handleSave = () => {
    if (!form.name.trim()) { Alert.alert('Digite o nome do procedimento'); return; }
    const price = parseFloat(form.price.replace(',', '.'));
    if (isNaN(price) || price < 0) { Alert.alert('Digite um valor válido'); return; }
    onSave({
      code: form.code || undefined,
      name: form.name.trim(),
      description: form.description || undefined,
      price,
      duration_minutes: parseInt(form.duration_minutes) || 60,
      category: form.category,
      table_type: form.table_type as any,
      is_active: true,
    });
  };

  return (
    <Modal visible animationType="slide">
      <View style={styles.modal}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>{item ? 'Editar Procedimento' : 'Novo Procedimento'}</Text>
          <TouchableOpacity onPress={onClose}>
            <Text style={{ color: Colors.white, fontSize: 22 }}>✕</Text>
          </TouchableOpacity>
        </View>
        <ScrollView contentContainerStyle={styles.modalContent}>
          <SelectField
            label="Tabela" value={form.table_type}
            options={TABLE_TYPE_OPTIONS} onSelect={set('table_type')}
            icon="📋"
          />
          <SelectField
            label="Categoria" value={form.category}
            options={CATEGORY_OPTIONS} onSelect={set('category')}
            icon="📁"
          />
          <View style={styles.row}>
            <View style={{ width: 100 }}>
              <InputField label="Código" value={form.code}
                onChangeText={set('code')} placeholder="Ex: 81000" />
            </View>
            <View style={{ flex: 1 }}>
              <InputField label="Nome do Procedimento" value={form.name}
                onChangeText={set('name')} required
                placeholder="Ex: Restauração Simples (Resina)" />
            </View>
          </View>
          <InputField
            label="Descrição" value={form.description}
            onChangeText={set('description')} multiline numberOfLines={2}
            placeholder="Detalhes adicionais (opcional)"
          />
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <InputField
                label="Valor (R$)" value={form.price}
                onChangeText={set('price')} required
                keyboardType="decimal-pad" icon="💰"
                placeholder="0,00"
              />
            </View>
            <View style={{ flex: 1 }}>
              <InputField
                label="Duração (min)" value={form.duration_minutes}
                onChangeText={set('duration_minutes')}
                keyboardType="numeric" icon="⏱"
                placeholder="60"
              />
            </View>
          </View>
          <View style={styles.modalActions}>
            <Button label="Salvar procedimento" onPress={handleSave} fullWidth size="lg" icon="💾" />
            <Button label="Cancelar" onPress={onClose} variant="ghost" fullWidth />
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

// ========================
// MODAL DE AJUSTE EM LOTE
// ========================
function BulkAdjustModal({
  onConfirm,
  onClose,
}: {
  onConfirm: (percentage: number, category?: string) => void;
  onClose: () => void;
}) {
  const [percentage, setPercentage] = useState('');
  const [category, setCategory] = useState('');

  return (
    <Modal visible transparent animationType="fade">
      <View style={styles.bulkOverlay}>
        <View style={styles.bulkSheet}>
          <Text style={styles.bulkTitle}>📊 Ajuste de Preços em Lote</Text>
          <Text style={styles.bulkSubtitle}>
            Reajuste o preço de todos os procedimentos de uma só vez.
          </Text>
          <InputField
            label="Percentual de reajuste (%)"
            value={percentage}
            onChangeText={setPercentage}
            keyboardType="decimal-pad"
            placeholder="Ex: 10 para +10% ou -5 para -5%"
            icon="📈"
          />
          <SelectField
            label="Categoria (deixe vazio para todas)"
            value={category}
            options={[{ label: 'Todas as categorias', value: '' }, ...CATEGORY_OPTIONS]}
            onSelect={setCategory}
          />
          <View style={styles.bulkPreview}>
            <Text style={styles.bulkPreviewText}>
              {percentage
                ? `Exemplo: R$ 200,00 → R$ ${(200 * (1 + parseFloat(percentage.replace(',', '.')) / 100)).toFixed(2)}`
                : 'Digite o percentual para ver um exemplo'}
            </Text>
          </View>
          <View style={styles.modalActions}>
            <Button
              label={`Aplicar ${percentage ? (parseFloat(percentage) > 0 ? '+' : '') + percentage + '%' : 'reajuste'}`}
              onPress={() => {
                const p = parseFloat(percentage.replace(',', '.'));
                if (isNaN(p)) { Alert.alert('Digite um percentual válido'); return; }
                Alert.alert(
                  'Confirmar reajuste',
                  `Aplicar ${p > 0 ? '+' : ''}${p}% em ${category || 'todos os procedimentos'}?`,
                  [
                    { text: 'Cancelar', style: 'cancel' },
                    { text: 'Confirmar', onPress: () => onConfirm(p, category || undefined) },
                  ]
                );
              }}
              fullWidth size="lg"
            />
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
export default function PriceTableScreen({ navigation }: any) {
  const [items, setItems] = useState<PriceTableItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterCategory, setFilterCategory] = useState('');
  const [filterTable, setFilterTable] = useState('private');
  const [filterActive, setFilterActive] = useState<'all' | 'active' | 'inactive'>('active');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingItem, setEditingItem] = useState<PriceTableItem | null | undefined>(undefined);
  const [showBulkAdjust, setShowBulkAdjust] = useState(false);

  useEffect(() => { loadItems(); }, []);

  const loadItems = async () => {
    setLoading(true);
    const data = await getAllPriceItems();
    setItems(data);
    setLoading(false);
  };

  const filtered = items.filter(item => {
    if (filterTable && item.table_type !== filterTable) return false;
    if (filterCategory && item.category !== filterCategory) return false;
    if (filterActive === 'active' && !item.is_active) return false;
    if (filterActive === 'inactive' && item.is_active) return false;
    if (searchQuery && !item.name.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    return true;
  });

  // Agrupar por categoria
  const grouped = filtered.reduce((acc, item) => {
    const cat = item.category || 'Outros';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(item);
    return acc;
  }, {} as Record<string, PriceTableItem[]>);

  const handleSaveItem = async (data: Partial<PriceTableItem>) => {
    try {
      if (editingItem?.id) {
        await updatePriceItem(editingItem.id, data);
      } else {
        await createPriceItem(data as Omit<PriceTableItem, 'id'>);
      }
      setEditingItem(undefined);
      loadItems();
    } catch (e: any) {
      Alert.alert('Erro', e.message);
    }
  };

  const handleToggleActive = async (item: PriceTableItem) => {
    await togglePriceItemStatus(item.id, !item.is_active);
    setItems(prev => prev.map(i => i.id === item.id ? { ...i, is_active: !i.is_active } : i));
  };

  const handleBulkAdjust = async (percentage: number, category?: string) => {
    setShowBulkAdjust(false);
    await bulkAdjustPrices(percentage, category);
    loadItems();
    Alert.alert('✅ Preços atualizados!', `Reajuste de ${percentage > 0 ? '+' : ''}${percentage}% aplicado com sucesso.`);
  };

  const totalItems = items.filter(i => i.is_active).length;
  const totalValue = items.filter(i => i.is_active).reduce((sum, i) => sum + i.price, 0);

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Tabela de Preços"
        subtitle={`${totalItems} procedimentos ativos`}
        onBack={() => navigation.goBack()}
        rightAction={{ label: 'Novo', icon: '＋', onPress: () => setEditingItem(null) }}
      />

      <ScrollView contentContainerStyle={styles.content}>

        {/* Busca */}
        <View style={styles.searchBar}>
          <Text style={{ fontSize: 18, marginRight: Spacing.sm }}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar procedimento..."
            placeholderTextColor={Colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Text style={{ color: Colors.textMuted, fontSize: 18 }}>✕</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Filtros */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filtersRow}>
          {['private', 'insurance_a', 'insurance_b'].map(t => (
            <TouchableOpacity
              key={t}
              style={[styles.filterChip, filterTable === t && styles.filterChipActive]}
              onPress={() => setFilterTable(t)}
            >
              <Text style={[styles.filterChipText, filterTable === t && styles.filterChipTextActive]}>
                {t === 'private' ? '💼 Particular' : t === 'insurance_a' ? '🏥 Convênio A' : '🏥 Convênio B'}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Ação em lote */}
        <View style={styles.actionsRow}>
          <TouchableOpacity style={styles.bulkBtn} onPress={() => setShowBulkAdjust(true)}>
            <Text style={styles.bulkBtnText}>📊 Reajuste em lote</Text>
          </TouchableOpacity>
          <View style={styles.statsChip}>
            <Text style={styles.statsChipText}>
              Média: R$ {totalItems > 0 ? (totalValue / totalItems).toFixed(0) : '0'}
            </Text>
          </View>
        </View>

        {/* Lista por categoria */}
        {loading ? (
          <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: Spacing.xl }} />
        ) : Object.keys(grouped).length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>📋</Text>
            <Text style={styles.emptyTitle}>Nenhum procedimento encontrado</Text>
          </View>
        ) : (
          Object.entries(grouped).sort().map(([category, catItems]) => (
            <View key={category} style={styles.categoryGroup}>
              <View style={styles.categoryHeader}>
                <Text style={styles.categoryTitle}>{category}</Text>
                <Text style={styles.categoryCount}>{catItems.length} item{catItems.length !== 1 ? 's' : ''}</Text>
              </View>
              {catItems.map(item => (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.itemRow, !item.is_active && styles.itemRowInactive]}
                  onPress={() => setEditingItem(item)}
                  activeOpacity={0.8}
                >
                  <View style={{ flex: 1 }}>
                    <View style={styles.itemNameRow}>
                      {item.code && <Text style={styles.itemCode}>{item.code}</Text>}
                      <Text style={[styles.itemName, !item.is_active && styles.itemNameInactive]}>
                        {item.name}
                      </Text>
                    </View>
                    <Text style={styles.itemDuration}>⏱ {item.duration_minutes} min</Text>
                  </View>
                  <Text style={[styles.itemPrice, !item.is_active && styles.itemPriceInactive]}>
                    R$ {item.price.toFixed(2)}
                  </Text>
                  <TouchableOpacity
                    style={[styles.toggleBtn, item.is_active && styles.toggleBtnActive]}
                    onPress={() => handleToggleActive(item)}
                  >
                    <Text style={styles.toggleBtnText}>{item.is_active ? '✓' : '○'}</Text>
                  </TouchableOpacity>
                </TouchableOpacity>
              ))}
            </View>
          ))
        )}

      </ScrollView>

      {/* Modal de formulário */}
      {editingItem !== undefined && (
        <ProcedureFormModal
          item={editingItem}
          onSave={handleSaveItem}
          onClose={() => setEditingItem(undefined)}
        />
      )}

      {/* Modal de ajuste em lote */}
      {showBulkAdjust && (
        <BulkAdjustModal
          onConfirm={handleBulkAdjust}
          onClose={() => setShowBulkAdjust(false)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.base, paddingBottom: Spacing.xxxl * 2 },
  row: { flexDirection: 'row', gap: Spacing.sm },

  searchBar: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: Radius.lg, paddingHorizontal: Spacing.md,
    height: 48, marginBottom: Spacing.sm, ...Shadows.sm,
  },
  searchInput: { flex: 1, fontSize: Typography.base, color: Colors.textPrimary },

  filtersRow: { marginBottom: Spacing.sm },
  filterChip: {
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs,
    borderRadius: Radius.full, borderWidth: 1.5, borderColor: Colors.border,
    backgroundColor: Colors.white, marginRight: Spacing.sm,
  },
  filterChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  filterChipText: { fontSize: Typography.xs, fontWeight: Typography.semibold, color: Colors.textSecondary },
  filterChipTextActive: { color: Colors.white },

  actionsRow: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', marginBottom: Spacing.md,
  },
  bulkBtn: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.primaryFade,
    borderRadius: Radius.md, padding: Spacing.sm,
    borderWidth: 1, borderColor: Colors.primary + '40',
  },
  bulkBtnText: { color: Colors.primary, fontSize: Typography.xs, fontWeight: Typography.semibold },
  statsChip: {
    backgroundColor: Colors.white, borderRadius: Radius.md,
    padding: Spacing.sm, ...Shadows.sm,
  },
  statsChipText: { color: Colors.textSecondary, fontSize: Typography.xs },

  categoryGroup: { marginBottom: Spacing.lg },
  categoryHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm,
    borderRadius: `${Radius.md}px ${Radius.md}px 0 0` as any,
  },
  categoryTitle: { color: Colors.white, fontSize: Typography.sm, fontWeight: Typography.bold },
  categoryCount: { color: 'rgba(255,255,255,0.65)', fontSize: Typography.xs },

  itemRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.white,
    padding: Spacing.md,
    borderBottomWidth: 1, borderBottomColor: Colors.divider,
    gap: Spacing.sm,
  },
  itemRowInactive: { opacity: 0.5 },
  itemNameRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  itemCode: {
    fontSize: 10, color: Colors.textMuted,
    backgroundColor: Colors.background,
    borderRadius: Radius.sm, paddingHorizontal: 4,
  },
  itemName: { fontSize: Typography.sm, fontWeight: Typography.semibold, color: Colors.textPrimary },
  itemNameInactive: { textDecorationLine: 'line-through' },
  itemDuration: { fontSize: Typography.xs, color: Colors.textMuted, marginTop: 2 },
  itemPrice: { fontSize: Typography.base, fontWeight: Typography.heavy, color: Colors.primary },
  itemPriceInactive: { color: Colors.textMuted },
  toggleBtn: {
    width: 28, height: 28, borderRadius: 14,
    borderWidth: 1.5, borderColor: Colors.border,
    alignItems: 'center', justifyContent: 'center',
  },
  toggleBtnActive: { backgroundColor: Colors.success, borderColor: Colors.success },
  toggleBtnText: { color: Colors.white, fontSize: 12, fontWeight: Typography.bold },

  // Modal
  modal: { flex: 1, backgroundColor: Colors.background },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: Colors.primary, padding: Spacing.xl,
  },
  modalTitle: { fontSize: Typography.xl, fontWeight: Typography.heavy, color: Colors.white },
  modalContent: { padding: Spacing.base, paddingBottom: Spacing.xxxl * 2 },
  modalActions: { gap: Spacing.sm, marginTop: Spacing.xl },

  // Bulk
  bulkOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  bulkSheet: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: Radius.xl, borderTopRightRadius: Radius.xl,
    padding: Spacing.xl, paddingBottom: Spacing.xxxl,
  },
  bulkTitle: { fontSize: Typography.xl, fontWeight: Typography.heavy, color: Colors.textPrimary, marginBottom: Spacing.sm },
  bulkSubtitle: { fontSize: Typography.sm, color: Colors.textSecondary, marginBottom: Spacing.lg },
  bulkPreview: {
    backgroundColor: Colors.primaryFade, borderRadius: Radius.md,
    padding: Spacing.md, marginBottom: Spacing.md,
  },
  bulkPreviewText: { fontSize: Typography.sm, color: Colors.primary, fontWeight: Typography.medium },

  empty: { alignItems: 'center', padding: Spacing.xxxl },
  emptyEmoji: { fontSize: 48, marginBottom: Spacing.md },
  emptyTitle: { fontSize: Typography.lg, fontWeight: Typography.bold, color: Colors.textPrimary },
});
