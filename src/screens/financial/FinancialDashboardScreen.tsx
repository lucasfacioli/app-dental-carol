// src/screens/financial/FinancialDashboardScreen.tsx
// Dashboard financeiro — KPIs, fluxo de caixa, alertas e atalhos

import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  RefreshControl, Dimensions,
} from 'react-native';
import { format, startOfMonth, endOfMonth, subMonths } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  getCashFlow, getDRE, updateOverdueStatuses,
  getReceivables, getPayables, FinancialSummary,
  generateFinancialReportPDF, printFinancialReport, shareFinancialReport,
} from '../../services/financialService';
import { Colors, Typography, Spacing, Radius, Shadows } from '../../theme';

const { width } = Dimensions.get('window');

// ========================
// CARD KPI
// ========================
function KPICard({
  label, value, color, emoji, sub, onPress,
}: {
  label: string; value: string; color: string;
  emoji: string; sub?: string; onPress?: () => void;
}) {
  return (
    <TouchableOpacity
      style={[styles.kpiCard, { borderTopColor: color }]}
      onPress={onPress} activeOpacity={onPress ? 0.8 : 1}
    >
      <Text style={styles.kpiEmoji}>{emoji}</Text>
      <Text style={[styles.kpiValue, { color }]}>{value}</Text>
      <Text style={styles.kpiLabel}>{label}</Text>
      {sub && <Text style={styles.kpiSub}>{sub}</Text>}
    </TouchableOpacity>
  );
}

// ========================
// MINI GRÁFICO DE BARRAS
// ========================
function MiniBarChart({ data }: {
  data: { label: string; income: number; expenses: number }[];
}) {
  const maxVal = Math.max(...data.map(d => Math.max(d.income, d.expenses)), 1);
  const BAR_HEIGHT = 80;

  return (
    <View style={styles.chartContainer}>
      <View style={styles.chartBars}>
        {data.map((d, i) => (
          <View key={i} style={styles.chartBar}>
            <View style={styles.chartBarPair}>
              <View style={[
                styles.chartBarItem,
                { height: (d.income / maxVal) * BAR_HEIGHT, backgroundColor: Colors.success },
              ]} />
              <View style={[
                styles.chartBarItem,
                { height: (d.expenses / maxVal) * BAR_HEIGHT, backgroundColor: Colors.danger },
              ]} />
            </View>
            <Text style={styles.chartBarLabel}>{d.label}</Text>
          </View>
        ))}
      </View>
      <View style={styles.chartLegend}>
        <View style={styles.chartLegendItem}>
          <View style={[styles.chartLegendDot, { backgroundColor: Colors.success }]} />
          <Text style={styles.chartLegendText}>Receitas</Text>
        </View>
        <View style={styles.chartLegendItem}>
          <View style={[styles.chartLegendDot, { backgroundColor: Colors.danger }]} />
          <Text style={styles.chartLegendText}>Despesas</Text>
        </View>
      </View>
    </View>
  );
}

