// src/screens/financial/PayablesScreen.tsx
// Contas a pagar — cadastro, pagamento, despesas recorrentes

import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  Alert, Modal, ActivityIndicator,
} from 'react-native';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  getPayables, createPayable, markPayableAsPaid, deletePayable,
  EXPENSE_CATEGORIES, Payable, PayableStatus,
} from '../../services/financialService';
import { Colors, Typography, Spacing, Radius, Shadows } from '../../theme';
import { ScreenHeader, Button, InputField, SelectField } from '../../components/UI';

const STATUS_CONFIG: Record<PayableStatus, { label: string; color: string; emoji: string }> = {
  pending:   { label: 'Pendente',  color: Colors.warning, emoji: '⏳' },
  paid:      { label: 'Pago',      color: Colors.success, emoji: '✅' },
  overdue:   { label: 'Vencido',   color: Colors.danger,  emoji: '🚨' },
  cancelled: { label: 'Cancelado', color: Colors.textMuted, emoji: '❌' },
};

function NewPayableModal({ onSave, onClose }: { onSave: () => void; onClose: () => void }) {
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('other');
  const [supplier, setSupplier] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState(format(new Date(), 'dd/MM/yyyy'));
  const [isRecurring, setIsRecurring] = useState(false);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const maskDate = (v: string) => v.replace(/\D/g, '').slice(0, 8)
    .replace(/(\d{2})(\d)/, '$1/$2').replace(/(\d{2})(\d)/, '$1/$2');

  const handleSave = async () => {
    if (!description.trim() || !amount || !dueDate) {
      Alert.alert('Preencha todos os campos obrigatórios'); return;
    }
    const v = parseFloat(amount.replace(',', '.'));
    if (isNaN(v) || v <= 0) { Alert.alert('Valor inválido'); return; }
    const parts = dueDate.split('/');
    if (parts.length !== 3 || parts[2].length !== 4) { Alert.alert('Data inválida'); return; }
    const due = `${parts[2]}-${parts[1]}-${parts[0]}`;

    setSaving(true);
    try {
      await createPayable({
        description,
        category,
        supplier: supplier || undefined,
        amount: v,
        due_date: due,
        is_recurring: isRecurring,
        recurrence_day: isRecurring ? new Date().getDate() : undefined,
        status: 'pending',
        notes: notes || undefined,
        paid_at: undefined,
      });
      onSave();
    } catch (e: any) {
      Alert.alert('Erro', e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible transparent animationType="slide">
      <View style={styles.overlay}>
        <View style={styles.modal}>
          <Text style={styles.modalTitle}>＋ Nova Despesa</Text>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <SelectField
              label="Categoria" value={category}
              options={EXPENSE_CATEGORIES} onSelect={setCategory}
              required icon="📂"
            />
            <InputField
              label="Descrição" value={description} onChangeText={setDescription}
              placeholder="Ex: Aluguel de março, material comprado..." required
            />
            <InputField
              label="Fornecedor / Credor" value={supplier} onChangeText={setSupplier}
              placeholder="Ex: Imobiliária, DentalMed..." icon="🏢"
            />
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <InputField
                  label="Valor (R$)" value={amount} onChangeText={setAmount}
                  keyboardType="decimal-pad" icon="💰" required placeholder="0,00"
                />
              </View>
              <View style={{ flex: 1 }}>
                <InputField
                  label="Vencimento" value={dueDate}
                  onChangeText={v => setDueDate(maskDate(v))}
                  placeholder="DD/MM/AAAA" keyboardType="numeric" icon="📅"
                />
              </View>
            </View>
            <InputField
              label="Observações" value={notes} onChangeText={setNotes}
              multiline numberOfLines={2} placeholder="Detalhes adicionais..."
            />

            {/* Recorrente */}
            <TouchableOpacity
              style={[styles.recurringToggle, isRecurring && styles.recurringToggleActive]}
              onPress={() => setIsRecurring(!isRecurring)}
            >
              <Text style={styles.recurringToggleIcon}>{isRecurring ? '🔁' : '📅'}</Text>
              <View style={{ flex: 1 }}>
                <Text style={[styles.recurringToggleLabel, isRecurring && { color: Colors.primary }]}>
                  {isRecurring ? 'Despesa recorrente ativada' : 'Marcar como despesa recorrente'}
                </Text>
                {isRecurring && (
                  <Text style={styles.recurringToggleSub}>Será lançada todo mês automaticamente</Text>
                )}
              </View>
              <View style={[styles.toggleDot, isRecurring && styles.toggleDotActive]} />
            </TouchableOpacity>

            <View style={{ gap: Spacing.sm, marginTop: Spacing.lg }}>
              <Button label={saving ? 'Salvando...' : 'Salvar despesa'} onPress={handleSave}
                loading={saving} fullWidth size="lg" icon="💾" />
              <Button label="Cancelar" onPress={onClose} variant="ghost" fullWidth />
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export default function PayablesScreen({ navigation }: any) {
  const [payables, setPayables] = useState<Payable[]>([]);
  const [filterStatus, setFilterStatus] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);

  useEffect(() => { loadData(); }, [filterStatus, filterCategory]);

  const loadData = async () => {
    setLoading(true);
    const data = await getPayables({
      status: filterStatus as any || undefined,
      category: filterCategory || undefined,
    });
    setPayables(data);
    setLoading(false);
  };

  const handleMarkPaid = async (id: string) => {
    Alert.alert('Marcar como pago', 'Confirma que esta despesa foi paga?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Confirmar', onPress: async () => { await markPayableAsPaid(id); loadData(); } }
    ]);
  };

  const handleDelete = async (p: Payable) => {
    Alert.alert('Excluir despesa', `Excluir "${p.description}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Excluir', style: 'destructive', onPress: async () => { await deletePayable(p.id); loadData(); } }
    ]);
  };

  const totalPending = payables
    .filter(p => ['pending', 'overdue'].includes(p.status))
    .reduce((s, p) => s + p.amount, 0);

  const statuses = ['', 'pending', 'overdue', 'paid'];
  const statusLabels: Record<string, string> = { '': 'Todas', pending: 'Pendente', overdue: 'Vencido', paid: 'Pago' };

  // Agrupar por categoria
  const grouped = payables.reduce((acc, p) => {
    if (!acc[p.category]) acc[p.category] = [];
    acc[p.category].push(p);
    return acc;
  }, {} as Record<string, Payable[]>);

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Contas a Pagar"
        subtitle={`Pendente: R$ ${totalPending.toFixed(2)}`}
        onBack={() => navigation.goBack()}
        rightAction={{ label: 'Nova', icon: '＋', onPress: () => setShowNew(true) }}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filters}>
        {statuses.map(s => {
          const cfg = s ? STATUS_CONFIG[s as PayableStatus] : null;
          return (
            <TouchableOpacity
              key={s || 'all'}
              style={[styles.chip, filterStatus === s && { backgroundColor: cfg?.color || Colors.primary, borderColor: cfg?.color || Colors.primary }]}
              onPress={() => setFilterStatus(s)}
            >
              <Text style={[styles.chipText, filterStatus === s && { color: Colors.white }]}>
                {cfg?.emoji || '📋'} {statusLabels[s]}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color={Colors.primary} /></View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {payables.length === 0 ? (
            <View style={styles.empty}>
              <Text style={{ fontSize: 48 }}>💳</Text>
              <Text style={styles.emptyTitle}>Nenhuma despesa encontrada</Text>
            </View>
          ) : (
            Object.entries(grouped).sort().map(([cat, items]) => {
              const catLabel = EXPENSE_CATEGORIES.find(c => c.value === cat)?.label || cat;
              const catTotal = items.reduce((s, i) => s + i.amount, 0);
              return (
                <View key={cat} style={styles.group}>
                  <View style={styles.groupHeader}>
                    <Text style={styles.groupTitle}>{catLabel}</Text>
                    <Text style={styles.groupTotal}>R$ {catTotal.toFixed(2)}</Text>
                  </View>
                  {items.map(p => {
                    const cfg = STATUS_CONFIG[p.status];
                    return (
                      <View key={p.id} style={[styles.payCard, { borderLeftColor: cfg.color }]}>
                        <View style={styles.payCardTop}>
                          <View style={{ flex: 1 }}>
                            <View style={styles.payNameRow}>
                              <Text style={styles.payDesc}>{p.description}</Text>
                              {p.is_recurring && <Text style={styles.recurringBadge}>🔁</Text>}
                            </View>
                            {p.supplier && <Text style={styles.paySupplier}>{p.supplier}</Text>}
                            <Text style={styles.payDate}>
                              {p.due_date ? `Vence: ${format(new Date(p.due_date), 'dd/MM/yyyy')}` : ''}
                              {p.paid_at ? ` · Pago: ${format(new Date(p.paid_at), 'dd/MM/yyyy')}` : ''}
                            </Text>
                          </View>
                          <View style={styles.payRight}>
                            <Text style={[styles.payAmount, { color: cfg.color }]}>
                              R$ {p.amount.toFixed(2)}
                            </Text>
                            <View style={[styles.statusBadge, { backgroundColor: cfg.color + '20' }]}>
                              <Text style={[styles.statusText, { color: cfg.color }]}>{cfg.emoji} {cfg.label}</Text>
                            </View>
                          </View>
                        </View>
                        {['pending', 'overdue'].includes(p.status) && (
                          <View style={styles.payActions}>
                            <TouchableOpacity
                              style={[styles.payActionBtn, { backgroundColor: Colors.successLight }]}
                              onPress={() => handleMarkPaid(p.id)}
                            >
                              <Text style={[styles.payActionText, { color: Colors.success }]}>✅ Marcar como pago</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={[styles.payActionBtn, { backgroundColor: Colors.dangerLight }]}
                              onPress={() => handleDelete(p)}
                            >
                              <Text style={[styles.payActionText, { color: Colors.danger }]}>🗑 Excluir</Text>
                            </TouchableOpacity>
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      {showNew && <NewPayableModal onSave={() => { setShowNew(false); loadData(); }} onClose={() => setShowNew(false)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: Spacing.base, paddingBottom: Spacing.xxxl * 2 },
  row: { flexDirection: 'row', gap: Spacing.sm },
  filters: {
    paddingHorizontal: Spacing.base, paddingVertical: Spacing.sm,
    backgroundColor: Colors.white,
    borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  chip: {
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs,
    borderRadius: Radius.full, borderWidth: 1.5,
    borderColor: Colors.border, backgroundColor: Colors.white, marginRight: Spacing.sm,
  },
  chipText: { fontSize: 11, fontWeight: Typography.semibold, color: Colors.textSecondary },

  group: { marginBottom: Spacing.lg },
  groupHeader: {
    flexDirection: 'row', justifyContent: 'space-between',
    paddingHorizontal: Spacing.sm, paddingVertical: Spacing.xs, marginBottom: Spacing.xs,
  },
  groupTitle: { fontSize: Typography.xs, fontWeight: Typography.bold, color: Colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5 },
  groupTotal: { fontSize: Typography.xs, fontWeight: Typography.bold, color: Colors.primary },

  payCard: {
    backgroundColor: Colors.white, borderRadius: Radius.md,
    marginBottom: Spacing.xs, borderLeftWidth: 4, overflow: 'hidden', ...Shadows.sm,
  },
  payCardTop: { flexDirection: 'row', padding: Spacing.md, gap: Spacing.sm },
  payNameRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  payDesc: { fontSize: Typography.sm, fontWeight: Typography.bold, color: Colors.textPrimary, flex: 1 },
  recurringBadge: { fontSize: 14 },
  paySupplier: { fontSize: Typography.xs, color: Colors.textSecondary, marginTop: 2 },
  payDate: { fontSize: Typography.xs, color: Colors.textMuted, marginTop: 2 },
  payRight: { alignItems: 'flex-end', gap: 4 },
  payAmount: { fontSize: Typography.base, fontWeight: Typography.heavy },
  statusBadge: { borderRadius: Radius.full, paddingHorizontal: Spacing.sm, paddingVertical: 2 },
  statusText: { fontSize: 10, fontWeight: Typography.bold },
  payActions: { flexDirection: 'row', gap: Spacing.sm, padding: Spacing.sm, paddingTop: 0 },
  payActionBtn: {
    flex: 1, borderRadius: Radius.sm,
    paddingVertical: Spacing.sm, alignItems: 'center',
  },
  payActionText: { fontSize: Typography.xs, fontWeight: Typography.semibold },

  empty: { alignItems: 'center', padding: Spacing.xxxl },
  emptyTitle: { fontSize: Typography.lg, fontWeight: Typography.bold, color: Colors.textPrimary, marginTop: Spacing.md },

  // Modal
  overlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modal: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: Radius.xl, borderTopRightRadius: Radius.xl,
    padding: Spacing.xl, paddingBottom: Spacing.xxxl,
    maxHeight: '90%',
  },
  modalTitle: { fontSize: Typography.xl, fontWeight: Typography.heavy, color: Colors.textPrimary, marginBottom: Spacing.lg },

  recurringToggle: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    padding: Spacing.md, borderRadius: Radius.md,
    borderWidth: 1.5, borderColor: Colors.border,
    backgroundColor: Colors.background,
  },
  recurringToggleActive: { borderColor: Colors.primary, backgroundColor: Colors.primaryFade },
  recurringToggleIcon: { fontSize: 20 },
  recurringToggleLabel: { fontSize: Typography.sm, fontWeight: Typography.semibold, color: Colors.textPrimary },
  recurringToggleSub: { fontSize: Typography.xs, color: Colors.textSecondary, marginTop: 2 },
  toggleDot: {
    width: 24, height: 24, borderRadius: 12,
    borderWidth: 2, borderColor: Colors.border,
  },
  toggleDotActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
});
