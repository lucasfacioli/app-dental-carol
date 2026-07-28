// src/screens/schedule/ScheduleScreen.tsx
// Agenda principal — visão diária e semanal, troca de status, cores por dentista

import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  RefreshControl, Dimensions, FlatList, Alert,
} from 'react-native';
import { format, addDays, subDays, startOfWeek, isSameDay, isToday } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  getAppointmentsByDate,
  getAppointmentsByRange,
  updateAppointmentStatus,
} from '../../services/scheduleService';
import { Appointment, AppointmentStatus } from '../../services/supabase';
import { Colors, Typography, Spacing, Radius, Shadows } from '../../theme';
import { ScreenHeader } from '../../components/UI';

const { width, height } = Dimensions.get('window');
const HOUR_HEIGHT = 64;
const START_HOUR = 7;
const END_HOUR = 20;
const TOTAL_HOURS = END_HOUR - START_HOUR;

const STATUS_CONFIG: Record<AppointmentStatus, { label: string; color: string; next?: AppointmentStatus }> = {
  scheduled:   { label: 'Agendado',       color: Colors.statusScheduled,  next: 'confirmed' },
  confirmed:   { label: 'Confirmado',     color: Colors.statusConfirmed,  next: 'in_progress' },
  in_progress: { label: 'Em atendimento', color: Colors.statusInProgress, next: 'done' },
  done:        { label: 'Concluído',      color: Colors.statusDone },
  missed:      { label: 'Faltou',         color: Colors.statusMissed },
  cancelled:   { label: 'Cancelado',      color: Colors.statusCancelled },
};

const DENTIST_COLORS = [
  Colors.dentist1, Colors.dentist2, Colors.dentist3,
  Colors.dentist4, Colors.dentist5,
];

