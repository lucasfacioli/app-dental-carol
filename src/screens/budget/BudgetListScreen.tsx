// src/screens/budget/BudgetListScreen.tsx
// Lista de orçamentos do paciente com status e ações rápidas

import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  Alert, ActivityIndicator,
} from 'react-native';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  getBudgetsByPatient, updateBudgetStatus,
  generateBudgetPDF, printBudget, shareBudget,
} from '../../services/budgetService';
import { getPatientById } from '../../services/patientService';
import { Budget, Patient } from '../../services/supabase';
import { Colors, Typography, Spacing, Radius, Shadows } from '../../theme';
import { ScreenHeader, Badge } from '../../components/UI';

const STATUS_CONFIG = {
  pending:  { label: 'Pendente',     color: Colors.warning,       emoji: '⏳' },
  approved: { label: 'Aprovado',     color: Colors.success,       emoji: '✅' },
  partial:  { label: 'Parcial',      color: Colors.accent,        emoji: '🔶' },
  rejected: { label: 'Recusado',     color: Colors.danger,        emoji: '❌' },
  expired:  { label: 'Expirado',     color: Colors.textMuted,     emoji: '🕐' },
};

function BudgetCard({
  budget,
  onPress,
  onPrint,
  onShare,
  onApprove,
  onReject,
}: {
  budget: Budget & { dentist?: any };
  onPress: () => void;
  onPrint: () => void;
  onShare: () => void;
  onApprove: () => void;
  onReject: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const cfg = STATUS_CONFIG[budget.status] || STATUS_CONFIG.pending;
  const date = format(new Date(budget.created_at), "dd/MM/yyyy", { locale: ptBR });
  const validUntil = format(new Date(budget.valid_until), "dd/MM/yyyy", { locale: ptBR });
  const items = (budget.items as any[]) || [];
  const isExpired = new Date(budget.valid_until) < new Date() && budget.status === 'pending';

  return (
    <View style={[styles.card, { borderLeftColor: cfg.color }]}>
      <TouchableOpacity onPress={() => setExpanded(!expanded)} activeOpacity={0.85}>
        <View style={styles.cardHeader}>
          <View style={{ flex: 1 }}>
            <View style={styles.cardTopRow}>
              <Text style={styles.cardTotal}>R$ {budget.total.toFixed(2)}</Text>
              <View style={[styles.statusBadge, { backgroundColor: cfg.color + '20' }]}>
                <Text style={[styles.statusText, { color: cfg.color }]}>
                  {cfg.emoji} {isExpired ? 'Expirado' : cfg.label}
                </Text>
              </View>
            </View>
            <Text style={styles.cardDate}>Emitido em {date}</Text>
            {budget.dentist?.full_name && (
              <Text style={styles.cardDentist}>👨‍⚕️ {budget.dentist.full_name}</Text>
            )}
            <Text style={styles.cardValidity}>
              Válido até: {validUntil}
              {budget.signed_at && ' · ✍️ Assinado'}
            </Text>
          </View>
          <Text style={styles.expandIcon}>{expanded ? '▲' : '▼'}</Text>
        </View>
      </TouchableOpacity>

      {expanded && (
        <View style={styles.cardBody}>
          {/* Itens */}
          <Text style={styles.itemsTitle}>Procedimentos:</Text>
          {items.map((item, i) => (
            <View key={i} style={styles.itemLine}>
              <Text style={styles.itemLineName}>{item.procedure_name}</Text>
              <Text style={styles.itemLineTotal}>R$ {item.total.toFixed(2)}</Text>
            </View>
          ))}

          {/* Totais */}
          <View style={styles.totalsBox}>
            {budget.discount > 0 && (
              <View style={styles.totalLine}>
                <Text style={styles.totalLineLabel}>Subtotal</Text>
                <Text style={styles.totalLineValue}>R$ {budget.subtotal.toFixed(2)}</Text>
              </View>
            )}
            {budget.discount > 0 && (
              <View style={styles.totalLine}>
                <Text style={[styles.totalLineLabel, { color: Colors.danger }]}>Desconto</Text>
                <Text style={[styles.totalLineValue, { color: Colors.danger }]}>
                  - R$ {budget.discount.toFixed(2)}
                </Text>
              </View>
            )}
            <View style={[styles.totalLine, styles.totalLineFinal]}>
              <Text style={styles.totalFinalLabel}>TOTAL</Text>
              <Text style={styles.totalFinalValue}>R$ {budget.total.toFixed(2)}</Text>
            </View>
          </View>

          {/* Pagamento */}
          {budget.payment_method && (
            <Text style={styles.paymentInfo}>
              💳 {budget.payment_method === 'installment'
                ? `Parcelado em ${budget.installments}x de R$ ${(budget.total / (budget.installments || 1)).toFixed(2)}`
                : budget.payment_method}
            </Text>
          )}

          {/* Observações */}
          {budget.notes && (
            <Text style={styles.notes}>📝 {budget.notes}</Text>
          )}

          {/* Ações */}
          <View style={styles.actions}>
            <TouchableOpacity style={styles.actionBtn} onPress={onPrint}>
              <Text style={styles.actionIcon}>🖨️</Text>
              <Text style={styles.actionText}>Imprimir</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionBtn} onPress={onShare}>
              <Text style={styles.actionIcon}>📤</Text>
              <Text style={styles.actionText}>Compartilhar</Text>
            </TouchableOpacity>
            {budget.status === 'pending' && !isExpired && (
              <>
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: Colors.successLight }]}
                  onPress={onApprove}
                >
                  <Text style={styles.actionIcon}>✅</Text>
                  <Text style={[styles.actionText, { color: Colors.success }]}>Aprovar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: Colors.dangerLight }]}
                  onPress={onReject}
                >
                  <Text style={styles.actionIcon}>❌</Text>
                  <Text style={[styles.actionText, { color: Colors.danger }]}>Recusar</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      )}
    </View>
  );
}

