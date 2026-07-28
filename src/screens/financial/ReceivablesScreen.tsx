// src/screens/financial/ReceivablesScreen.tsx
// Contas a receber — listagem, registro de pagamento, filtros

import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  Alert, TextInput, Modal, ActivityIndicator,
} from 'react-native';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  getReceivables, createReceivable, registerPayment,
  PAYMENT_METHOD_LABELS, Receivable, ReceivableStatus,
} from '../../services/financialService';
import { searchPatients } from '../../services/patientService';
import { Colors, Typography, Spacing, Radius, Shadows } from '../../theme';
import { ScreenHeader, Button, InputField, SelectField } from '../../components/UI';
import { Patient } from '../../services/supabase';

const STATUS_CONFIG: Record<ReceivableStatus, { label: string; color: string; emoji: string }> = {
  pending:   { label: 'Pendente',   color: Colors.warning, emoji: '⏳' },
  partial:   { label: 'Parcial',    color: Colors.accent,  emoji: '🔶' },
  paid:      { label: 'Pago',       color: Colors.success, emoji: '✅' },
  overdue:   { label: 'Vencido',    color: Colors.danger,  emoji: '🚨' },
  cancelled: { label: 'Cancelado',  color: Colors.textMuted, emoji: '❌' },
};

const PAYMENT_OPTIONS = Object.entries(PAYMENT_METHOD_LABELS).map(([v, l]) => ({ value: v, label: l }));

