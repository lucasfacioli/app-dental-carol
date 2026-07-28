// src/screens/schedule/AppointmentFormScreen.tsx
// Formulário de novo agendamento / edição

import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  Alert, TextInput, FlatList, KeyboardAvoidingView, Platform,
} from 'react-native';
import { format, addMinutes, setHours, setMinutes } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  createAppointment, updateAppointment,
  getAppointmentById, checkConflict, getAvailableSlots,
} from '../../services/scheduleService';
import { searchPatients } from '../../services/patientService';
import { supabase, Patient, PriceTableItem } from '../../services/supabase';
import { Colors, Typography, Spacing, Radius, Shadows } from '../../theme';
import { ScreenHeader, InputField, SelectField, Button, Section } from '../../components/UI';

// ========================
// HELPER: formatar hora
// ========================
function formatTime(iso: string) {
  return format(new Date(iso), 'HH:mm');
}

function buildDateTime(date: Date, timeStr: string): Date {
  const [h, m] = timeStr.split(':').map(Number);
  const d = new Date(date);
  d.setHours(h, m, 0, 0);
  return d;
}

// ========================
// COMPONENTE: BUSCA DE PACIENTE
// ========================
function PatientSearch({
  value,
  onSelect,
}: {
  value: Patient | null;
  onSelect: (p: Patient | null) => void;
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Patient[]>([]);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);

  const handleSearch = async (q: string) => {
    setQuery(q);
    if (q.length < 2) { setResults([]); return; }
    setSearching(true);
    const data = await searchPatients(q);
    setResults(data);
    setSearching(false);
    setOpen(true);
  };

  if (value) {
    return (
      <View style={styles.selectedPatient}>
        <View style={styles.selectedPatientAvatar}>
          <Text style={styles.selectedPatientInitials}>
            {value.full_name.split(' ').slice(0, 2).map(n => n[0]).join('').toUpperCase()}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.selectedPatientName}>{value.full_name}</Text>
          <Text style={styles.selectedPatientPhone}>{value.phone}</Text>
        </View>
        <TouchableOpacity onPress={() => onSelect(null)} style={styles.clearPatient}>
          <Text style={styles.clearPatientText}>✕</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View>
      <View style={styles.searchWrapper}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar paciente por nome ou CPF..."
          placeholderTextColor={Colors.textMuted}
          value={query}
          onChangeText={handleSearch}
          autoCorrect={false}
        />
      </View>
      {open && results.length > 0 && (
        <View style={styles.searchDropdown}>
          {results.slice(0, 5).map(p => (
            <TouchableOpacity
              key={p.id}
              style={styles.searchResult}
              onPress={() => { onSelect(p); setQuery(''); setOpen(false); }}
            >
              <Text style={styles.searchResultName}>{p.full_name}</Text>
              <Text style={styles.searchResultPhone}>{p.phone}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

// ========================
// COMPONENTE: SELETOR DE HORA
// ========================
function TimePicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (time: string) => void;
}) {
  const hours = Array.from({ length: 13 }, (_, i) => String(i + 7).padStart(2, '0'));
  const minutes = ['00', '15', '30', '45'];
  const [open, setOpen] = useState(false);

  return (
    <View>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TouchableOpacity style={styles.timePicker} onPress={() => setOpen(!open)}>
        <Text style={styles.timePickerIcon}>🕐</Text>
        <Text style={styles.timePickerValue}>{value || '--:--'}</Text>
        <Text style={styles.timePickerArrow}>▾</Text>
      </TouchableOpacity>
      {open && (
        <View style={styles.timeGrid}>
          {hours.map(h => (
            <View key={h} style={styles.timeRow}>
              {minutes.map(m => {
                const t = `${h}:${m}`;
                return (
                  <TouchableOpacity
                    key={t}
                    style={[styles.timeSlot, value === t && styles.timeSlotSelected]}
                    onPress={() => { onChange(t); setOpen(false); }}
                  >
                    <Text style={[styles.timeSlotText, value === t && styles.timeSlotTextSelected]}>
                      {t}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

// ========================
// TELA PRINCIPAL
// ========================
export default function AppointmentFormScreen({ route, navigation }: any) {
  const editingId = route?.params?.appointmentId;
  const defaultPatientId = route?.params?.patientId;
  const defaultTime = route?.params?.defaultTime ? new Date(route.params.defaultTime) : new Date();

  const isEditing = !!editingId;

  const [patient, setPatient] = useState<Patient | null>(null);
  const [dentists, setDentists] = useState<any[]>([]);
  const [procedures, setProcedures] = useState<PriceTableItem[]>([]);

  const [dentistId, setDentistId] = useState('');
  const [procedureId, setProcedureId] = useState('');
  const [selectedProcedure, setSelectedProcedure] = useState<PriceTableItem | null>(null);
  const [date, setDate] = useState(defaultTime);
  const [startTime, setStartTime] = useState(format(defaultTime, 'HH:mm'));
  const [endTime, setEndTime] = useState(format(addMinutes(defaultTime, 60), 'HH:mm'));
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadDentists();
    loadProcedures();
    if (editingId) loadAppointment();
    if (defaultPatientId) loadDefaultPatient();
  }, []);

  // Quando muda procedimento, ajusta hora de término automaticamente
  useEffect(() => {
    if (selectedProcedure && startTime) {
      const start = buildDateTime(date, startTime);
      const end = addMinutes(start, selectedProcedure.duration_minutes);
      setEndTime(format(end, 'HH:mm'));
    }
  }, [selectedProcedure, startTime]);

  const loadDentists = async () => {
    const { data } = await supabase
      .from('profiles')
      .select('id, full_name, role')
      .in('role', ['dentist', 'partner_dentist'])
      .eq('is_active', true)
      .order('full_name');
    setDentists(data || []);
    if (data?.length === 1) setDentistId(data[0].id);
  };

  const loadProcedures = async () => {
    const { data } = await supabase
      .from('price_table')
      .select('*')
      .eq('is_active', true)
      .eq('table_type', 'private')
      .order('name');
    setProcedures(data || []);
  };

  const loadAppointment = async () => {
    const appt = await getAppointmentById(editingId);
    if (!appt) return;
    if (appt.patient) setPatient(appt.patient as any);
    setDentistId(appt.dentist_id);
    setProcedureId(appt.procedure_id || '');
    setDate(new Date(appt.start_time));
    setStartTime(format(new Date(appt.start_time), 'HH:mm'));
    setEndTime(format(new Date(appt.end_time), 'HH:mm'));
    setNotes(appt.notes || '');
  };

  const loadDefaultPatient = async () => {
    const { data } = await supabase
      .from('patients')
      .select('*')
      .eq('id', defaultPatientId)
      .single();
    if (data) setPatient(data);
  };

  const handleProcedureSelect = (id: string) => {
    setProcedureId(id);
    const proc = procedures.find(p => p.id === id) || null;
    setSelectedProcedure(proc);
  };

  const handleSave = async () => {
    if (!dentistId) { Alert.alert('Atenção', 'Selecione o dentista'); return; }
    if (!startTime || !endTime) { Alert.alert('Atenção', 'Defina o horário'); return; }

    const startISO = buildDateTime(date, startTime).toISOString();
    const endISO = buildDateTime(date, endTime).toISOString();

    if (new Date(startISO) >= new Date(endISO)) {
      Alert.alert('Atenção', 'O horário de início deve ser antes do término');
      return;
    }

    setSaving(true);
    try {
      // Verificar conflito
      const hasConflict = await checkConflict(dentistId, startISO, endISO, editingId);
      if (hasConflict) {
        Alert.alert(
          'Conflito de horário',
          'O dentista já tem uma consulta neste horário. Deseja agendar mesmo assim?',
          [
            { text: 'Cancelar', style: 'cancel', onPress: () => setSaving(false) },
            { text: 'Agendar mesmo assim', onPress: () => doSave(startISO, endISO) },
          ]
        );
        return;
      }
      await doSave(startISO, endISO);
    } catch (e: any) {
      Alert.alert('Erro', e.message || 'Tente novamente');
      setSaving(false);
    }
  };

  const doSave = async (startISO: string, endISO: string) => {
    const proc = procedures.find(p => p.id === procedureId);
    const data = {
      patient_id: patient?.id,
      dentist_id: dentistId,
      procedure_id: procedureId || undefined,
      procedure_name: proc?.name || 'Consulta',
      start_time: startISO,
      end_time: endISO,
      notes: notes || undefined,
    };

    if (isEditing) {
      await updateAppointment(editingId, data);
    } else {
      await createAppointment(data);
    }

    Alert.alert(
      '✅ Sucesso',
      isEditing ? 'Consulta atualizada!' : 'Consulta agendada!',
      [{ text: 'OK', onPress: () => navigation.goBack() }]
    );
    setSaving(false);
  };

  const dentistOptions = dentists.map(d => ({ label: d.full_name, value: d.id }));
  const procedureOptions = [
    { label: '— Nenhum procedimento específico —', value: '' },
    ...procedures.map(p => ({
      label: `${p.name} (${p.duration_minutes}min — R$ ${p.price.toFixed(2)})`,
      value: p.id,
    })),
  ];

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenHeader
        title={isEditing ? 'Editar Consulta' : 'Nova Consulta'}
        onBack={() => navigation.goBack()}
      />
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >

        {/* Paciente */}
        <Section title="Paciente" emoji="👤">
          <PatientSearch value={patient} onSelect={setPatient} />
          {!patient && (
            <TouchableOpacity
              style={styles.newPatientBtn}
              onPress={() => navigation.navigate('NewPatient')}
            >
              <Text style={styles.newPatientText}>＋ Cadastrar novo paciente</Text>
            </TouchableOpacity>
          )}
        </Section>

        {/* Dentista */}
        <Section title="Dentista" emoji="👨‍⚕️">
          <SelectField
            label="Dentista responsável"
            value={dentistId}
            options={dentistOptions}
            onSelect={setDentistId}
            required
            icon="👨‍⚕️"
          />
        </Section>

        {/* Procedimento */}
        <Section title="Procedimento" emoji="🦷">
          <SelectField
            label="Procedimento"
            value={procedureId}
            options={procedureOptions}
            onSelect={handleProcedureSelect}
            icon="🦷"
            placeholder="Selecione um procedimento"
          />
          {selectedProcedure && (
            <View style={styles.procedureInfo}>
              <Text style={styles.procedureInfoText}>
                ⏱ {selectedProcedure.duration_minutes} min  ·  💰 R$ {selectedProcedure.price.toFixed(2)}
              </Text>
            </View>
          )}
        </Section>

        {/* Data */}
        <Section title="Data e Horário" emoji="📅">
          <Text style={styles.fieldLabel}>Data</Text>
          <View style={styles.dateDisplay}>
            <TouchableOpacity onPress={() => setDate(d => { const n = new Date(d); n.setDate(n.getDate() - 1); return n; })}>
              <Text style={styles.dateArrow}>‹</Text>
            </TouchableOpacity>
            <Text style={styles.dateValue}>
              {format(date, "EEEE, dd 'de' MMMM 'de' yyyy", { locale: ptBR })}
            </Text>
            <TouchableOpacity onPress={() => setDate(d => { const n = new Date(d); n.setDate(n.getDate() + 1); return n; })}>
              <Text style={styles.dateArrow}>›</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.timeRow}>
            <View style={{ flex: 1 }}>
              <TimePicker label="Início" value={startTime} onChange={setStartTime} />
            </View>
            <View style={styles.timeSep}>
              <Text style={styles.timeSepText}>→</Text>
            </View>
            <View style={{ flex: 1 }}>
              <TimePicker label="Término" value={endTime} onChange={setEndTime} />
            </View>
          </View>
        </Section>

        {/* Observações */}
        <Section title="Observações" emoji="📝">
          <InputField
            label="Observações"
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={3}
            placeholder="Ex: paciente virá de cadeira de rodas, trazer exames..."
          />
        </Section>

        {/* Salvar */}
        <View style={styles.saveSection}>
          <Button
            label={isEditing ? 'Salvar alterações' : 'Agendar consulta'}
            onPress={handleSave}
            loading={saving}
            fullWidth size="lg" icon="✅"
          />
          <Button
            label="Cancelar"
            onPress={() => navigation.goBack()}
            variant="ghost" fullWidth size="lg"
          />
        </View>

      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.base, paddingBottom: Spacing.xxxl * 2 },

  // Patient search
  selectedPatient: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.primaryFade,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: Spacing.md,
    borderWidth: 1.5, borderColor: Colors.primary + '40',
  },
  selectedPatientAvatar: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  selectedPatientInitials: { color: Colors.white, fontWeight: Typography.bold, fontSize: Typography.md },
  selectedPatientName: { fontSize: Typography.base, fontWeight: Typography.semibold, color: Colors.textPrimary },
  selectedPatientPhone: { fontSize: Typography.xs, color: Colors.textSecondary, marginTop: 2 },
  clearPatient: { padding: Spacing.sm },
  clearPatientText: { fontSize: 18, color: Colors.textMuted },

  searchWrapper: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1.5, borderColor: Colors.border,
    borderRadius: Radius.md, backgroundColor: Colors.white,
    paddingHorizontal: Spacing.md, height: 48,
  },
  searchIcon: { fontSize: 18, marginRight: Spacing.sm },
  searchInput: { flex: 1, fontSize: Typography.base, color: Colors.textPrimary },
  searchDropdown: {
    backgroundColor: Colors.white, borderRadius: Radius.md,
    marginTop: 4, ...Shadows.md,
    borderWidth: 1, borderColor: Colors.border,
  },
  searchResult: {
    padding: Spacing.md,
    borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  searchResultName: { fontSize: Typography.base, fontWeight: Typography.semibold, color: Colors.textPrimary },
  searchResultPhone: { fontSize: Typography.xs, color: Colors.textSecondary, marginTop: 2 },
  newPatientBtn: {
    alignItems: 'center', padding: Spacing.md,
    borderWidth: 1.5, borderColor: Colors.primary,
    borderRadius: Radius.md, borderStyle: 'dashed',
    marginTop: Spacing.sm,
  },
  newPatientText: { color: Colors.primary, fontWeight: Typography.semibold },

  // Procedure info
  procedureInfo: {
    backgroundColor: Colors.primaryFade, borderRadius: Radius.sm,
    padding: Spacing.sm, marginTop: Spacing.xs,
  },
  procedureInfoText: { color: Colors.primary, fontSize: Typography.sm, fontWeight: Typography.medium },

  // Date
  fieldLabel: {
    fontSize: Typography.sm, fontWeight: Typography.semibold,
    color: Colors.textSecondary, marginBottom: Spacing.xs,
    textTransform: 'uppercase', letterSpacing: 0.4,
  },
  dateDisplay: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: Radius.md, borderWidth: 1.5, borderColor: Colors.border,
    paddingVertical: Spacing.sm, marginBottom: Spacing.md,
  },
  dateArrow: { fontSize: 28, color: Colors.primary, paddingHorizontal: Spacing.lg },
  dateValue: {
    flex: 1, textAlign: 'center',
    fontSize: Typography.sm, fontWeight: Typography.semibold,
    color: Colors.textPrimary, textTransform: 'capitalize',
  },

  // Time picker
  timeRow: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-start' },
  timeSep: { paddingTop: 32, paddingHorizontal: 4 },
  timeSepText: { color: Colors.textMuted, fontSize: 20 },
  timePicker: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1.5, borderColor: Colors.border,
    borderRadius: Radius.md, backgroundColor: Colors.white,
    paddingHorizontal: Spacing.md, height: 48,
  },
  timePickerIcon: { fontSize: 18, marginRight: Spacing.sm },
  timePickerValue: { flex: 1, fontSize: Typography.md, fontWeight: Typography.bold, color: Colors.textPrimary },
  timePickerArrow: { color: Colors.textMuted },
  timeGrid: {
    backgroundColor: Colors.white,
    borderRadius: Radius.md,
    borderWidth: 1, borderColor: Colors.border,
    marginTop: 4, padding: Spacing.sm,
    ...Shadows.sm,
  },
  timeSlot: {
    paddingVertical: 6, paddingHorizontal: 8,
    borderRadius: Radius.sm, margin: 2,
  },
  timeSlotSelected: { backgroundColor: Colors.primary },
  timeSlotText: { fontSize: 13, color: Colors.textPrimary, fontWeight: Typography.medium },
  timeSlotTextSelected: { color: Colors.white },

  // Save
  saveSection: { gap: Spacing.sm, marginTop: Spacing.xl },
});