export default function BudgetListScreen({ route, navigation }: any) {
  const { patientId } = route.params;
  const [patient, setPatient] = useState<Patient | null>(null);
  const [budgets, setBudgets] = useState<(Budget & { dentist?: any })[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadData(); }, [patientId]);

  const loadData = async () => {
    setLoading(true);
    const [p, b] = await Promise.all([
      getPatientById(patientId),
      getBudgetsByPatient(patientId),
    ]);
    setPatient(p);
    setBudgets(b as any);
    setLoading(false);
  };

  const handlePrint = async (budget: Budget) => {
    try {
      const full = await import('../../services/budgetService').then(m => m.getBudgetById(budget.id));
      if (!full) return;
      const pdf = await generateBudgetPDF(full as any);
      await printBudget(pdf);
    } catch { Alert.alert('Erro', 'Não foi possível gerar o PDF'); }
  };

  const handleShare = async (budget: Budget) => {
    try {
      const full = await import('../../services/budgetService').then(m => m.getBudgetById(budget.id));
      if (!full || !patient) return;
      const pdf = await generateBudgetPDF(full as any);
      await shareBudget(pdf, patient.full_name);
    } catch { Alert.alert('Erro', 'Não foi possível compartilhar'); }
  };

  const handleApprove = async (id: string) => {
    // Vai para tela de assinatura
    navigation.navigate('BudgetForm', { budgetId: id, patientId });
  };

  const handleReject = (id: string) => {
    Alert.alert('Recusar orçamento', 'Deseja marcar este orçamento como recusado?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Recusar', style: 'destructive',
        onPress: async () => {
          await updateBudgetStatus(id, 'rejected');
          loadData();
        }
      }
    ]);
  };

  if (loading) return (
    <View style={[styles.container, { alignItems: 'center', justifyContent: 'center' }]}>
      <ActivityIndicator size="large" color={Colors.primary} />
    </View>
  );

  // Resumo de valores
  const totalApproved = budgets
    .filter(b => b.status === 'approved')
    .reduce((sum, b) => sum + b.total, 0);
  const totalPending = budgets
    .filter(b => b.status === 'pending')
    .reduce((sum, b) => sum + b.total, 0);

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Orçamentos"
        subtitle={patient?.full_name || ''}
        onBack={() => navigation.goBack()}
        rightAction={{
          label: 'Novo',
          icon: '＋',
          onPress: () => navigation.navigate('BudgetForm', { patientId }),
        }}
      />

      <ScrollView contentContainerStyle={styles.content}>

        {/* Cards de resumo */}
        {budgets.length > 0 && (
          <View style={styles.summaryRow}>
            <View style={[styles.summaryCard, { borderTopColor: Colors.success }]}>
              <Text style={styles.summaryLabel}>Aprovados</Text>
              <Text style={[styles.summaryValue, { color: Colors.success }]}>
                R$ {totalApproved.toFixed(2)}
              </Text>
            </View>
            <View style={[styles.summaryCard, { borderTopColor: Colors.warning }]}>
              <Text style={styles.summaryLabel}>Pendentes</Text>
              <Text style={[styles.summaryValue, { color: Colors.warning }]}>
                R$ {totalPending.toFixed(2)}
              </Text>
            </View>
            <View style={[styles.summaryCard, { borderTopColor: Colors.primary }]}>
              <Text style={styles.summaryLabel}>Total geral</Text>
              <Text style={[styles.summaryValue, { color: Colors.primary }]}>
                {budgets.length} orç.
              </Text>
            </View>
          </View>
        )}

        {/* Lista */}
        {budgets.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>💰</Text>
            <Text style={styles.emptyTitle}>Nenhum orçamento</Text>
            <Text style={styles.emptySubtitle}>Toque em "Novo" para criar o primeiro orçamento</Text>
          </View>
        ) : (
          budgets.map(b => (
            <BudgetCard
              key={b.id}
              budget={b}
              onPress={() => {}}
              onPrint={() => handlePrint(b)}
              onShare={() => handleShare(b)}
              onApprove={() => handleApprove(b.id)}
              onReject={() => handleReject(b.id)}
            />
          ))
        )}

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.base, paddingBottom: Spacing.xxxl * 2 },

  summaryRow: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.md },
  summaryCard: {
    flex: 1, backgroundColor: Colors.white,
    borderRadius: Radius.md, padding: Spacing.md,
    borderTopWidth: 3, ...Shadows.sm,
  },
  summaryLabel: { fontSize: Typography.xs, color: Colors.textSecondary },
  summaryValue: { fontSize: Typography.sm, fontWeight: Typography.heavy, marginTop: 4 },

  card: {
    backgroundColor: Colors.white, borderRadius: Radius.lg,
    marginBottom: Spacing.md, borderLeftWidth: 4,
    overflow: 'hidden', ...Shadows.sm,
  },
  cardHeader: {
    flexDirection: 'row', alignItems: 'center',
    padding: Spacing.md,
  },
  cardTopRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginBottom: 4 },
  cardTotal: { fontSize: Typography.xl, fontWeight: Typography.heavy, color: Colors.textPrimary },
  statusBadge: { borderRadius: Radius.full, paddingHorizontal: Spacing.sm, paddingVertical: 2 },
  statusText: { fontSize: 11, fontWeight: Typography.bold },
  cardDate: { fontSize: Typography.xs, color: Colors.textSecondary },
  cardDentist: { fontSize: Typography.xs, color: Colors.textSecondary, marginTop: 2 },
  cardValidity: { fontSize: Typography.xs, color: Colors.textMuted, marginTop: 2 },
  expandIcon: { fontSize: 14, color: Colors.textMuted, paddingLeft: Spacing.sm },

  cardBody: { padding: Spacing.md, paddingTop: 0, borderTopWidth: 1, borderTopColor: Colors.divider },
  itemsTitle: { fontSize: Typography.xs, fontWeight: Typography.bold, color: Colors.textSecondary, marginBottom: Spacing.xs, textTransform: 'uppercase' },
  itemLine: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  itemLineName: { fontSize: Typography.sm, color: Colors.textPrimary, flex: 1 },
  itemLineTotal: { fontSize: Typography.sm, fontWeight: Typography.semibold, color: Colors.textPrimary },

  totalsBox: {
    backgroundColor: Colors.background, borderRadius: Radius.sm,
    padding: Spacing.sm, marginTop: Spacing.sm,
  },
  totalLine: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  totalLineLabel: { fontSize: Typography.sm, color: Colors.textSecondary },
  totalLineValue: { fontSize: Typography.sm, color: Colors.textPrimary },
  totalLineFinal: { borderTopWidth: 1, borderTopColor: Colors.border, marginTop: 4, paddingTop: 6 },
  totalFinalLabel: { fontSize: Typography.base, fontWeight: Typography.heavy, color: Colors.primary },
  totalFinalValue: { fontSize: Typography.lg, fontWeight: Typography.heavy, color: Colors.primary },

  paymentInfo: { fontSize: Typography.xs, color: Colors.accent, marginTop: Spacing.sm },
  notes: { fontSize: Typography.xs, color: Colors.textSecondary, marginTop: Spacing.xs, fontStyle: 'italic' },

  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginTop: Spacing.md },
  actionBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: Colors.background,
    borderRadius: Radius.md, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm,
  },
  actionIcon: { fontSize: 16 },
  actionText: { fontSize: Typography.xs, fontWeight: Typography.semibold, color: Colors.textSecondary },

  empty: {
    alignItems: 'center', padding: Spacing.xxxl,
    backgroundColor: Colors.white, borderRadius: Radius.lg, ...Shadows.sm,
  },
  emptyEmoji: { fontSize: 52, marginBottom: Spacing.md },
  emptyTitle: { fontSize: Typography.lg, fontWeight: Typography.bold, color: Colors.textPrimary },
  emptySubtitle: { fontSize: Typography.sm, color: Colors.textSecondary, textAlign: 'center', marginTop: Spacing.sm },
});
