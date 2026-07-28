// src/screens/reports/ReportsScreen.tsx
// Relatórios gerenciais — clínico, financeiro, marketing e produção

import React, { useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  Alert, ActivityIndicator, Modal,
} from 'react-native';
import { format, startOfMonth, endOfMonth, subMonths, startOfYear, endOfYear } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  getClinicalReport, getMarketingReport,
  generateClinicalReportPDF, printReport, shareReport,
} from '../../services/reportsService';
import { getDRE, generateFinancialReportPDF } from '../../services/financialService';
import { Colors, Typography, Spacing, Radius, Shadows } from '../../theme';
import { ScreenHeader, Card, Button } from '../../components/UI';

// ========================
// SELETOR DE PERÍODO
// ========================
function PeriodSelector({
  selected, onSelect,
}: {
  selected: string;
  onSelect: (key: string, start: Date, end: Date) => void;
}) {
  const now = new Date();
  const options = [
    { key: 'this_month', label: 'Este mês', start: startOfMonth(now), end: endOfMonth(now) },
    { key: 'last_month', label: 'Mês passado', start: startOfMonth(subMonths(now, 1)), end: endOfMonth(subMonths(now, 1)) },
    { key: 'last_3', label: 'Últimos 3 meses', start: startOfMonth(subMonths(now, 2)), end: endOfMonth(now) },
    { key: 'last_6', label: 'Últimos 6 meses', start: startOfMonth(subMonths(now, 5)), end: endOfMonth(now) },
    { key: 'this_year', label: 'Este ano', start: startOfYear(now), end: endOfYear(now) },
  ];

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.periodRow}>
      {options.map(opt => (
        <TouchableOpacity
          key={opt.key}
          style={[styles.periodChip, selected === opt.key && styles.periodChipActive]}
          onPress={() => onSelect(opt.key, opt.start, opt.end)}
        >
          <Text style={[styles.periodChipText, selected === opt.key && styles.periodChipTextActive]}>
            {opt.label}
          </Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

// ========================
// CARD DE MÉTRICA
// ========================
function MetricRow({ label, value, color, emoji }: {
  label: string; value: string; color?: string; emoji: string;
}) {
  return (
    <View style={styles.metricRow}>
      <Text style={styles.metricEmoji}>{emoji}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={[styles.metricValue, color ? { color } : {}]}>{value}</Text>
    </View>
  );
}

// ========================
// TELA PRINCIPAL
// ========================
export default function ReportsScreen({ navigation }: any) {
  const [activeReport, setActiveReport] = useState<'clinical' | 'financial' | 'marketing'>('clinical');
  const [periodKey, setPeriodKey] = useState('this_month');
  const [startDate, setStartDate] = useState(startOfMonth(new Date()));
  const [endDate, setEndDate] = useState(endOfMonth(new Date()));
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<any>(null);
  const [generatingPDF, setGeneratingPDF] = useState(false);

  const handlePeriodSelect = (key: string, start: Date, end: Date) => {
    setPeriodKey(key);
    setStartDate(start);
    setEndDate(end);
    setData(null);
  };

  const handleGenerate = async () => {
    setLoading(true);
    setData(null);
    try {
      if (activeReport === 'clinical') {
        const report = await getClinicalReport(startDate, endDate);
        setData(report);
      } else if (activeReport === 'financial') {
        const dre = await getDRE(startDate.getFullYear(),
          periodKey === 'this_month' || periodKey === 'last_month'
            ? startDate.getMonth() + 1
            : undefined
        );
        setData(dre);
      } else {
        const report = await getMarketingReport();
        setData(report);
      }
    } catch (e: any) {
      Alert.alert('Erro ao gerar relatório', e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleExportPDF = async () => {
    if (!data) return;
    setGeneratingPDF(true);
    try {
      let pdf: string;
      if (activeReport === 'clinical') {
        pdf = await generateClinicalReportPDF(data);
      } else {
        pdf = await generateFinancialReportPDF(data);
      }
      Alert.alert('Relatório gerado!', 'O que deseja fazer?', [
        { text: '🖨️ Imprimir', onPress: () => printReport(pdf) },
        { text: '📤 Compartilhar', onPress: () => shareReport(pdf, 'Relatório') },
        { text: 'Fechar', style: 'cancel' },
      ]);
    } catch {
      Alert.alert('Erro', 'Não foi possível gerar o PDF');
    } finally {
      setGeneratingPDF(false);
    }
  };

  const REPORT_TYPES = [
    { key: 'clinical', label: '🏥 Clínico', desc: 'Consultas, faltas, procedimentos' },
    { key: 'financial', label: '💰 Financeiro', desc: 'DRE, receitas, despesas' },
    { key: 'marketing', label: '📊 Marketing', desc: 'Pacientes, origens, conversão' },
  ];

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Relatórios"
        subtitle="Gerenciais e operacionais"
        onBack={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={styles.content}>

        {/* Tipo de relatório */}
        <View style={styles.reportTypes}>
          {REPORT_TYPES.map(rt => (
            <TouchableOpacity
              key={rt.key}
              style={[styles.reportTypeBtn, activeReport === rt.key && styles.reportTypeBtnActive]}
              onPress={() => { setActiveReport(rt.key as any); setData(null); }}
            >
              <Text style={styles.reportTypeLabel}>{rt.label}</Text>
              <Text style={[styles.reportTypeDesc, activeReport === rt.key && { color: 'rgba(255,255,255,0.75)' }]}>
                {rt.desc}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Seletor de período */}
        <Text style={styles.sectionTitle}>Período</Text>
        <PeriodSelector selected={periodKey} onSelect={handlePeriodSelect} />
        <Text style={styles.periodLabel}>
          {format(startDate, "dd/MM/yyyy")} a {format(endDate, "dd/MM/yyyy")}
        </Text>

        {/* Botão gerar */}
        <Button
          label={loading ? 'Gerando...' : '📊 Gerar Relatório'}
          onPress={handleGenerate}
          loading={loading}
          fullWidth size="lg"
        />

        {/* RESULTADOS — CLÍNICO */}
        {data && activeReport === 'clinical' && (
          <View style={styles.results}>
            <Text style={styles.resultsTitle}>📊 Relatório Clínico — {data.period}</Text>

            <Card style={styles.card}>
              <Text style={styles.cardTitle}>Consultas</Text>
              <MetricRow emoji="📅" label="Total agendadas" value={String(data.totalAppointments)} />
              <MetricRow emoji="✅" label="Realizadas" value={String(data.doneAppointments)} color={Colors.success} />
              <MetricRow emoji="❌" label="Faltas" value={String(data.missedAppointments)} color={Colors.danger} />
              <MetricRow emoji="🚫" label="Canceladas" value={String(data.cancelledAppointments)} color={Colors.textMuted} />
              <MetricRow emoji="📈" label="Taxa de comparecimento" value={`${data.attendanceRate}%`} color={Colors.primary} />
              <MetricRow emoji="👤" label="Novos pacientes" value={String(data.newPatients)} color={Colors.accent} />
            </Card>

            {Object.keys(data.byDentist).length > 0 && (
              <Card style={styles.card}>
                <Text style={styles.cardTitle}>👨‍⚕️ Produção por Dentista</Text>
                {Object.entries(data.byDentist).map(([id, d]: any) => (
                  <View key={id} style={styles.dentistRow}>
                    <Text style={styles.dentistName}>{d.name}</Text>
                    <View style={styles.dentistStats}>
                      <Text style={styles.dentistStat}>{d.done} ✅</Text>
                      <Text style={[styles.dentistStat, { color: Colors.danger }]}>{d.missed} ❌</Text>
                      <Text style={[styles.dentistStat, { color: Colors.primary, fontWeight: Typography.bold }]}>
                        {d.total > 0 ? ((d.done / d.total) * 100).toFixed(0) : 0}%
                      </Text>
                    </View>
                  </View>
                ))}
              </Card>
            )}

            {data.topProcedures.length > 0 && (
              <Card style={styles.card}>
                <Text style={styles.cardTitle}>🦷 Top Procedimentos</Text>
                {data.topProcedures.slice(0, 8).map(([name, count]: any, i: number) => (
                  <View key={i} style={styles.procRow}>
                    <Text style={styles.procRank}>#{i + 1}</Text>
                    <Text style={styles.procName}>{name}</Text>
                    <View style={styles.procBarContainer}>
                      <View style={[styles.procBar, {
                        width: `${(count / data.topProcedures[0][1]) * 100}%` as any,
                        backgroundColor: Colors.primary,
                      }]} />
                    </View>
                    <Text style={styles.procCount}>{count}x</Text>
                  </View>
                ))}
              </Card>
            )}
          </View>
        )}

        {/* RESULTADOS — FINANCEIRO */}
        {data && activeReport === 'financial' && (
          <View style={styles.results}>
            <Text style={styles.resultsTitle}>💰 DRE — {data.period}</Text>

            <Card style={styles.card}>
              <Text style={styles.cardTitle}>Resultado do Período</Text>
              <MetricRow emoji="📈" label="Receita bruta" value={`R$ ${data.grossRevenue.toFixed(2)}`} color={Colors.success} />
              <MetricRow emoji="📉" label="Total de despesas" value={`R$ ${data.totalExpenses.toFixed(2)}`} color={Colors.danger} />
              <View style={styles.divider} />
              <MetricRow
                emoji={data.netResult >= 0 ? '✅' : '⚠️'}
                label="Resultado líquido"
                value={`R$ ${data.netResult.toFixed(2)}`}
                color={data.netResult >= 0 ? Colors.primary : Colors.danger}
              />
              <MetricRow emoji="📊" label="Margem líquida" value={`${data.margin.toFixed(1)}%`}
                color={data.margin >= 30 ? Colors.success : data.margin >= 10 ? Colors.warning : Colors.danger}
              />
            </Card>

            {Object.keys(data.byCategory || {}).length > 0 && (
              <Card style={styles.card}>
                <Text style={styles.cardTitle}>📊 Despesas por Categoria</Text>
                {Object.entries(data.byCategory)
                  .sort((a: any, b: any) => b[1] - a[1])
                  .map(([cat, val]: any) => (
                    <MetricRow key={cat} emoji="💳" label={cat} value={`R$ ${val.toFixed(2)}`} color={Colors.danger} />
                  ))}
              </Card>
            )}

            {data.monthlyComparison?.length > 0 && (
              <Card style={styles.card}>
                <Text style={styles.cardTitle}>📅 Evolução Mensal</Text>
                {data.monthlyComparison.map((m: any, i: number) => (
                  <View key={i} style={styles.monthRow}>
                    <Text style={styles.monthLabel}>{m.month}</Text>
                    <Text style={[styles.monthIncome, { color: Colors.success }]}>R$ {m.income.toFixed(0)}</Text>
                    <Text style={[styles.monthExpense, { color: Colors.danger }]}>R$ {m.expenses.toFixed(0)}</Text>
                    <Text style={[styles.monthNet, { color: m.net >= 0 ? Colors.primary : Colors.danger }]}>
                      {m.net >= 0 ? '+' : ''}R$ {m.net.toFixed(0)}
                    </Text>
                  </View>
                ))}
              </Card>
            )}
          </View>
        )}

        {/* RESULTADOS — MARKETING */}
        {data && activeReport === 'marketing' && (
          <View style={styles.results}>
            <Text style={styles.resultsTitle}>📊 Relatório de Marketing</Text>

            <Card style={styles.card}>
              <Text style={styles.cardTitle}>Pacientes</Text>
              <MetricRow emoji="👥" label="Total de pacientes" value={String(data.totalPatients)} />
              <MetricRow emoji="🆕" label="Novos este mês" value={String(data.newPatientsThisMonth)} color={Colors.success} />
              <MetricRow emoji="😴" label="Inativos (+6 meses)" value={String(data.inactivePatients)} color={Colors.warning} />
            </Card>

            <Card style={styles.card}>
              <Text style={styles.cardTitle}>Orçamentos</Text>
              <MetricRow emoji="📋" label="Total de orçamentos" value={String(data.totalBudgets)} />
              <MetricRow emoji="✅" label="Aprovados" value={String(data.approvedBudgets)} color={Colors.success} />
              <MetricRow emoji="📈" label="Taxa de conversão" value={`${data.budgetConversionRate}%`} color={Colors.primary} />
              <MetricRow emoji="💰" label="Ticket médio" value={`R$ ${data.avgBudgetValue.toFixed(2)}`} color={Colors.accent} />
            </Card>

            {Object.keys(data.bySource || {}).length > 0 && (
              <Card style={styles.card}>
                <Text style={styles.cardTitle}>💡 Como nos Conheceram</Text>
                {Object.entries(data.bySource)
                  .sort((a: any, b: any) => b[1] - a[1])
                  .map(([src, count]: any) => (
                    <View key={src} style={styles.sourceRow}>
                      <Text style={styles.sourceName}>{src}</Text>
                      <View style={styles.sourceBarContainer}>
                        <View style={[styles.sourceBar, {
                          width: `${(count / data.totalPatients) * 100}%` as any,
                        }]} />
                      </View>
                      <Text style={styles.sourceCount}>{count}</Text>
                    </View>
                  ))}
              </Card>
            )}
          </View>
        )}

        {/* Botão exportar PDF */}
        {data && (
          <View style={{ marginTop: Spacing.md }}>
            <Button
              label={generatingPDF ? 'Gerando PDF...' : '🖨️ Exportar como PDF'}
              onPress={handleExportPDF}
              loading={generatingPDF}
              variant="secondary" fullWidth size="lg"
            />
          </View>
        )}

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.base, paddingBottom: Spacing.xxxl * 2 },

  reportTypes: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.lg },
  reportTypeBtn: {
    flex: 1, backgroundColor: Colors.white, borderRadius: Radius.md,
    padding: Spacing.md, alignItems: 'center',
    borderWidth: 1.5, borderColor: Colors.border, ...Shadows.sm,
  },
  reportTypeBtnActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  reportTypeLabel: { fontSize: Typography.sm, fontWeight: Typography.bold, color: Colors.textPrimary },
  reportTypeDesc: { fontSize: 10, color: Colors.textMuted, textAlign: 'center', marginTop: 4 },

  periodRow: { marginBottom: Spacing.sm },
  periodChip: {
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs,
    borderRadius: Radius.full, borderWidth: 1.5,
    borderColor: Colors.border, backgroundColor: Colors.white, marginRight: Spacing.xs,
  },
  periodChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  periodChipText: { fontSize: Typography.xs, fontWeight: Typography.semibold, color: Colors.textSecondary },
  periodChipTextActive: { color: Colors.white },
  periodLabel: {
    fontSize: Typography.xs, color: Colors.textMuted,
    textAlign: 'center', marginBottom: Spacing.md, fontStyle: 'italic',
  },

  sectionTitle: {
    fontSize: Typography.sm, fontWeight: Typography.bold,
    color: Colors.textSecondary, marginBottom: Spacing.sm,
    textTransform: 'uppercase', letterSpacing: 0.5,
  },

  results: { marginTop: Spacing.lg },
  resultsTitle: {
    fontSize: Typography.lg, fontWeight: Typography.heavy,
    color: Colors.textPrimary, marginBottom: Spacing.md,
  },

  card: { marginBottom: Spacing.md },
  cardTitle: {
    fontSize: Typography.base, fontWeight: Typography.bold,
    color: Colors.primary, marginBottom: Spacing.md,
    paddingBottom: Spacing.sm,
    borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  divider: { height: 1, backgroundColor: Colors.divider, marginVertical: Spacing.sm },

  metricRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  metricEmoji: { fontSize: 18, width: 30 },
  metricLabel: { flex: 1, fontSize: Typography.sm, color: Colors.textSecondary },
  metricValue: { fontSize: Typography.sm, fontWeight: Typography.bold, color: Colors.textPrimary },

  dentistRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: Spacing.sm, borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  dentistName: { fontSize: Typography.sm, color: Colors.textPrimary, flex: 1 },
  dentistStats: { flexDirection: 'row', gap: Spacing.md },
  dentistStat: { fontSize: Typography.sm, color: Colors.textSecondary, minWidth: 40, textAlign: 'right' },

  procRow: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  procRank: { fontSize: Typography.xs, color: Colors.textMuted, width: 24 },
  procName: { fontSize: Typography.xs, color: Colors.textPrimary, flex: 1 },
  procBarContainer: { width: 80, height: 8, backgroundColor: Colors.divider, borderRadius: Radius.full, overflow: 'hidden' },
  procBar: { height: '100%', borderRadius: Radius.full },
  procCount: { fontSize: Typography.xs, fontWeight: Typography.bold, color: Colors.primary, width: 28, textAlign: 'right' },

  monthRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: Spacing.xs,
    borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  monthLabel: { width: 40, fontSize: Typography.xs, color: Colors.textSecondary, textTransform: 'capitalize' },
  monthIncome: { flex: 1, fontSize: Typography.xs, fontWeight: Typography.medium, textAlign: 'right' },
  monthExpense: { flex: 1, fontSize: Typography.xs, fontWeight: Typography.medium, textAlign: 'right' },
  monthNet: { flex: 1, fontSize: Typography.xs, fontWeight: Typography.bold, textAlign: 'right' },

  sourceRow: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    paddingVertical: Spacing.sm, borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  sourceName: { fontSize: Typography.xs, color: Colors.textPrimary, width: 110 },
  sourceBarContainer: { flex: 1, height: 8, backgroundColor: Colors.divider, borderRadius: Radius.full, overflow: 'hidden' },
  sourceBar: { height: '100%', backgroundColor: Colors.accent, borderRadius: Radius.full },
  sourceCount: { fontSize: Typography.xs, fontWeight: Typography.bold, color: Colors.accent, width: 28, textAlign: 'right' },
});
