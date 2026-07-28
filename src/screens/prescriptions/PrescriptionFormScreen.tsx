// src/screens/prescriptions/PrescriptionFormScreen.tsx
// Formulário completo de receita/atestado/declaração/encaminhamento

import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  Alert, TextInput, Modal, KeyboardAvoidingView, Platform,
} from 'react-native';
import { format } from 'date-fns';
import {
  createPrescription, generatePrescriptionPDF,
  printPrescription, sharePrescription,
  MEDICATION_DATABASE, MEDICATION_CATEGORIES,
  PRESCRIPTION_TYPE_CONFIG, MedicationItem, MedicationTemplate,
  getCertificateTemplate, getDeclarationTemplate, getReferralTemplate,
  PrescriptionType,
} from '../../services/prescriptionService';
import { getPatientById } from '../../services/patientService';
import { useAuthStore } from '../../services/authStore';
import { Colors, Typography, Spacing, Radius, Shadows } from '../../theme';
import { ScreenHeader, Button, Section, InputField, SelectField } from '../../components/UI';
import { Patient } from '../../services/supabase';

// ========================
// SELETOR DE TIPO
// ========================
function TypeSelector({
  value, onChange,
}: { value: PrescriptionType; onChange: (t: PrescriptionType) => void }) {
  const types = Object.entries(PRESCRIPTION_TYPE_CONFIG) as [PrescriptionType, any][];
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      {types.map(([key, cfg]) => (
        <TouchableOpacity
          key={key}
          style={[
            styles.typeBtn,
            { borderColor: cfg.color },
            value === key && { backgroundColor: cfg.color },
          ]}
          onPress={() => onChange(key)}
        >
          <Text style={styles.typeEmoji}>{cfg.emoji}</Text>
          <Text style={[
            styles.typeLabel,
            { color: value === key ? Colors.white : cfg.color },
          ]}>
            {cfg.label}
          </Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

// ========================
// BUSCA DE MEDICAMENTO
// ========================
function MedicationSearch({
  onSelect,
}: { onSelect: (med: MedicationTemplate) => void }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [open, setOpen] = useState(false);

  const filtered = MEDICATION_DATABASE.filter(m => {
    const matchQuery = !query || m.name.toLowerCase().includes(query.toLowerCase())
      || m.generic.toLowerCase().includes(query.toLowerCase())
      || m.tags.some(t => t.toLowerCase().includes(query.toLowerCase()));
    const matchCat = !category || m.category === category;
    return matchQuery && matchCat;
  });

  return (
    <View>
      <View style={styles.medSearchRow}>
        <View style={styles.medSearchBox}>
          <Text style={{ fontSize: 18, marginRight: Spacing.sm }}>🔍</Text>
          <TextInput
            style={styles.medSearchInput}
            placeholder="Buscar medicamento, efeito ou nome genérico..."
            placeholderTextColor={Colors.textMuted}
            value={query}
            onChangeText={v => { setQuery(v); setOpen(true); }}
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => { setQuery(''); setOpen(false); }}>
              <Text style={{ color: Colors.textMuted, fontSize: 18 }}>✕</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Filtro por categoria */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: Spacing.sm }}>
        {['', ...MEDICATION_CATEGORIES].map(cat => (
          <TouchableOpacity
            key={cat || 'all'}
            style={[styles.catChip, category === cat && styles.catChipActive]}
            onPress={() => setCategory(cat)}
          >
            <Text style={[styles.catChipText, category === cat && styles.catChipTextActive]}>
              {cat || 'Todos'}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Resultados */}
      {(open || query.length > 0 || category) && (
        <View style={styles.medResults}>
          {filtered.length === 0 ? (
            <Text style={styles.medNoResult}>Nenhum medicamento encontrado</Text>
          ) : (
            filtered.map(med => (
              <TouchableOpacity
                key={med.id}
                style={styles.medResultItem}
                onPress={() => { onSelect(med); setQuery(''); setOpen(false); }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.medResultName}>
                    {med.name} {med.defaultDosage}
                  </Text>
                  <Text style={styles.medResultGeneric}>{med.generic} · {med.category}</Text>
                  <Text style={styles.medResultPosology}>
                    {med.defaultFrequency} · {med.defaultDuration}
                  </Text>
                </View>
                <Text style={styles.medResultAdd}>＋</Text>
              </TouchableOpacity>
            ))
          )}
        </View>
      )}
    </View>
  );
}

// ========================
// ITEM DE MEDICAMENTO
// ========================
function MedItemCard({
  item, index, onChange, onRemove,
}: {
  item: MedicationItem; index: number;
  onChange: (updated: MedicationItem) => void;
  onRemove: () => void;
}) {
  const [expanded, setExpanded] = useState(false);

  const set = (field: keyof MedicationItem) => (value: string) =>
    onChange({ ...item, [field]: value });

  return (
    <View style={styles.medCard}>
      <TouchableOpacity
        style={styles.medCardHeader}
        onPress={() => setExpanded(!expanded)}
        activeOpacity={0.85}
      >
        <View style={styles.medCardNum}>
          <Text style={styles.medCardNumText}>{index + 1}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.medCardName}>{item.name} {item.dosage}</Text>
          <Text style={styles.medCardSummary}>
            {item.frequency} · {item.duration}
          </Text>
        </View>
        <View style={styles.medCardActions}>
          <TouchableOpacity onPress={onRemove} style={styles.medCardRemove}>
            <Text style={{ color: Colors.danger, fontSize: 16 }}>🗑</Text>
          </TouchableOpacity>
          <Text style={styles.medCardExpand}>{expanded ? '▲' : '▼'}</Text>
        </View>
      </TouchableOpacity>

      {expanded && (
        <View style={styles.medCardBody}>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <InputField label="Nome" value={item.name} onChangeText={set('name')} />
            </View>
            <View style={{ width: 100 }}>
              <InputField label="Dose" value={item.dosage} onChangeText={set('dosage')} />
            </View>
          </View>
          <InputField label="Forma farmacêutica" value={item.form} onChangeText={set('form')}
            placeholder="Ex: comprimido, cápsula, solução..." />
          <InputField label="Frequência" value={item.frequency} onChangeText={set('frequency')}
            placeholder="Ex: 8 em 8 horas" />
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <InputField label="Duração" value={item.duration} onChangeText={set('duration')}
                placeholder="Ex: por 7 dias" />
            </View>
            <View style={{ flex: 1 }}>
              <InputField label="Quantidade total" value={item.quantity} onChangeText={set('quantity')}
                placeholder="Ex: 21 cápsulas" />
            </View>
          </View>
          <InputField
            label="Instruções especiais" value={item.instructions || ''}
            onChangeText={set('instructions')}
            multiline numberOfLines={2}
            placeholder="Orientações adicionais sobre este medicamento..."
          />
        </View>
      )}
    </View>
  );
}

// ========================
// TELA PRINCIPAL
// ========================
export default function PrescriptionFormScreen({ route, navigation }: any) {
  const { patientId, appointmentId } = route.params || {};
  const { user } = useAuthStore();

  const [patient, setPatient] = useState<Patient | null>(null);
  const [type, setType] = useState<PrescriptionType>('simple');
  const [medications, setMedications] = useState<MedicationItem[]>([]);
  const [generalInstructions, setGeneralInstructions] = useState('');
  const [certificateText, setCertificateText] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [pdfUri, setPdfUri] = useState<string | null>(null);

  // Para atestados
  const [certDuration, setCertDuration] = useState('');
  const [certProcedure, setCertProcedure] = useState('');
  const [certSpecialty, setCertSpecialty] = useState('');
  const [certReason, setCertReason] = useState('');

  useEffect(() => { loadPatient(); }, [patientId]);

  const loadPatient = async () => {
    const p = await getPatientById(patientId);
    setPatient(p);
  };

  const handleTypeChange = (newType: PrescriptionType) => {
    setType(newType);
    setMedications([]);
    setCertificateText('');

    // Preencher texto automático para atestados
    if (newType === 'certificate' && patient) {
      setCertificateText(
        getCertificateTemplate(patient.full_name, new Date(), '1 hora', 'consulta odontológica')
      );
    } else if (newType === 'declaration' && patient && user) {
      setCertificateText(
        getDeclarationTemplate(patient.full_name, new Date(), '', user.full_name, user.cro || '')
      );
    } else if (newType === 'referral' && patient) {
      setCertificateText(getReferralTemplate(patient.full_name, '', ''));
    }
  };

  const handleAddMedication = (template: MedicationTemplate) => {
    const newMed: MedicationItem = {
      name: template.name,
      dosage: template.defaultDosage,
      form: template.defaultForm,
      frequency: template.defaultFrequency,
      duration: template.defaultDuration,
      quantity: template.defaultQuantity,
      instructions: template.defaultInstructions,
    };
    setMedications(prev => [...prev, newMed]);
  };

  const handleAddCustomMed = () => {
    setMedications(prev => [...prev, {
      name: '', dosage: '', form: 'comprimido',
      frequency: '', duration: '', quantity: '',
    }]);
  };

  const handleUpdateMed = (index: number, updated: MedicationItem) => {
    setMedications(prev => prev.map((m, i) => i === index ? updated : m));
  };

  const handleRemoveMed = (index: number) => {
    setMedications(prev => prev.filter((_, i) => i !== index));
  };

  const isCertificate = ['certificate', 'declaration', 'referral'].includes(type);
  const needsMeds = !isCertificate;

  const handleSave = async () => {
    if (!user) return;
    if (needsMeds && medications.length === 0) {
      Alert.alert('Atenção', 'Adicione pelo menos um medicamento'); return;
    }
    if (isCertificate && !certificateText.trim()) {
      Alert.alert('Atenção', 'Preencha o texto do documento'); return;
    }

    setSaving(true);
    try {
      const prescription = await createPrescription({
        patient_id: patientId,
        dentist_id: user.id,
        appointment_id: appointmentId,
        type,
        medications: needsMeds ? medications : [],
        instructions: generalInstructions || undefined,
        certificate_text: isCertificate ? certificateText : undefined,
      });

      if (prescription) {
        // Buscar dados completos para o PDF
        const { supabase } = require('../../services/supabase');
        const { data: full } = await supabase
          .from('prescriptions')
          .select(`*, patient:patients(full_name, birth_date, cpf), dentist:profiles(full_name, cro)`)
          .eq('id', prescription.id)
          .single();

        if (full) {
          const pdf = await generatePrescriptionPDF(full);
          setPdfUri(pdf);
        }
      }

      setSaved(true);
    } catch (e: any) {
      Alert.alert('Erro ao salvar', e.message || 'Tente novamente');
    } finally {
      setSaving(false);
    }
  };

  // Tela de sucesso
  if (saved && pdfUri) {
    const cfg = PRESCRIPTION_TYPE_CONFIG[type];
    return (
      <View style={styles.successContainer}>
        <View style={styles.successCard}>
          <Text style={styles.successEmoji}>{cfg.emoji}</Text>
          <Text style={styles.successTitle}>{cfg.label}</Text>
          <Text style={styles.successSubtitle}>
            Documento gerado com sucesso para {patient?.full_name}
          </Text>
          {type === 'controlled_blue' || type === 'controlled_yellow' ? (
            <View style={styles.controlWarning}>
              <Text style={styles.controlWarningText}>
                ⚠️ Este é um receituário de controle especial. Lembre-se de assinar e carimbar antes de entregar ao paciente.
              </Text>
            </View>
          ) : null}
          <View style={styles.successActions}>
            <Button
              label="🖨️ Imprimir"
              onPress={() => printPrescription(pdfUri)}
              variant="primary" fullWidth size="lg"
            />
            <Button
              label="📤 Compartilhar / WhatsApp"
              onPress={() => sharePrescription(pdfUri, patient?.full_name || '', type)}
              variant="secondary" fullWidth size="lg"
            />
            <Button
              label="Nova receita"
              onPress={() => { setSaved(false); setPdfUri(null); setMedications([]); setType('simple'); }}
              variant="ghost" fullWidth
            />
            <Button
              label="Voltar"
              onPress={() => navigation.goBack()}
              variant="ghost" fullWidth
            />
          </View>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenHeader
        title="Nova Receita / Documento"
        subtitle={patient?.full_name || ''}
        onBack={() => navigation.goBack()}
      />

      <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">

        {/* Tipo de documento */}
        <Section title="Tipo de Documento" emoji="📋">
          <TypeSelector value={type} onChange={handleTypeChange} />
          <View style={[styles.typeDescription, { backgroundColor: PRESCRIPTION_TYPE_CONFIG[type].bgColor, borderColor: PRESCRIPTION_TYPE_CONFIG[type].color + '40' }]}>
            <Text style={[styles.typeDescText, { color: PRESCRIPTION_TYPE_CONFIG[type].color }]}>
              {PRESCRIPTION_TYPE_CONFIG[type].description}
            </Text>
          </View>
        </Section>

        {/* MEDICAMENTOS (receitas) */}
        {needsMeds && (
          <Section title="Medicamentos" emoji="💊">
            {/* Busca */}
            <MedicationSearch onSelect={handleAddMedication} />

            {/* Lista */}
            {medications.map((med, i) => (
              <MedItemCard
                key={i} item={med} index={i}
                onChange={updated => handleUpdateMed(i, updated)}
                onRemove={() => handleRemoveMed(i)}
              />
            ))}

            {/* Adicionar manualmente */}
            <TouchableOpacity style={styles.addManualBtn} onPress={handleAddCustomMed}>
              <Text style={styles.addManualBtnText}>✏️ Adicionar medicamento manualmente</Text>
            </TouchableOpacity>
          </Section>
        )}

        {/* TEXTO (atestados/declarações) */}
        {isCertificate && (
          <Section title="Texto do Documento" emoji="📝">
            <Text style={styles.certHint}>
              O texto abaixo foi preenchido automaticamente. Edite conforme necessário.
            </Text>
            <TextInput
              style={styles.certTextArea}
              value={certificateText}
              onChangeText={setCertificateText}
              multiline
              numberOfLines={8}
              textAlignVertical="top"
              placeholder="Digite o texto do documento..."
              placeholderTextColor={Colors.textMuted}
            />

            {/* Campos auxiliares para atestado */}
            {type === 'certificate' && (
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <InputField
                    label="Duração do atendimento"
                    value={certDuration}
                    onChangeText={v => {
                      setCertDuration(v);
                      if (patient) setCertificateText(
                        getCertificateTemplate(patient.full_name, new Date(), v || '1 hora', certProcedure)
                      );
                    }}
                    placeholder="Ex: 1 hora"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <InputField
                    label="Procedimento"
                    value={certProcedure}
                    onChangeText={v => {
                      setCertProcedure(v);
                      if (patient) setCertificateText(
                        getCertificateTemplate(patient.full_name, new Date(), certDuration || '1 hora', v)
                      );
                    }}
                    placeholder="Ex: extração"
                  />
                </View>
              </View>
            )}

            {/* Campos para encaminhamento */}
            {type === 'referral' && (
              <>
                <InputField
                  label="Especialidade"
                  value={certSpecialty}
                  onChangeText={v => {
                    setCertSpecialty(v);
                    if (patient) setCertificateText(
                      getReferralTemplate(patient.full_name, v, certReason)
                    );
                  }}
                  placeholder="Ex: Ortodontia, Implantodontia..."
                />
                <InputField
                  label="Motivo do encaminhamento"
                  value={certReason}
                  onChangeText={v => {
                    setCertReason(v);
                    if (patient) setCertificateText(
                      getReferralTemplate(patient.full_name, certSpecialty, v)
                    );
                  }}
                  multiline numberOfLines={3}
                  placeholder="Descreva o motivo do encaminhamento..."
                />
              </>
            )}
          </Section>
        )}

        {/* Orientações gerais */}
        {needsMeds && (
          <Section title="Orientações Gerais" emoji="📋">
            <TextInput
              style={styles.instructionsArea}
              value={generalInstructions}
              onChangeText={setGeneralInstructions}
              multiline numberOfLines={4}
              textAlignVertical="top"
              placeholder="Ex: Repousar, evitar esforços, não consumir bebidas alcoólicas. Retornar em caso de febre acima de 38°C ou sangramento intenso..."
              placeholderTextColor={Colors.textMuted}
            />
          </Section>
        )}

        {/* Botões */}
        <View style={styles.saveSection}>
          <Button
            label={saving ? 'Gerando...' : `${PRESCRIPTION_TYPE_CONFIG[type].emoji} Gerar Documento`}
            onPress={handleSave}
            loading={saving} fullWidth size="lg"
          />
          <Button label="Cancelar" onPress={() => navigation.goBack()} variant="ghost" fullWidth />
        </View>

      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.base, paddingBottom: Spacing.xxxl * 2 },
  row: { flexDirection: 'row', gap: Spacing.sm },

  // Tipo
  typeBtn: {
    alignItems: 'center', paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.lg, borderWidth: 2,
    marginRight: Spacing.sm, minWidth: 100,
  },
  typeEmoji: { fontSize: 22, marginBottom: 4 },
  typeLabel: {
    fontSize: 10, fontWeight: Typography.bold,
    textAlign: 'center', lineHeight: 14,
  },
  typeDescription: {
    borderRadius: Radius.md, padding: Spacing.sm,
    marginTop: Spacing.sm, borderWidth: 1,
  },
  typeDescText: { fontSize: Typography.xs, fontWeight: Typography.medium },

  // Busca de medicamento
  medSearchRow: { marginBottom: Spacing.sm },
  medSearchBox: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1.5, borderColor: Colors.border,
    borderRadius: Radius.md, backgroundColor: Colors.white,
    paddingHorizontal: Spacing.md, height: 48,
  },
  medSearchInput: { flex: 1, fontSize: Typography.sm, color: Colors.textPrimary },
  catChip: {
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs,
    borderRadius: Radius.full, borderWidth: 1.5,
    borderColor: Colors.border, backgroundColor: Colors.white,
    marginRight: Spacing.xs,
  },
  catChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  catChipText: { fontSize: 11, fontWeight: Typography.semibold, color: Colors.textSecondary },
  catChipTextActive: { color: Colors.white },
  medResults: {
    backgroundColor: Colors.white, borderRadius: Radius.md,
    borderWidth: 1, borderColor: Colors.border, marginBottom: Spacing.sm,
    maxHeight: 280, overflow: 'hidden',
    ...Shadows.sm,
  },
  medNoResult: {
    padding: Spacing.lg, textAlign: 'center',
    color: Colors.textMuted, fontSize: Typography.sm,
  },
  medResultItem: {
    flexDirection: 'row', alignItems: 'center',
    padding: Spacing.md,
    borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  medResultName: { fontSize: Typography.sm, fontWeight: Typography.bold, color: Colors.textPrimary },
  medResultGeneric: { fontSize: Typography.xs, color: Colors.accent, marginTop: 2 },
  medResultPosology: { fontSize: Typography.xs, color: Colors.textSecondary, marginTop: 2 },
  medResultAdd: {
    fontSize: 24, color: Colors.primary,
    fontWeight: Typography.bold, paddingLeft: Spacing.sm,
  },

  // Medicamento card
  medCard: {
    backgroundColor: Colors.white, borderRadius: Radius.md,
    borderWidth: 1, borderColor: Colors.border,
    marginBottom: Spacing.sm, overflow: 'hidden',
  },
  medCardHeader: {
    flexDirection: 'row', alignItems: 'center',
    padding: Spacing.md, gap: Spacing.sm,
  },
  medCardNum: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  medCardNumText: { color: Colors.white, fontWeight: Typography.bold, fontSize: Typography.sm },
  medCardName: { fontSize: Typography.sm, fontWeight: Typography.bold, color: Colors.textPrimary },
  medCardSummary: { fontSize: Typography.xs, color: Colors.textSecondary, marginTop: 2 },
  medCardActions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  medCardRemove: { padding: Spacing.xs },
  medCardExpand: { color: Colors.textMuted, fontSize: 12 },
  medCardBody: {
    padding: Spacing.md, paddingTop: 0,
    borderTopWidth: 1, borderTopColor: Colors.divider,
    gap: Spacing.xs,
  },

  addManualBtn: {
    alignItems: 'center', padding: Spacing.md,
    borderWidth: 1.5, borderColor: Colors.border,
    borderRadius: Radius.md, borderStyle: 'dashed',
    marginTop: Spacing.sm,
  },
  addManualBtnText: { color: Colors.textSecondary, fontSize: Typography.sm, fontWeight: Typography.medium },

  // Atestado
  certHint: {
    fontSize: Typography.xs, color: Colors.textMuted,
    fontStyle: 'italic', marginBottom: Spacing.sm,
  },
  certTextArea: {
    borderWidth: 1.5, borderColor: Colors.border,
    borderRadius: Radius.md, padding: Spacing.md,
    fontSize: Typography.sm, color: Colors.textPrimary,
    backgroundColor: Colors.white, minHeight: 160,
    textAlignVertical: 'top', lineHeight: 22,
  },
  instructionsArea: {
    borderWidth: 1.5, borderColor: Colors.border,
    borderRadius: Radius.md, padding: Spacing.md,
    fontSize: Typography.sm, color: Colors.textPrimary,
    backgroundColor: Colors.white, minHeight: 100,
    textAlignVertical: 'top',
  },

  // Salvar
  saveSection: { gap: Spacing.sm, marginTop: Spacing.lg },

  // Sucesso
  successContainer: {
    flex: 1, backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center', padding: Spacing.xl,
  },
  successCard: {
    backgroundColor: Colors.white, borderRadius: Radius.xl,
    padding: Spacing.xl, width: '100%', alignItems: 'center',
    ...Shadows.lg,
  },
  successEmoji: { fontSize: 56, marginBottom: Spacing.md },
  successTitle: { fontSize: Typography.xl, fontWeight: Typography.heavy, color: Colors.textPrimary },
  successSubtitle: {
    fontSize: Typography.sm, color: Colors.textSecondary,
    textAlign: 'center', marginTop: Spacing.sm, marginBottom: Spacing.lg,
  },
  controlWarning: {
    backgroundColor: Colors.warningLight, borderRadius: Radius.md,
    padding: Spacing.md, marginBottom: Spacing.lg, width: '100%',
    borderWidth: 1, borderColor: Colors.warning + '40',
  },
  controlWarningText: { fontSize: Typography.xs, color: Colors.warning, fontWeight: Typography.medium },
  successActions: { width: '100%', gap: Spacing.sm },
});
