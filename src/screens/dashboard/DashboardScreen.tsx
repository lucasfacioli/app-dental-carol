// src/screens/dashboard/DashboardScreen.tsx
// Tela principal — resumo do dia, alertas e atalhos rápidos

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  Dimensions,
  Image,
} from 'react-native';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { supabase } from '../../services/supabase';
import { useAuthStore } from '../../services/authStore';
import { Colors, Typography, Spacing, Radius, Shadows } from '../../theme';

const logo = require('../../../assets/logo.png');

const { width } = Dimensions.get('window');

// ========================
// COMPONENTES INTERNOS
// ========================

function StatCard({
  label,
  value,
  color,
  emoji,
  onPress,
}: {
  label: string;
  value: string | number;
  color: string;
  emoji: string;
  onPress?: () => void;
}) {
  return (
    <TouchableOpacity
      style={[styles.statCard, { borderLeftColor: color }]}
      onPress={onPress}
      activeOpacity={onPress ? 0.8 : 1}
    >
      <Text style={styles.statEmoji}>{emoji}</Text>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

function QuickActionBtn({
  emoji,
  label,
  color,
  onPress,
}: {
  emoji: string;
  label: string;
  color: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={[styles.quickAction, { backgroundColor: color }]}
      onPress={onPress}
      activeOpacity={0.85}
    >
      <Text style={styles.quickEmoji}>{emoji}</Text>
      <Text style={styles.quickLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

function AppointmentRow({
  time,
  name,
  procedure,
  status,
}: {
  time: string;
  name: string;
  procedure: string;
  status: string;
}) {
  const statusColors: Record<string, string> = {
    scheduled: Colors.statusScheduled,
    confirmed: Colors.statusConfirmed,
    in_progress: Colors.statusInProgress,
    done: Colors.statusDone,
    missed: Colors.statusMissed,
    cancelled: Colors.statusCancelled,
  };
  const statusLabels: Record<string, string> = {
    scheduled: 'Agendado',
    confirmed: 'Confirmado',
    in_progress: 'Em atendimento',
    done: 'Concluído',
    missed: 'Faltou',
    cancelled: 'Cancelado',
  };

  return (
    <View style={styles.appointmentRow}>
      <View style={[styles.statusDot, { backgroundColor: statusColors[status] || Colors.textMuted }]} />
      <View style={styles.appointmentTime}>
        <Text style={styles.timeText}>{time}</Text>
      </View>
      <View style={styles.appointmentInfo}>
        <Text style={styles.appointmentName}>{name}</Text>
        <Text style={styles.appointmentProcedure}>{procedure}</Text>
      </View>
      <View style={[styles.statusBadge, { backgroundColor: statusColors[status] + '20' }]}>
        <Text style={[styles.statusText, { color: statusColors[status] }]}>
          {statusLabels[status] || status}
        </Text>
      </View>
    </View>
  );
}

// ========================
// TELA PRINCIPAL
// ========================

export default function DashboardScreen({ navigation }: any) {
  const { user } = useAuthStore();
  const [refreshing, setRefreshing] = useState(false);
  const [stats, setStats] = useState({
    todayAppointments: 0,
    confirmed: 0,
    done: 0,
    missed: 0,
    todayRevenue: 0,
    monthRevenue: 0,
    lowStock: 0,
    pendingBills: 0,
  });
  const [todayAppointments, setTodayAppointments] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<string[]>([]);

  const today = new Date();
  const todayStart = new Date(today.setHours(0, 0, 0, 0)).toISOString();
  const todayEnd = new Date(today.setHours(23, 59, 59, 999)).toISOString();

  useEffect(() => {
    loadDashboard();
  }, []);

  const loadDashboard = async () => {
    setRefreshing(true);
    await Promise.all([loadStats(), loadTodayAppointments(), loadAlerts()]);
    setRefreshing(false);
  };

  const loadStats = async () => {
    try {
      // Consultas de hoje
      const { data: appts } = await supabase
        .from('appointments')
        .select('status')
        .gte('start_time', todayStart)
        .lte('start_time', todayEnd);

      const confirmed = appts?.filter(a => a.status === 'confirmed').length || 0;
      const done = appts?.filter(a => a.status === 'done').length || 0;
      const missed = appts?.filter(a => a.status === 'missed').length || 0;

      // Receita do dia
      const { data: revenue } = await supabase
        .from('financial_receivables')
        .select('paid_amount')
        .gte('paid_at', todayStart)
        .lte('paid_at', todayEnd);

      const todayRevenue = revenue?.reduce((s, r) => s + (r.paid_amount || 0), 0) || 0;

      // Estoque baixo
      const { data: lowStock } = await supabase
        .from('inventory')
        .select('id')
        .filter('quantity', 'lte', 'min_quantity');

      // Contas a pagar vencendo
      const threeDays = new Date();
      threeDays.setDate(threeDays.getDate() + 3);
      const { data: bills } = await supabase
        .from('financial_payables')
        .select('id')
        .eq('status', 'pending')
        .lte('due_date', threeDays.toISOString().split('T')[0]);

      setStats({
        todayAppointments: appts?.length || 0,
        confirmed,
        done,
        missed,
        todayRevenue,
        monthRevenue: 0, // calculado separadamente se necessário
        lowStock: lowStock?.length || 0,
        pendingBills: bills?.length || 0,
      });
    } catch (e) {
      console.error('Erro ao carregar stats:', e);
    }
  };

  const loadTodayAppointments = async () => {
    const { data } = await supabase
      .from('appointments')
      .select(`
        id, start_time, status, procedure_name,
        patient:patients(full_name)
      `)
      .gte('start_time', todayStart)
      .lte('start_time', todayEnd)
      .order('start_time');

    setTodayAppointments(data || []);
  };

  const loadAlerts = async () => {
    const newAlerts: string[] = [];
    if (stats.lowStock > 0) newAlerts.push(`⚠️ ${stats.lowStock} item(ns) com estoque baixo`);
    if (stats.pendingBills > 0) newAlerts.push(`💳 ${stats.pendingBills} conta(s) vencendo em breve`);
    setAlerts(newAlerts);
  };

  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Bom dia';
    if (h < 18) return 'Boa tarde';
    return 'Boa noite';
  };

  const dateStr = format(new Date(), "EEEE, dd 'de' MMMM 'de' yyyy", { locale: ptBR });

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadDashboard} tintColor={Colors.primary} />}
    >
      {/* Header de boas-vindas */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>{greeting()}, {user?.full_name?.split(' ')[0]}</Text>
          <Text style={styles.dateText}>{dateStr}</Text>
        </View>
        <View style={styles.headerLogoBox}>
          <Image source={logo} style={styles.headerLogo} resizeMode="contain" />
        </View>
      </View>
      <View style={styles.accentBar} />

      {/* Alertas */}
      {alerts.length > 0 && (
        <View style={styles.alertsContainer}>
          {alerts.map((alert, i) => (
            <View key={i} style={styles.alertRow}>
              <Text style={styles.alertText}>{alert}</Text>
            </View>
          ))}
        </View>
      )}

      {/* Cards de estatísticas */}
      <Text style={styles.sectionTitle}>Hoje</Text>
      <View style={styles.statsGrid}>
        <StatCard label="Consultas" value={stats.todayAppointments} color={Colors.primary} emoji="📅" />
        <StatCard label="Confirmadas" value={stats.confirmed} color={Colors.success} emoji="✅" />
        <StatCard label="Concluídas" value={stats.done} color={Colors.accent} emoji="🏁" />
        <StatCard label="Faltas" value={stats.missed} color={Colors.danger} emoji="❌" />
      </View>

      {/* Receita */}
      <View style={styles.revenueCard}>
        <View>
          <Text style={styles.revenueLabel}>Receita do dia</Text>
          <Text style={styles.revenueValue}>
            R$ {stats.todayRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
          </Text>
        </View>
        <View style={styles.revenueDivider} />
        <View>
          <Text style={styles.revenueLabel}>Mês atual</Text>
          <Text style={styles.revenueValue}>
            R$ {stats.monthRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
          </Text>
        </View>
      </View>

      {/* Ações rápidas */}
      <Text style={styles.sectionTitle}>Ações rápidas</Text>
      <View style={styles.quickActionsGrid}>
        <QuickActionBtn emoji="📅" label="Nova consulta" color={Colors.primary} onPress={() => navigation?.navigate('NewAppointment')} />
        <QuickActionBtn emoji="👤" label="Novo paciente" color={Colors.accent} onPress={() => navigation?.navigate('NewPatient')} />
        <QuickActionBtn emoji="💊" label="Emitir receita" color={Colors.success} onPress={() => navigation?.navigate('NewPrescription')} />
        <QuickActionBtn emoji="💰" label="Orçamento" color={Colors.warning} onPress={() => navigation?.navigate('NewBudget')} />
        <QuickActionBtn emoji="🔍" label="Buscar paciente" color="#8E44AD" onPress={() => navigation?.navigate('Patients')} />
        <QuickActionBtn emoji="📊" label="Relatórios" color="#16A085" onPress={() => navigation?.navigate('Reports')} />
      </View>

      {/* Agenda do dia */}
      <View style={styles.agendaSection}>
        <View style={styles.agendaHeader}>
          <Text style={styles.sectionTitle}>Agenda de hoje</Text>
          <TouchableOpacity onPress={() => navigation?.navigate('Schedule')}>
            <Text style={styles.seeAll}>Ver completa →</Text>
          </TouchableOpacity>
        </View>

        {todayAppointments.length === 0 ? (
          <View style={styles.emptyAgenda}>
            <Text style={styles.emptyEmoji}>📭</Text>
            <Text style={styles.emptyText}>Nenhuma consulta agendada para hoje</Text>
          </View>
        ) : (
          <View style={styles.appointmentsList}>
            {todayAppointments.slice(0, 8).map((appt) => (
              <AppointmentRow
                key={appt.id}
                time={format(new Date(appt.start_time), 'HH:mm')}
                name={appt.patient?.full_name || 'Paciente não encontrado'}
                procedure={appt.procedure_name || 'Consulta'}
                status={appt.status}
              />
            ))}
          </View>
        )}
      </View>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    paddingBottom: Spacing.xxxl,
  },

  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.xxl,
  },
  greeting: {
    fontSize: Typography.xl,
    fontWeight: Typography.bold,
    color: Colors.white,
  },
  dateText: {
    fontSize: Typography.sm,
    color: 'rgba(255,255,255,0.65)',
    marginTop: Spacing.xs,
    textTransform: 'capitalize',
  },
  avatarBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  avatarText: {
    color: Colors.white,
    fontSize: Typography.lg,
    fontWeight: Typography.bold,
  },
  headerLogoBox: {
    width: 60,
    height: 46,
    backgroundColor: Colors.white,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
    ...Shadows.sm,
  },
  headerLogo: {
    width: '100%',
    height: '100%',
  },
  accentBar: {
    height: 4,
    backgroundColor: Colors.accent,
  },

  // Alertas
  alertsContainer: {
    marginHorizontal: Spacing.base,
    marginTop: -Spacing.md,
    marginBottom: Spacing.sm,
    gap: Spacing.xs,
  },
  alertRow: {
    backgroundColor: Colors.warningLight,
    borderLeftWidth: 4,
    borderLeftColor: Colors.warning,
    borderRadius: Radius.sm,
    padding: Spacing.md,
  },
  alertText: {
    fontSize: Typography.sm,
    color: Colors.textPrimary,
    fontWeight: Typography.medium,
  },

  // Seção
  sectionTitle: {
    fontSize: Typography.md,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    marginHorizontal: Spacing.base,
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
  },

  // Cards de stats
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: Spacing.base,
    gap: Spacing.sm,
  },
  statCard: {
    backgroundColor: Colors.white,
    borderRadius: Radius.md,
    padding: Spacing.md,
    width: (width - Spacing.base * 2 - Spacing.sm * 3) / 4,
    alignItems: 'center',
    borderLeftWidth: 4,
    ...Shadows.sm,
  },
  statEmoji: {
    fontSize: 22,
    marginBottom: Spacing.xs,
  },
  statValue: {
    fontSize: Typography.xl,
    fontWeight: Typography.heavy,
  },
  statLabel: {
    fontSize: Typography.xs,
    color: Colors.textSecondary,
    marginTop: 2,
    textAlign: 'center',
  },

  // Receita
  revenueCard: {
    flexDirection: 'row',
    backgroundColor: Colors.primary,
    borderRadius: Radius.lg,
    marginHorizontal: Spacing.base,
    marginTop: Spacing.md,
    padding: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'space-around',
    ...Shadows.md,
  },
  revenueLabel: {
    color: 'rgba(255,255,255,0.65)',
    fontSize: Typography.sm,
    textAlign: 'center',
  },
  revenueValue: {
    color: Colors.white,
    fontSize: Typography.lg,
    fontWeight: Typography.heavy,
    marginTop: Spacing.xs,
    textAlign: 'center',
  },
  revenueDivider: {
    width: 1,
    height: 40,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },

  // Ações rápidas
  quickActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: Spacing.base,
    gap: Spacing.sm,
  },
  quickAction: {
    width: (width - Spacing.base * 2 - Spacing.sm * 2) / 3,
    borderRadius: Radius.md,
    padding: Spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 80,
    ...Shadows.sm,
  },
  quickEmoji: {
    fontSize: 26,
    marginBottom: Spacing.xs,
  },
  quickLabel: {
    color: Colors.white,
    fontSize: Typography.xs,
    fontWeight: Typography.semibold,
    textAlign: 'center',
  },

  // Agenda
  agendaSection: {
    marginHorizontal: Spacing.base,
    marginTop: Spacing.lg,
  },
  agendaHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  seeAll: {
    color: Colors.primaryLight,
    fontSize: Typography.sm,
    fontWeight: Typography.medium,
  },
  appointmentsList: {
    backgroundColor: Colors.white,
    borderRadius: Radius.lg,
    overflow: 'hidden',
    ...Shadows.sm,
  },
  appointmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
    gap: Spacing.sm,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  appointmentTime: {
    width: 50,
  },
  timeText: {
    fontSize: Typography.sm,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
  },
  appointmentInfo: {
    flex: 1,
  },
  appointmentName: {
    fontSize: Typography.base,
    fontWeight: Typography.semibold,
    color: Colors.textPrimary,
  },
  appointmentProcedure: {
    fontSize: Typography.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  statusBadge: {
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  statusText: {
    fontSize: 11,
    fontWeight: Typography.semibold,
  },

  // Vazio
  emptyAgenda: {
    backgroundColor: Colors.white,
    borderRadius: Radius.lg,
    padding: Spacing.xxxl,
    alignItems: 'center',
    ...Shadows.sm,
  },
  emptyEmoji: {
    fontSize: 40,
    marginBottom: Spacing.md,
  },
  emptyText: {
    color: Colors.textSecondary,
    fontSize: Typography.base,
    textAlign: 'center',
  },
});