// ========================
// TELA PRINCIPAL
// ========================
export default function FinancialDashboardScreen({ navigation }: any) {
  const [summary, setSummary] = useState<FinancialSummary | null>(null);
  const [monthlyData, setMonthlyData] = useState<any[]>([]);
  const [overdueReceivables, setOverdueReceivables] = useState<any[]>([]);
  const [upcomingPayables, setUpcomingPayables] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState<'month' | 'year'>('month');

  const currentMonth = new Date();

  useEffect(() => { loadData(); }, [selectedPeriod]);

  const loadData = async () => {
    setRefreshing(true);
    await updateOverdueStatuses();

    const start = selectedPeriod === 'month'
      ? startOfMonth(currentMonth)
      : new Date(currentMonth.getFullYear(), 0, 1);
    const end = selectedPeriod === 'month'
      ? endOfMonth(currentMonth)
      : new Date(currentMonth.getFullYear(), 11, 31);

    const [{ summary: s }, overdue, upcoming, dre] = await Promise.all([
      getCashFlow(start, end),
      getReceivables({ status: 'overdue' }),
      getPayables({ status: 'pending' }),
      getDRE(currentMonth.getFullYear()),
    ]);

    setSummary(s);
    setOverdueReceivables(overdue.slice(0, 5));
    setUpcomingPayables(upcoming.slice(0, 5));
    setMonthlyData(dre.monthlyComparison);
    setRefreshing(false);
  };

  const handleGenerateReport = async () => {
    const dre = await getDRE(
      currentMonth.getFullYear(),
      selectedPeriod === 'month' ? currentMonth.getMonth() + 1 : undefined
    );
    const pdf = await generateFinancialReportPDF(dre);
    printFinancialReport(pdf);
  };

  const fmt = (v: number) => `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
  const period = selectedPeriod === 'month'
    ? format(currentMonth, "MMMM 'de' yyyy", { locale: ptBR })
    : String(currentMonth.getFullYear());

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadData} tintColor={Colors.primary} />}
    >
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>💰 Financeiro</Text>
          <Text style={styles.headerSub} numberOfLines={1}>{period}</Text>
        </View>
        <View style={styles.periodToggle}>
          {(['month', 'year'] as const).map(p => (
            <TouchableOpacity
              key={p}
              style={[styles.periodBtn, selectedPeriod === p && styles.periodBtnActive]}
              onPress={() => setSelectedPeriod(p)}
            >
              <Text style={[styles.periodBtnText, selectedPeriod === p && styles.periodBtnTextActive]}>
                {p === 'month' ? 'Mês' : 'Ano'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* KPIs principais */}
      {summary && (
        <View style={styles.kpiGrid}>
          <KPICard
            label="Receita" value={fmt(summary.totalIncome)}
            color={Colors.success} emoji="📈"
          />
          <KPICard
            label="Despesas" value={fmt(summary.totalExpenses)}
            color={Colors.danger} emoji="📉"
          />
          <KPICard
            label="Resultado" value={fmt(summary.netResult)}
            color={summary.netResult >= 0 ? Colors.primary : Colors.danger}
            emoji={summary.netResult >= 0 ? '✅' : '⚠️'}
            sub={summary.totalIncome > 0
              ? `Margem: ${((summary.netResult / summary.totalIncome) * 100).toFixed(1)}%`
              : undefined}
          />
          <KPICard
            label="A Receber" value={fmt(summary.pendingReceivables)}
            color={Colors.accent} emoji="⏳"
            onPress={() => navigation.navigate('Receivables')}
          />
          <KPICard
            label="Vencido" value={fmt(summary.overdueReceivables)}
            color={Colors.danger} emoji="🚨"
            onPress={() => navigation.navigate('Receivables', { filterStatus: 'overdue' })}
          />
          <KPICard
            label="A Pagar" value={fmt(summary.pendingPayables)}
            color={Colors.warning} emoji="💳"
            onPress={() => navigation.navigate('Payables')}
          />
        </View>
      )}

      {/* Gráfico mensal */}
      {monthlyData.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>📊 Evolução do Ano</Text>
          <View style={styles.card}>
            <MiniBarChart data={monthlyData} />
          </View>
        </View>
      )}

      {/* Atalhos */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Ações Rápidas</Text>
        <View style={styles.actionsGrid}>
          {[
            { label: 'Contas a Receber', icon: '📥', screen: 'Receivables', color: Colors.success },
            { label: 'Contas a Pagar', icon: '📤', screen: 'Payables', color: Colors.danger },
            { label: 'Fluxo de Caixa', icon: '💹', screen: 'CashFlow', color: Colors.accent },
            { label: 'DRE', icon: '📋', screen: 'DRE', color: Colors.primary },
            { label: 'Novo Recebimento', icon: '＋💰', screen: 'NewReceivable', color: Colors.success },
            { label: 'Nova Despesa', icon: '＋💳', screen: 'NewPayable', color: Colors.warning },
          ].map(a => (
            <TouchableOpacity
              key={a.screen}
              style={[styles.actionBtn, { borderLeftColor: a.color }]}
              onPress={() => navigation.navigate(a.screen)}
            >
              <Text style={styles.actionIcon}>{a.icon}</Text>
              <Text style={styles.actionLabel}>{a.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Vencidos — Receber */}
      {overdueReceivables.length > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: Colors.danger }]}>🚨 Recebimentos Vencidos</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Receivables', { filterStatus: 'overdue' })}>
              <Text style={styles.seeAll}>Ver todos →</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.card}>
            {overdueReceivables.map((r, i) => (
              <View key={r.id} style={[styles.alertRow, i > 0 && styles.alertRowBorder]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.alertName}>{r.patient?.full_name || r.description}</Text>
                  <Text style={styles.alertDate}>
                    Venceu em {r.due_date ? format(new Date(r.due_date), 'dd/MM/yyyy') : '—'}
                  </Text>
                </View>
                <Text style={[styles.alertValue, { color: Colors.danger }]}>
                  R$ {(r.total_amount - r.paid_amount).toFixed(2)}
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Próximas despesas */}
      {upcomingPayables.length > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>⏰ Próximas Despesas</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Payables')}>
              <Text style={styles.seeAll}>Ver todas →</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.card}>
            {upcomingPayables.map((p, i) => (
              <View key={p.id} style={[styles.alertRow, i > 0 && styles.alertRowBorder]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.alertName}>{p.description}</Text>
                  <Text style={styles.alertDate}>
                    {p.due_date
                      ? `Vence em ${format(new Date(p.due_date), 'dd/MM/yyyy')}`
                      : 'Sem vencimento'}
                    {p.is_recurring ? ' · 🔁 Recorrente' : ''}
                  </Text>
                </View>
                <Text style={[styles.alertValue, { color: Colors.warning }]}>
                  R$ {p.amount.toFixed(2)}
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Relatório */}
      <View style={styles.section}>
        <TouchableOpacity style={styles.reportBtn} onPress={handleGenerateReport}>
          <Text style={styles.reportBtnIcon}>🖨️</Text>
          <Text style={styles.reportBtnText}>Gerar Relatório Financeiro (PDF)</Text>
        </TouchableOpacity>
      </View>

    </ScrollView>
  );
}

const COLS = 3;
const KPI_W = (width - Spacing.base * 2 - Spacing.sm * (COLS - 1)) / COLS;
const ACTION_W = (width - Spacing.base * 2 - Spacing.sm) / 2;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.base, paddingTop: Spacing.lg, paddingBottom: Spacing.xl,
  },
  headerTitle: { fontSize: Typography.xl, fontWeight: Typography.heavy, color: Colors.white },
  headerSub: { fontSize: Typography.sm, color: 'rgba(255,255,255,0.65)', marginTop: 2, textTransform: 'capitalize' },
  periodToggle: {
    flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: Radius.full, padding: 3,
  },
  periodBtn: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs, borderRadius: Radius.full },
  periodBtnActive: { backgroundColor: Colors.white },
  periodBtnText: { color: 'rgba(255,255,255,0.75)', fontSize: Typography.xs, fontWeight: Typography.semibold },
  periodBtnTextActive: { color: Colors.primary },

  kpiGrid: {
    flexDirection: 'row', flexWrap: 'wrap',
    padding: Spacing.base, gap: Spacing.sm,
    marginTop: -Spacing.md,
  },
  kpiCard: {
    width: KPI_W, backgroundColor: Colors.white,
    borderRadius: Radius.md, padding: Spacing.sm,
    borderTopWidth: 3, ...Shadows.sm,
    alignItems: 'center',
  },
  kpiEmoji: { fontSize: 22, marginBottom: 4 },
  kpiValue: { fontSize: Typography.sm, fontWeight: Typography.heavy, textAlign: 'center' },
  kpiLabel: { fontSize: 10, color: Colors.textSecondary, marginTop: 2, textAlign: 'center' },
  kpiSub: { fontSize: 9, color: Colors.textMuted, marginTop: 2, textAlign: 'center' },

  section: { marginHorizontal: Spacing.base, marginBottom: Spacing.lg },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.sm },
  sectionTitle: {
    fontSize: Typography.base, fontWeight: Typography.bold,
    color: Colors.textPrimary, marginBottom: Spacing.sm,
  },
  seeAll: { color: Colors.primaryLight, fontSize: Typography.xs, fontWeight: Typography.medium },

  card: {
    backgroundColor: Colors.white, borderRadius: Radius.lg,
    overflow: 'hidden', ...Shadows.sm,
  },

  // Gráfico
  chartContainer: { padding: Spacing.md },
  chartBars: { flexDirection: 'row', alignItems: 'flex-end', height: 100, gap: 4 },
  chartBar: { flex: 1, alignItems: 'center' },
  chartBarPair: { flexDirection: 'row', gap: 2, alignItems: 'flex-end' },
  chartBarItem: { width: 10, borderRadius: 2, minHeight: 2 },
  chartBarLabel: { fontSize: 9, color: Colors.textMuted, marginTop: 4, textTransform: 'capitalize' },
  chartLegend: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.lg, marginTop: Spacing.sm },
  chartLegendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  chartLegendDot: { width: 8, height: 8, borderRadius: 4 },
  chartLegendText: { fontSize: 11, color: Colors.textSecondary },

  // Ações
  actionsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  actionBtn: {
    width: ACTION_W, backgroundColor: Colors.white,
    borderRadius: Radius.md, padding: Spacing.md,
    borderLeftWidth: 4, ...Shadows.sm,
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
  },
  actionIcon: { fontSize: 22 },
  actionLabel: { fontSize: Typography.xs, fontWeight: Typography.semibold, color: Colors.textPrimary, flex: 1 },

  // Alertas
  alertRow: { flexDirection: 'row', alignItems: 'center', padding: Spacing.md, gap: Spacing.sm },
  alertRowBorder: { borderTopWidth: 1, borderTopColor: Colors.divider },
  alertName: { fontSize: Typography.sm, fontWeight: Typography.semibold, color: Colors.textPrimary },
  alertDate: { fontSize: Typography.xs, color: Colors.textSecondary, marginTop: 2 },
  alertValue: { fontSize: Typography.sm, fontWeight: Typography.heavy },

  // Relatório
  reportBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: Spacing.sm, backgroundColor: Colors.primary,
    borderRadius: Radius.lg, padding: Spacing.lg, ...Shadows.md,
  },
  reportBtnIcon: { fontSize: 22 },
  reportBtnText: { color: Colors.white, fontWeight: Typography.bold, fontSize: Typography.base },
});