// ========================
// SELETOR DE DIAS DA SEMANA
// ========================
function WeekStrip({
  selectedDate,
  onSelectDate,
}: {
  selectedDate: Date;
  onSelectDate: (d: Date) => void;
}) {
  const weekStart = startOfWeek(selectedDate, { weekStartsOn: 0 });
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  return (
    <View style={styles.weekStrip}>
      {days.map((day, i) => {
        const selected = isSameDay(day, selectedDate);
        const today = isToday(day);
        return (
          <TouchableOpacity
            key={i}
            style={[styles.dayItem, selected && styles.dayItemSelected]}
            onPress={() => onSelectDate(day)}
          >
            <Text style={[styles.dayName, selected && styles.dayNameSelected]}>
              {format(day, 'EEE', { locale: ptBR }).slice(0, 3).toUpperCase()}
            </Text>
            <View style={[
              styles.dayNumber,
              selected && styles.dayNumberSelected,
              today && !selected && styles.dayNumberToday,
            ]}>
              <Text style={[
                styles.dayNumberText,
                selected && styles.dayNumberTextSelected,
                today && !selected && { color: Colors.accent },
              ]}>
                {format(day, 'd')}
              </Text>
            </View>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

// ========================
// BLOCO DE CONSULTA NA GRADE
// ========================
function AppointmentBlock({
  appointment,
  dentistColor,
  onPress,
}: {
  appointment: Appointment;
  dentistColor: string;
  onPress: () => void;
}) {
  const start = new Date(appointment.start_time);
  const end = new Date(appointment.end_time);
  const startMinutes = (start.getHours() - START_HOUR) * 60 + start.getMinutes();
  const durationMinutes = (end.getTime() - start.getTime()) / 60000;

  const top = (startMinutes / 60) * HOUR_HEIGHT;
  const blockHeight = Math.max((durationMinutes / 60) * HOUR_HEIGHT - 2, 28);

  const statusColor = STATUS_CONFIG[appointment.status]?.color || Colors.textMuted;

  return (
    <TouchableOpacity
      style={[
        styles.apptBlock,
        {
          top,
          height: blockHeight,
          borderLeftColor: dentistColor,
          backgroundColor: dentistColor + '15',
        },
      ]}
      onPress={onPress}
      activeOpacity={0.85}
    >
      <View style={styles.apptBlockInner}>
        <Text style={styles.apptTime} numberOfLines={1}>
          {format(start, 'HH:mm')}
        </Text>
        <Text style={[styles.apptName, { color: dentistColor }]} numberOfLines={1}>
          {appointment.patient?.full_name || 'Bloqueado'}
        </Text>
        {blockHeight > 42 && (
          <Text style={styles.apptProcedure} numberOfLines={1}>
            {appointment.procedure_name || 'Consulta'}
          </Text>
        )}
      </View>
      <View style={[styles.statusPill, { backgroundColor: statusColor }]} />
    </TouchableOpacity>
  );
}

// ========================
// GRADE DE HORÁRIOS
// ========================
function TimeGrid({
  appointments,
  dentistColorMap,
  onPressAppointment,
  onPressSlot,
}: {
  appointments: Appointment[];
  dentistColorMap: Record<string, string>;
  onPressAppointment: (appt: Appointment) => void;
  onPressSlot: (hour: number) => void;
}) {
  const hours = Array.from({ length: TOTAL_HOURS }, (_, i) => START_HOUR + i);
  const now = new Date();
  const nowMinutes = (now.getHours() - START_HOUR) * 60 + now.getMinutes();
  const nowTop = (nowMinutes / 60) * HOUR_HEIGHT;

  return (
    <View style={styles.grid}>
      {/* Linhas de hora */}
      {hours.map(h => (
        <TouchableOpacity
          key={h}
          style={[styles.hourRow, { height: HOUR_HEIGHT }]}
          onPress={() => onPressSlot(h)}
          activeOpacity={0.4}
        >
          <Text style={styles.hourLabel}>{String(h).padStart(2, '0')}:00</Text>
          <View style={styles.hourLine} />
        </TouchableOpacity>
      ))}

      {/* Linha do horário atual */}
      {isToday(now) && nowMinutes >= 0 && nowMinutes <= TOTAL_HOURS * 60 && (
        <View style={[styles.nowLine, { top: nowTop }]}>
          <View style={styles.nowDot} />
          <View style={styles.nowLineBar} />
        </View>
      )}

      {/* Blocos de consulta */}
      {appointments.map(appt => (
        <AppointmentBlock
          key={appt.id}
          appointment={appt}
          dentistColor={dentistColorMap[appt.dentist_id] || Colors.primary}
          onPress={() => onPressAppointment(appt)}
        />
      ))}
    </View>
  );
}

// ========================
// MODAL DE CONSULTA
// ========================
function AppointmentModal({
  appointment,
  onClose,
  onStatusChange,
  onEdit,
  onDelete,
}: {
  appointment: Appointment;
  onClose: () => void;
  onStatusChange: (id: string, status: AppointmentStatus) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const status = STATUS_CONFIG[appointment.status];
  const start = new Date(appointment.start_time);
  const end = new Date(appointment.end_time);
  const duration = Math.round((end.getTime() - start.getTime()) / 60000);

  return (
    <View style={styles.modalOverlay}>
      <TouchableOpacity style={styles.modalBg} onPress={onClose} />
      <View style={styles.modalSheet}>
        {/* Header */}
        <View style={[styles.modalHeader, { borderLeftColor: status.color }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.modalPatient}>
              {appointment.patient?.full_name || 'Horário bloqueado'}
            </Text>
            <Text style={styles.modalTime}>
              {format(start, 'HH:mm')} – {format(end, 'HH:mm')} ({duration} min)
            </Text>
            <Text style={styles.modalProcedure}>
              {appointment.procedure_name || 'Consulta'}
            </Text>
            {appointment.patient?.alerts && (
              <Text style={styles.modalAlert}>⚠️ {appointment.patient.alerts}</Text>
            )}
          </View>
          <View style={[styles.statusBadgeLg, { backgroundColor: status.color }]}>
            <Text style={styles.statusBadgeText}>{status.label}</Text>
          </View>
        </View>

        {/* Dentista */}
        <Text style={styles.modalDentist}>
          👨‍⚕️ {appointment.dentist?.full_name || 'Dentista'}
        </Text>

        {/* Notas */}
        {appointment.notes && (
          <Text style={styles.modalNotes}>📝 {appointment.notes}</Text>
        )}

        {/* Ações de status */}
        <Text style={styles.modalSectionLabel}>ALTERAR STATUS</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.statusRow}>
          {Object.entries(STATUS_CONFIG).map(([key, cfg]) => (
            <TouchableOpacity
              key={key}
              style={[
                styles.statusBtn,
                { borderColor: cfg.color },
                appointment.status === key && { backgroundColor: cfg.color },
              ]}
              onPress={() => onStatusChange(appointment.id, key as AppointmentStatus)}
            >
              <Text style={[
                styles.statusBtnText,
                { color: appointment.status === key ? Colors.white : cfg.color },
              ]}>
                {cfg.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Ações */}
        <View style={styles.modalActions}>
          <TouchableOpacity style={styles.modalActionBtn} onPress={onEdit}>
            <Text style={styles.modalActionIcon}>✏️</Text>
            <Text style={styles.modalActionText}>Editar</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.modalActionBtn, { backgroundColor: Colors.dangerLight }]} onPress={onDelete}>
            <Text style={styles.modalActionIcon}>🗑️</Text>
            <Text style={[styles.modalActionText, { color: Colors.danger }]}>Excluir</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.modalActionBtn, { backgroundColor: Colors.successLight }]}
            onPress={() => {
              const phone = (appointment.patient?.whatsapp || appointment.patient?.phone || '').replace(/\D/g, '');
              if (phone) {
                const msg = encodeURIComponent(
                  `Olá ${appointment.patient?.full_name?.split(' ')[0]}! Lembramos que sua consulta é amanhã às ${format(start, 'HH:mm')}. Confirma sua presença?`
                );
                // Linking.openURL(`https://wa.me/55${phone}?text=${msg}`);
              }
            }}>
            <Text style={styles.modalActionIcon}>💬</Text>
            <Text style={[styles.modalActionText, { color: Colors.success }]}>WhatsApp</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.modalCloseBtn} onPress={onClose}>
          <Text style={styles.modalCloseBtnText}>Fechar</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ========================
// TELA PRINCIPAL
// ========================
export default function ScheduleScreen({ navigation }: any) {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedAppt, setSelectedAppt] = useState<Appointment | null>(null);
  const [dentistColorMap, setDentistColorMap] = useState<Record<string, string>>({});
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    loadAppointments();
  }, [selectedDate]);

  useEffect(() => {
    // Scroll até o horário atual ao abrir
    const now = new Date();
    const minutesSinceStart = (now.getHours() - START_HOUR) * 60 + now.getMinutes();
    const scrollTo = Math.max(0, (minutesSinceStart / 60) * HOUR_HEIGHT - 100);
    setTimeout(() => scrollRef.current?.scrollTo({ y: scrollTo, animated: true }), 300);
  }, []);

  const loadAppointments = async () => {
    setRefreshing(true);
    const data = await getAppointmentsByDate(selectedDate);
    setAppointments(data);

    // Mapear dentistas para cores
    const colorMap: Record<string, string> = {};
    let colorIdx = 0;
    data.forEach(appt => {
      if (!colorMap[appt.dentist_id]) {
        colorMap[appt.dentist_id] = DENTIST_COLORS[colorIdx % DENTIST_COLORS.length];
        colorIdx++;
      }
    });
    setDentistColorMap(colorMap);
    setRefreshing(false);
  };

  const handleStatusChange = async (id: string, status: AppointmentStatus) => {
    await updateAppointmentStatus(id, status);
    setSelectedAppt(prev => prev ? { ...prev, status } : null);
    setAppointments(prev =>
      prev.map(a => a.id === id ? { ...a, status } : a)
    );
  };

  const handleDelete = async () => {
    if (!selectedAppt) return;
    Alert.alert('Excluir consulta', 'Tem certeza? Esta ação não pode ser desfeita.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir', style: 'destructive',
        onPress: async () => {
          await supabaseDeleteAppt(selectedAppt.id);
          setSelectedAppt(null);
          loadAppointments();
        }
      }
    ]);
  };

  const supabaseDeleteAppt = async (id: string) => {
    const { supabase } = require('../../services/supabase');
    await supabase.from('appointments').delete().eq('id', id);
  };

  const dateLabel = isToday(selectedDate)
    ? 'Hoje'
    : format(selectedDate, "EEEE, dd 'de' MMM", { locale: ptBR });

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Agenda"
        subtitle={`${appointments.length} consulta${appointments.length !== 1 ? 's' : ''} hoje`}
        rightAction={{
          label: 'Nova',
          icon: '＋',
          onPress: () => navigation.navigate('NewAppointment'),
        }}
      />

      {/* Seletor de semana */}
      <WeekStrip selectedDate={selectedDate} onSelectDate={setSelectedDate} />

      {/* Label do dia */}
      <View style={styles.dateLabelRow}>
        <TouchableOpacity onPress={() => setSelectedDate(d => subDays(d, 1))}>
          <Text style={styles.navArrow}>‹</Text>
        </TouchableOpacity>
        <Text style={styles.dateLabel}>{dateLabel}</Text>
        <TouchableOpacity onPress={() => setSelectedDate(d => addDays(d, 1))}>
          <Text style={styles.navArrow}>›</Text>
        </TouchableOpacity>
      </View>

      {/* Grade de horários */}
      <ScrollView
        ref={scrollRef}
        style={styles.gridScroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={loadAppointments} tintColor={Colors.primary} />
        }
      >
        <TimeGrid
          appointments={appointments}
          dentistColorMap={dentistColorMap}
          onPressAppointment={setSelectedAppt}
          onPressSlot={(hour) => {
            const d = new Date(selectedDate);
            d.setHours(hour, 0, 0, 0);
            navigation.navigate('NewAppointment', { defaultTime: d.toISOString() });
          }}
        />
      </ScrollView>

      {/* Modal de consulta */}
      {selectedAppt && (
        <AppointmentModal
          appointment={selectedAppt}
          onClose={() => setSelectedAppt(null)}
          onStatusChange={handleStatusChange}
          onEdit={() => {
            setSelectedAppt(null);
            navigation.navigate('EditAppointment', { appointmentId: selectedAppt.id });
          }}
          onDelete={handleDelete}
        />
      )}
    </View>
  );
}

const GRID_LEFT = 52;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  // Week strip
  weekStrip: {
    flexDirection: 'row',
    backgroundColor: Colors.white,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  dayItem: {
    flex: 1, alignItems: 'center', paddingVertical: Spacing.xs,
  },
  dayItemSelected: {},
  dayName: {
    fontSize: 10, fontWeight: Typography.semibold,
    color: Colors.textMuted, letterSpacing: 0.5,
  },
  dayNameSelected: { color: Colors.primary },
  dayNumber: {
    width: 32, height: 32, borderRadius: 16,
    alignItems: 'center', justifyContent: 'center',
    marginTop: 4,
  },
  dayNumberSelected: { backgroundColor: Colors.primary },
  dayNumberToday: { backgroundColor: Colors.accentLight },
  dayNumberText: {
    fontSize: Typography.sm, fontWeight: Typography.semibold,
    color: Colors.textPrimary,
  },
  dayNumberTextSelected: { color: Colors.white },

  // Label do dia
  dateLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  navArrow: { fontSize: 28, color: Colors.primary, paddingHorizontal: Spacing.md },
  dateLabel: {
    fontSize: Typography.base, fontWeight: Typography.bold,
    color: Colors.textPrimary, textTransform: 'capitalize',
  },

  // Grade
  gridScroll: { flex: 1 },
  grid: {
    marginLeft: GRID_LEFT,
    position: 'relative',
    height: TOTAL_HOURS * HOUR_HEIGHT + 20,
    marginRight: Spacing.sm,
  },
  hourRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    position: 'relative',
  },
  hourLabel: {
    position: 'absolute',
    left: -GRID_LEFT,
    top: -8,
    width: GRID_LEFT - 8,
    textAlign: 'right',
    fontSize: 11,
    color: Colors.textMuted,
    fontWeight: Typography.medium,
  },
  hourLine: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.divider,
    marginTop: 0,
  },

  // Linha do agora
  nowLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 10,
  },
  nowDot: {
    width: 10, height: 10, borderRadius: 5,
    backgroundColor: Colors.danger,
    marginLeft: -5,
  },
  nowLineBar: {
    flex: 1, height: 1.5,
    backgroundColor: Colors.danger,
  },

  // Bloco de consulta
  apptBlock: {
    position: 'absolute',
    left: 2,
    right: 0,
    borderRadius: Radius.sm,
    borderLeftWidth: 3,
    paddingHorizontal: 6,
    paddingVertical: 3,
    flexDirection: 'row',
    alignItems: 'flex-start',
    overflow: 'hidden',
  },
  apptBlockInner: { flex: 1 },
  apptTime: { fontSize: 10, color: Colors.textSecondary, fontWeight: Typography.medium },
  apptName: { fontSize: 12, fontWeight: Typography.bold, marginTop: 1 },
  apptProcedure: { fontSize: 10, color: Colors.textSecondary, marginTop: 1 },
  statusPill: { width: 6, height: 6, borderRadius: 3, marginTop: 4, marginLeft: 4 },

  // Modal
  modalOverlay: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    zIndex: 100,
  },
  modalBg: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  modalSheet: {
    position: 'absolute',
    bottom: 0, left: 0, right: 0,
    backgroundColor: Colors.white,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    padding: Spacing.xl,
    paddingBottom: Spacing.xxxl,
    ...Shadows.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderLeftWidth: 4,
    paddingLeft: Spacing.md,
    marginBottom: Spacing.md,
  },
  modalPatient: { fontSize: Typography.lg, fontWeight: Typography.heavy, color: Colors.textPrimary },
  modalTime: { fontSize: Typography.sm, color: Colors.textSecondary, marginTop: 2 },
  modalProcedure: { fontSize: Typography.sm, color: Colors.primaryLight, marginTop: 2, fontWeight: Typography.medium },
  modalAlert: {
    fontSize: Typography.xs, color: Colors.warning,
    marginTop: 4, fontWeight: Typography.medium,
  },
  statusBadgeLg: {
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    alignSelf: 'flex-start',
    marginLeft: Spacing.sm,
  },
  statusBadgeText: { color: Colors.white, fontSize: 11, fontWeight: Typography.bold },
  modalDentist: { fontSize: Typography.sm, color: Colors.textSecondary, marginBottom: Spacing.xs },
  modalNotes: { fontSize: Typography.sm, color: Colors.textSecondary, marginBottom: Spacing.md },
  modalSectionLabel: {
    fontSize: 11, fontWeight: Typography.bold,
    color: Colors.textMuted, letterSpacing: 0.8,
    marginBottom: Spacing.sm,
  },
  statusRow: { marginBottom: Spacing.lg },
  statusBtn: {
    borderWidth: 1.5, borderRadius: Radius.full,
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs,
    marginRight: Spacing.sm,
  },
  statusBtnText: { fontSize: 12, fontWeight: Typography.semibold },
  modalActions: {
    flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.md,
  },
  modalActionBtn: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    backgroundColor: Colors.background,
    borderRadius: Radius.md, paddingVertical: Spacing.md,
    gap: 4,
  },
  modalActionIcon: { fontSize: 22 },
  modalActionText: { fontSize: Typography.xs, fontWeight: Typography.semibold, color: Colors.textPrimary },
  modalCloseBtn: {
    backgroundColor: Colors.background,
    borderRadius: Radius.md,
    paddingVertical: Spacing.md,
    alignItems: 'center',
  },
  modalCloseBtnText: { color: Colors.textSecondary, fontWeight: Typography.medium },
});
