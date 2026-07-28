// src/screens/clinical/ClinicalRecordFormScreen.tsx
// Registro de evolução clínica — procedimentos realizados, odontograma e anotações

import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  Alert, KeyboardAvoidingView, Platform, TextInput,
} from 'react-native';
import { supabase } from '../../services/supabase';
import {
  createClinicalRecord, getLatestOdontogram,
  saveOdontogram, Odontogram,
} from '../../services/clinicalService';
import { getPatientById } from '../../services/patientService';
import { useAuthStore } from '../../services/authStore';
import OdontogramComponent from '../../components/Odontogram';
import { Colors, Typography, Spacing, Radius, Shadows } from '../../theme';
import { ScreenHeader, Button, Section, InputField, SelectField } from '../../components/UI';
import { Patient, PriceTableItem } from '../../services/supabase';

export default function ClinicalRecordFormScreen({ route, navigation }: any) {
  const { patientId, appointmentId } = route.params || {};
  const { user } = useAuthStore();

  const [patient, setPatient] = useState<Patient | null>(null);
  const [procedures, setProcedures] = useState<PriceTableItem[]>([]);
  const [odontogram, setOdontogram] = useState<Odontogram>({});
  const [dentalMode, setDentalMode] = useState<'adult' | 'child'>('adult');

  // Procedimentos realizados na sessão
  const [sessionProcedures, setSessionProcedures] = useState<{
    procedure_name: string;
    tooth_number?: number;
    notes?: string;
  }[]>([]);

  const [evolutionNotes, setEvolutionNotes] = useState('');
  const [nextSteps, setNextSteps] = useState('');
  const [saving, setSaving] = useState(false);

  // Formulário para adicionar procedimento
  const [showAddProc, setShowAddProc] = useState(false);
  const [selectedProcId, setSelectedProcId] = useState('');
  const [procTooth, setProcTooth] = useState('');
  const [procNotes, setProcNotes] = useState('');

  useEffect(() => {
    loadData();
  }, [patientId]);

  const loadData = async () => {
    const [p, procs, lastOdonto] = await Promise.all([
      getPatientById(patientId),
      supabase.from('price_table').select('*').eq('is_active', true).order('name'),
      getLatestOdontogram(patientId),
    ]);
    setPatient(p);
    setProcedures(procs.data as PriceTableItem[] || []);
    if (lastOdonto) setOdontogram(lastOdonto);
  };

  const procedureOptions = [
    { label: '— Selecione um procedimento —', value: '' },
    ...procedures.map(p => ({ label: p.name, value: p.id })),
    { label: '✏️ Outro (digitar manualmente)', value: 'custom' },
  ];

  const handleAddProcedure = () => {
    if (!selectedProcId) {
      Alert.alert('Atenção', 'Selecione ou descreva um procedimento');
      return;
    }
    const proc = procedures.find(p => p.id === selectedProcId);
    const name = proc?.name || procNotes || 'Procedimento';
    setSessionProcedures(prev => [
      ...prev,
      {
        procedure_name: selectedProcId === 'custom' ? procNotes : name,
        tooth_number: procTooth ? parseInt(procTooth) : undefined,
        notes: selectedProcId !== 'custom' ? procNotes : undefined,
      },
    ]);
    setSelectedProcId('');
    setProcTooth('');
    setProcNotes('');
    setShowAddProc(false);
  };

  const handleRemoveProcedure = (index: number) => {
    setSessionProcedures(prev => prev.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    if (!user) return;
    if (sessionProcedures.length === 0 && !evolutionNotes.trim()) {
      Alert.alert('Atenção', 'Adicione pelo menos um procedimento ou escreva a evolução clínica');
      return;
    }

    setSaving(true);
    try {
      // Salvar registro clínico
      await createClinicalRecord({
        patient_id: patientId,
        appointment_id: appointmentId || undefined,
        dentist_id: user.id,
        procedures: sessionProcedures,
        odontogram,
        notes: evolutionNotes || undefined,
        next_steps: nextSteps || undefined,
      });

      // Salvar odontograma atualizado separadamente
      await saveOdontogram(patientId, user.id, odontogram);

      Alert.alert(
        '✅ Evolução salva!',
        'O registro clínico foi salvo com sucesso.',
        [{ text: 'OK', onPress: () => navigation.goBack() }]
      );
    } catch (e: any) {
      Alert.alert('Erro ao salvar', e.message || 'Tente novamente');
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenHeader
        title="Evolução Clínica"
        subtitle={patient?.full_name || ''}
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >

        {/* SEÇÃO: Procedimentos da Sessão */}
        <Section title="Procedimentos Realizados" emoji="🦷">
          {sessionProcedures.length === 0 ? (
            <View style={styles.emptyProcs}>
              <Text style={styles.emptyProcsText}>Nenhum procedimento adicionado ainda</Text>
            </View>
          ) : (
            <View style={styles.procList}>
              {sessionProcedures.map((proc, i) => (
                <View key={i} style={styles.procItem}>
                  <View style={styles.procItemDot} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.procItemName}>{proc.procedure_name}</Text>
                    {proc.tooth_number && (
                      <Text style={styles.procItemDetail}>Dente {proc.tooth_number}</Text>
                    )}
                    {proc.notes && (
                      <Text style={styles.procItemDetail}>{proc.notes}</Text>
                    )}
                  </View>
                  <TouchableOpacity
                    onPress={() => handleRemoveProcedure(i)}
                    style={styles.procRemoveBtn}
                  >
                    <Text style={styles.procRemoveText}>✕</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}

          {/* Formulário de adição */}
          {showAddProc ? (
            <View style={styles.addProcForm}>
              <SelectField
                label="Procedimento"
                value={selectedProcId}
                options={procedureOptions}
                onSelect={setSelectedProcId}
                icon="🦷"
              />
              {selectedProcId === 'custom' && (
                <InputField
                  label="Descreva o procedimento"
                  value={procNotes}
                  onChangeText={setProcNotes}
                  placeholder="Ex: Ajuste oclusal..."
                />
              )}
              <View style={styles.row}>
                <View style={{ width: 100 }}>
                  <InputField
                    label="Dente nº"
                    value={procTooth}
                    onChangeText={setProcTooth}
                    keyboardType="numeric"
                    placeholder="Ex: 36"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  {selectedProcId && selectedProcId !== 'custom' && (
                    <InputField
                      label="Observação"
                      value={procNotes}
                      onChangeText={setProcNotes}
                      placeholder="Ex: Classe II, face distal..."
                    />
                  )}
                </View>
              </View>
              <View style={styles.row}>
                <Button
                  label="Cancelar"
                  onPress={() => setShowAddProc(false)}
                  variant="ghost"
                  size="sm"
                />
                <Button
                  label="Adicionar"
                  onPress={handleAddProcedure}
                  size="sm"
                  icon="＋"
                />
              </View>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.addProcBtn}
              onPress={() => setShowAddProc(true)}
            >
              <Text style={styles.addProcBtnText}>＋ Adicionar procedimento</Text>
            </TouchableOpacity>
          )}
        </Section>

        {/* SEÇÃO: Odontograma */}
        <Section title="Odontograma" emoji="🗺️">
          {/* Seletor adulto/infantil */}
          <View style={styles.modeToggle}>
            {(['adult', 'child'] as const).map(m => (
              <TouchableOpacity
                key={m}
                style={[styles.modeBtn, dentalMode === m && styles.modeBtnActive]}
                onPress={() => setDentalMode(m)}
              >
                <Text style={[styles.modeBtnText, dentalMode === m && styles.modeBtnTextActive]}>
                  {m === 'adult' ? '🦷 Adulto' : '🍼 Infantil'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.odontogramHint}>
            Toque em qualquer dente para registrar a condição
          </Text>
          <OdontogramComponent
            odontogram={odontogram}
            onChange={setOdontogram}
            mode={dentalMode}
          />
        </Section>

        {/* SEÇÃO: Evolução Clínica */}
        <Section title="Evolução Clínica" emoji="📝">
          <View style={styles.textAreaWrapper}>
            <Text style={styles.textAreaLabel}>Anotações do atendimento</Text>
            <TextInput
              style={styles.textArea}
              value={evolutionNotes}
              onChangeText={setEvolutionNotes}
              placeholder="Descreva o que foi realizado, estado dos tecidos, intercorrências, resposta do paciente..."
              placeholderTextColor={Colors.textMuted}
              multiline
              numberOfLines={5}
              textAlignVertical="top"
            />
          </View>
        </Section>

        {/* SEÇÃO: Próximos Passos */}
        <Section title="Próximos Passos" emoji="➡️">
          <View style={styles.textAreaWrapper}>
            <Text style={styles.textAreaLabel}>Plano para a próxima sessão</Text>
            <TextInput
              style={[styles.textArea, { minHeight: 80 }]}
              value={nextSteps}
              onChangeText={setNextSteps}
              placeholder="Ex: Retorno em 7 dias para remoção de sutura. Continuar com restauração no dente 36..."
              placeholderTextColor={Colors.textMuted}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
            />
          </View>
        </Section>

        {/* Botão salvar */}
        <View style={styles.saveSection}>
          <Button
            label="Salvar Evolução Clínica"
            onPress={handleSave}
            loading={saving}
            fullWidth size="lg" icon="💾"
          />
          <Button
            label="Cancelar"
            onPress={() => navigation.goBack()}
            variant="ghost" fullWidth
          />
        </View>

      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.base, paddingBottom: Spacing.xxxl * 2 },
  row: { flexDirection: 'row', gap: Spacing.sm },

  // Procedimentos
  emptyProcs: {
    padding: Spacing.md,
    backgroundColor: Colors.background,
    borderRadius: Radius.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    borderStyle: 'dashed',
  },
  emptyProcsText: { color: Colors.textMuted, fontSize: Typography.sm },
  procList: {
    backgroundColor: Colors.white,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    marginBottom: Spacing.sm,
  },
  procItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
    gap: Spacing.sm,
  },
  procItemDot: {
    width: 8, height: 8, borderRadius: 4,
    backgroundColor: Colors.primary,
  },
  procItemName: {
    fontSize: Typography.sm,
    fontWeight: Typography.semibold,
    color: Colors.textPrimary,
  },
  procItemDetail: {
    fontSize: Typography.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  procRemoveBtn: { padding: Spacing.xs },
  procRemoveText: { color: Colors.danger, fontSize: 16 },

  addProcForm: {
    backgroundColor: Colors.primaryFade,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.primary + '40',
  },
  addProcBtn: {
    alignItems: 'center',
    padding: Spacing.md,
    borderWidth: 1.5,
    borderColor: Colors.primary,
    borderRadius: Radius.md,
    borderStyle: 'dashed',
  },
  addProcBtnText: {
    color: Colors.primary,
    fontWeight: Typography.semibold,
    fontSize: Typography.sm,
  },

  // Odontograma
  modeToggle: {
    flexDirection: 'row',
    backgroundColor: Colors.background,
    borderRadius: Radius.full,
    padding: 3,
    marginBottom: Spacing.sm,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  modeBtn: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.full,
  },
  modeBtnActive: { backgroundColor: Colors.primary },
  modeBtnText: { fontSize: Typography.sm, color: Colors.textSecondary, fontWeight: Typography.medium },
  modeBtnTextActive: { color: Colors.white, fontWeight: Typography.bold },
  odontogramHint: {
    fontSize: Typography.xs,
    color: Colors.textMuted,
    marginBottom: Spacing.sm,
    fontStyle: 'italic',
  },

  // Texto
  textAreaWrapper: { gap: Spacing.xs },
  textAreaLabel: {
    fontSize: Typography.sm,
    fontWeight: Typography.semibold,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  textArea: {
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: Spacing.md,
    fontSize: Typography.base,
    color: Colors.textPrimary,
    backgroundColor: Colors.white,
    minHeight: 120,
  },

  // Salvar
  saveSection: { gap: Spacing.sm, marginTop: Spacing.lg },
});