// ========================
// MODAL: REGISTRAR PAGAMENTO
// ========================
function PaymentModal({
  receivable, onConfirm, onClose,
}: {
  receivable: Receivable;
  onConfirm: (amount: number, method: string) => void;
  onClose: () => void;
}) {
  const remaining = receivable.total_amount - receivable.paid_amount;
  const [amount, setAmount] = useState(remaining.toFixed(2));
  const [method, setMethod] = useState('pix');

  return (
    <Modal visible transparent animationType="fade">
      <View style={styles.modalOverlay}>
        <View style={styles.modal}>
          <Text style={styles.modalTitle}>💰 Registrar Pagamento</Text>
          <Text style={styles.modalSubtitle}>{receivable.description}</Text>

          <View style={styles.remainingBox}>
            <Text style={styles.remainingLabel}>Saldo em aberto</Text>
            <Text style={styles.remainingValue}>R$ {remaining.toFixed(2)}</Text>
            {receivable.paid_amount > 0 && (
              <Text style={styles.remainingPaid}>
                Já pago: R$ {receivable.paid_amount.toFixed(2)}
              </Text>
            )}
          </View>

          <InputField
            label="Valor recebido (R$)"
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            icon="💵"
            required
          />
          <SelectField
            label="Forma de pagamento"
            value={method}
            options={PAYMENT_OPTIONS}
            onSelect={setMethod}
            icon="💳"
          />

          <View style={styles.modalActions}>
            <Button label="Confirmar pagamento" onPress={() => {
              const v = parseFloat(amount.replace(',', '.'));
              if (isNaN(v) || v <= 0) { Alert.alert('Valor inválido'); return; }
              if (v > remaining + 0.01) { Alert.alert('Valor maior que o saldo'); return; }
              onConfirm(v, method);
            }} fullWidth size="lg" icon="✅" />
            <Button label="Cancelar" onPress={onClose} variant="ghost" fullWidth />
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ========================
// MODAL: NOVO RECEBIMENTO
// ========================
function NewReceivableModal({ onSave, onClose }: { onSave: () => void; onClose: () => void }) {
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState(format(new Date(), 'dd/MM/yyyy'));
  const [patientQuery, setPatientQuery] = useState('');
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [saving, setSaving] = useState(false);

  const searchPat = async (q: string) => {
    setPatientQuery(q);
    if (q.length < 2) { setPatients([]); return; }
    const data = await searchPatients(q);
    setPatients(data);
  };

  const handleSave = async () => {
    if (!description.trim() || !amount) { Alert.alert('Preencha descrição e valor'); return; }
    const v = parseFloat(amount.replace(',', '.'));
    if (isNaN(v) || v <= 0) { Alert.alert('Valor inválido'); return; }

    const parts = dueDate.split('/');
    const due = parts.length === 3 ? `${parts[2]}-${parts[1]}-${parts[0]}` : null;

    setSaving(true);
    try {
      await createReceivable({
        patient_id: selectedPatient?.id,
        description,
        total_amount: v,
        paid_amount: 0,
        status: 'pending',
        due_date: due || undefined,
      } as any);
      onSave();
    } catch (e: any) {
      Alert.alert('Erro', e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible transparent animationType="slide">
      <View style={styles.modalOverlay}>
        <View style={[styles.modal, { maxHeight: '85%' }]}>
          <Text style={styles.modalTitle}>＋ Novo Recebimento</Text>
          <ScrollView keyboardShouldPersistTaps="handled">
            <InputField label="Descrição" value={description} onChangeText={setDescription}
              placeholder="Ex: Consulta avulsa, acordo, etc." required />

            {/* Busca de paciente */}
            <Text style={styles.fieldLabel}>Paciente (opcional)</Text>
            {selectedPatient ? (
              <View style={styles.selectedPat}>
                <Text style={styles.selectedPatName}>{selectedPatient.full_name}</Text>
                <TouchableOpacity onPress={() => setSelectedPatient(null)}>
                  <Text style={{ color: Colors.textMuted }}>✕</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View>
                <TextInput
                  style={styles.patSearch}
                  placeholder="Buscar paciente..."
                  placeholderTextColor={Colors.textMuted}
                  value={patientQuery}
                  onChangeText={searchPat}
                />
                {patients.slice(0, 4).map(p => (
                  <TouchableOpacity key={p.id} style={styles.patResult}
                    onPress={() => { setSelectedPatient(p); setPatients([]); setPatientQuery(''); }}>
                    <Text style={styles.patResultName}>{p.full_name}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <InputField label="Valor (R$)" value={amount} onChangeText={setAmount}
              keyboardType="decimal-pad" icon="💰" required placeholder="0,00" />
            <InputField label="Vencimento" value={dueDate} onChangeText={setDueDate}
              placeholder="DD/MM/AAAA" keyboardType="numeric" icon="📅" />

            <View style={styles.modalActions}>
              <Button label={saving ? 'Salvando...' : 'Salvar'} onPress={handleSave}
                loading={saving} fullWidth size="lg" />
              <Button label="Cancelar" onPress={onClose} variant="ghost" fullWidth />
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// ========================
// TELA PRINCIPAL
// ========================
export default function ReceivablesScreen({ route, navigation }: any) {
  const defaultFilter = route?.params?.filterStatus || '';
  const [receivables, setReceivables] = useState<Receivable[]>([]);
  const [filterStatus, setFilterStatus] = useState<string>(defaultFilter);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState<Receivable | null>(null);
  const [showNew, setShowNew] = useState(false);

  useEffect(() => { loadData(); }, [filterStatus]);

  const loadData = async () => {
    setLoading(true);
    const data = await getReceivables(filterStatus ? { status: filterStatus as any } : undefined);
    setReceivables(data);
    setLoading(false);
  };

  const handlePayment = async (amount: number, method: string) => {
    if (!paying) return;
    await registerPayment(paying.id, amount, method);
    setPaying(null);
    loadData();
    Alert.alert('✅ Pagamento registrado!');
  };

  const totalPending = receivables
    .filter(r => ['pending', 'partial', 'overdue'].includes(r.status))
    .reduce((s, r) => s + (r.total_amount - r.paid_amount), 0);

  const statuses = ['', 'pending', 'partial', 'overdue', 'paid', 'cancelled'];
  const statusLabels: Record<string, string> = {
    '': 'Todas', pending: 'Pendente', partial: 'Parcial',
    overdue: 'Vencido', paid: 'Pago', cancelled: 'Cancelado',
  };

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Contas a Receber"
        subtitle={`Saldo: R$ ${totalPending.toFixed(2)}`}
        onBack={() => navigation.goBack()}
        rightAction={{ label: 'Nova', icon: '＋', onPress: () => setShowNew(true) }}
      />

      {/* Filtros */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filters}>
        {statuses.map(s => {
          const cfg = s ? STATUS_CONFIG[s as ReceivableStatus] : null;
          return (
            <TouchableOpacity
              key={s || 'all'}
              style={[
                styles.filterChip,
                filterStatus === s && { backgroundColor: cfg?.color || Colors.primary, borderColor: cfg?.color || Colors.primary },
              ]}
              onPress={() => setFilterStatus(s)}
            >
              <Text style={[
                styles.filterChipText,
                filterStatus === s && { color: Colors.white },
              ]}>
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
          {receivables.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyEmoji}>📭</Text>
              <Text style={styles.emptyTitle}>Nenhum registro encontrado</Text>
            </View>
          ) : receivables.map(r => {
            const cfg = STATUS_CONFIG[r.status];
            const remaining = r.total_amount - r.paid_amount;
            return (
              <View key={r.id} style={[styles.recCard, { borderLeftColor: cfg.color }]}>
                <View style={styles.recCardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.recDesc} numberOfLines={1}>{r.description}</Text>
                    {r.patient?.full_name && (
                      <Text style={styles.recPatient}>👤 {r.patient.full_name}</Text>
                    )}
                    {r.due_date && (
                      <Text style={styles.recDate}>
                        Vence: {format(new Date(r.due_date), 'dd/MM/yyyy')}
                      </Text>
                    )}
                  </View>
                  <View style={styles.recRight}>
                    <Text style={[styles.recAmount, { color: cfg.color }]}>
                      R$ {r.total_amount.toFixed(2)}
                    </Text>
                    {r.paid_amount > 0 && (
                      <Text style={styles.recPaid}>
                        Pago: R$ {r.paid_amount.toFixed(2)}
                      </Text>
                    )}
                    <View style={[styles.statusBadge, { backgroundColor: cfg.color + '20' }]}>
                      <Text style={[styles.statusText, { color: cfg.color }]}>
                        {cfg.emoji} {cfg.label}
                      </Text>
                    </View>
                  </View>
                </View>
                {['pending', 'partial', 'overdue'].includes(r.status) && (
                  <TouchableOpacity
                    style={[styles.payBtn, { backgroundColor: Colors.success }]}
                    onPress={() => setPaying(r)}
                  >
                    <Text style={styles.payBtnText}>
                      💵 Registrar pagamento · R$ {remaining.toFixed(2)} em aberto
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            );
          })}
        </ScrollView>
      )}

      {paying && (
        <PaymentModal
          receivable={paying}
          onConfirm={handlePayment}
          onClose={() => setPaying(null)}
        />
      )}
      {showNew && (
        <NewReceivableModal onSave={() => { setShowNew(false); loadData(); }} onClose={() => setShowNew(false)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: Spacing.base, paddingBottom: Spacing.xxxl * 2 },
  filters: {
    paddingHorizontal: Spacing.base, paddingVertical: Spacing.sm,
    backgroundColor: Colors.white,
    borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  filterChip: {
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs,
    borderRadius: Radius.full, borderWidth: 1.5,
    borderColor: Colors.border, backgroundColor: Colors.white,
    marginRight: Spacing.sm,
  },
  filterChipText: { fontSize: 11, fontWeight: Typography.semibold, color: Colors.textSecondary },

  recCard: {
    backgroundColor: Colors.white, borderRadius: Radius.lg,
    marginBottom: Spacing.sm, borderLeftWidth: 4, overflow: 'hidden', ...Shadows.sm,
  },
  recCardTop: { flexDirection: 'row', padding: Spacing.md, gap: Spacing.sm },
  recDesc: { fontSize: Typography.sm, fontWeight: Typography.bold, color: Colors.textPrimary },
  recPatient: { fontSize: Typography.xs, color: Colors.textSecondary, marginTop: 2 },
  recDate: { fontSize: Typography.xs, color: Colors.textMuted, marginTop: 2 },
  recRight: { alignItems: 'flex-end', gap: 4 },
  recAmount: { fontSize: Typography.base, fontWeight: Typography.heavy },
  recPaid: { fontSize: Typography.xs, color: Colors.textMuted },
  statusBadge: { borderRadius: Radius.full, paddingHorizontal: Spacing.sm, paddingVertical: 2 },
  statusText: { fontSize: 10, fontWeight: Typography.bold },
  payBtn: {
    margin: Spacing.sm, marginTop: 0,
    borderRadius: Radius.md, padding: Spacing.sm,
    alignItems: 'center',
  },
  payBtnText: { color: Colors.white, fontWeight: Typography.semibold, fontSize: Typography.xs },

  empty: { alignItems: 'center', padding: Spacing.xxxl },
  emptyEmoji: { fontSize: 48, marginBottom: Spacing.md },
  emptyTitle: { fontSize: Typography.lg, fontWeight: Typography.bold, color: Colors.textPrimary },

  // Modal
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center', padding: Spacing.xl,
  },
  modal: {
    backgroundColor: Colors.white, borderRadius: Radius.xl,
    padding: Spacing.xl, ...Shadows.lg,
  },
  modalTitle: { fontSize: Typography.xl, fontWeight: Typography.heavy, color: Colors.textPrimary, marginBottom: Spacing.xs },
  modalSubtitle: { fontSize: Typography.sm, color: Colors.textSecondary, marginBottom: Spacing.lg },
  remainingBox: {
    backgroundColor: Colors.primaryFade, borderRadius: Radius.md,
    padding: Spacing.md, marginBottom: Spacing.lg, alignItems: 'center',
  },
  remainingLabel: { fontSize: Typography.xs, color: Colors.textSecondary },
  remainingValue: { fontSize: Typography.xxl, fontWeight: Typography.heavy, color: Colors.primary },
  remainingPaid: { fontSize: Typography.xs, color: Colors.success, marginTop: 4 },
  modalActions: { gap: Spacing.sm, marginTop: Spacing.lg },

  fieldLabel: {
    fontSize: Typography.sm, fontWeight: Typography.semibold,
    color: Colors.textSecondary, marginBottom: Spacing.xs,
    textTransform: 'uppercase', letterSpacing: 0.4,
  },
  selectedPat: {
    flexDirection: 'row', justifyContent: 'space-between',
    backgroundColor: Colors.primaryFade, borderRadius: Radius.md,
    padding: Spacing.md, marginBottom: Spacing.sm,
  },
  selectedPatName: { fontSize: Typography.sm, fontWeight: Typography.semibold, color: Colors.primary },
  patSearch: {
    borderWidth: 1.5, borderColor: Colors.border, borderRadius: Radius.md,
    padding: Spacing.md, fontSize: Typography.sm, backgroundColor: Colors.white,
    marginBottom: Spacing.xs,
  },
  patResult: {
    padding: Spacing.sm, borderBottomWidth: 1, borderBottomColor: Colors.divider,
    backgroundColor: Colors.white,
  },
  patResultName: { fontSize: Typography.sm, color: Colors.textPrimary },
});
