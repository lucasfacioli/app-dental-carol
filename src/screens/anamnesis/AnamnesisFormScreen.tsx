// src/screens/anamnesis/AnamnesisFormScreen.tsx
// Formulário completo de anamnese com assinatura digital no iPad

import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  Alert, Switch, TextInput, KeyboardAvoidingView,
  Platform, ActivityIndicator,
} from 'react-native';
import {
  saveAnamnesis, getAnamnesisQuestions,
  generateAnamnesisPDF, printAnamnesis, shareAnamnesis,
  AnamnesisQuestion,
} from '../../services/anamnesisService';
import { getPatientById } from '../../services/patientService';
import { useAuthStore } from '../../services/authStore';
import SignatureCanvas from '../../components/SignatureCanvas';
import { Colors, Typography, Spacing, Radius, Shadows } from '../../theme';
import { ScreenHeader, Button, Section } from '../../components/UI';
import { Patient } from '../../services/supabase';

// ========================
// COMPONENTE: PERGUNTA SIM/NÃO
// ========================
function YesNoQuestion({
  question,
  value,
  followUpValue,
  onChange,
  onFollowUpChange,
}: {
  question: AnamnesisQuestion;
  value: boolean | null;
  followUpValue?: string;
  onChange: (v: boolean) => void;
  onFollowUpChange?: (v: string) => void;
}) {
  const isYes = value === true;
  const isNo = value === false;

  return (
    <View style={[styles.questionBlock, question.critical && isYes && styles.questionCritical]}>
      <View style={styles.questionRow}>
        <Text style={[styles.questionText, question.critical && isYes && styles.questionTextCritical]}>
          {question.critical && isYes ? '⚠️ ' : ''}{question.label}
        </Text>
        <View style={styles.yesNoButtons}>
          <TouchableOpacity
            style={[styles.answerBtn, isYes && styles.answerBtnYes]}
            onPress={() => onChange(true)}
          >
            <Text style={[styles.answerBtnText, isYes && styles.answerBtnTextActive]}>SIM</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.answerBtn, isNo && styles.answerBtnNo]}
            onPress={() => onChange(false)}
          >
            <Text style={[styles.answerBtnText, isNo && styles.answerBtnTextActive]}>NÃO</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Campo de detalhe se respondeu SIM e há followUp */}
      {isYes && question.followUp && (
        <View style={styles.followUpContainer}>
          <Text style={styles.followUpLabel}>{question.followUp.label}</Text>
          <TextInput
            style={styles.followUpInput}
            value={followUpValue || ''}
            onChangeText={onFollowUpChange}
            placeholder="Descreva aqui..."
            placeholderTextColor={Colors.textMuted}
            multiline
            numberOfLines={2}
          />
        </View>
      )}
    </View>
  );
}

// ========================
// COMPONENTE: PERGUNTA TEXTO
// ========================
function TextQuestion({
  question,
  value,
  onChange,
}: {
  question: AnamnesisQuestion;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <View style={styles.questionBlock}>
      <Text style={styles.questionText}>{question.label}</Text>
      <TextInput
        style={styles.textAreaInput}
        value={value}
        onChangeText={onChange}
        placeholder="Digite aqui (opcional)..."
        placeholderTextColor={Colors.textMuted}
        multiline
        numberOfLines={3}
        textAlignVertical="top"
      />
    </View>
  );
}

// ========================
// TELA PRINCIPAL
// ========================
export default function AnamnesisFormScreen({ route, navigation }: any) {
  const { patientId } = route.params;
  const { user } = useAuthStore();

  const [patient, setPatient] = useState<Patient | null>(null);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [signature, setSignature] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [pdfUri, setPdfUri] = useState<string | null>(null);
  const [currentSection, setCurrentSection] = useState<string | null>(null);

  const scrollRef = useRef<ScrollView>(null);
  const questions = getAnamnesisQuestions();

  // Agrupar perguntas por seção
  const sections = questions.reduce((acc, q) => {
    if (!acc[q.section]) acc[q.section] = [];
    acc[q.section].push(q);
    return acc;
  }, {} as Record<string, AnamnesisQuestion[]>);

  const sectionNames = Object.keys(sections);

  useEffect(() => {
    loadPatient();
  }, [patientId]);

  const loadPatient = async () => {
    const p = await getPatientById(patientId);
    setPatient(p);
  };

  const setAnswer = (key: string, value: any) => {
    setAnswers(prev => ({ ...prev, [key]: value }));
  };

  // Calcular progresso
  const yesNoQuestions = questions.filter(q => q.type === 'yesno');
  const answered = yesNoQuestions.filter(q => answers[q.key] !== undefined).length;
  const progress = Math.round((answered / yesNoQuestions.length) * 100);

  // Alertas críticos (respondidos com SIM)
  const criticalAlerts = questions.filter(
    q => q.critical && answers[q.key] === true
  );

  const handleSave = async () => {
    // Verificar se todas as perguntas obrigatórias foram respondidas
    const unanswered = yesNoQuestions.filter(q => answers[q.key] === undefined);
    if (unanswered.length > 0) {
      Alert.alert(
        'Perguntas sem resposta',
        `Ainda há ${unanswered.length} pergunta(s) sem resposta. Deseja salvar mesmo assim?`,
        [
          { text: 'Voltar e responder', style: 'cancel' },
          { text: 'Salvar assim mesmo', onPress: () => doSave() },
        ]
      );
      return;
    }

    if (!signature) {
      Alert.alert(
        'Assinatura necessária',
        'O paciente ainda não assinou. Deseja salvar sem assinatura?',
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Salvar sem assinatura', onPress: () => doSave() },
        ]
      );
      return;
    }

    doSave();
  };

  const doSave = async () => {
    if (!user) return;
    setSaving(true);
    try {
      const anamnesis = await saveAnamnesis({
        patient_id: patientId,
        dentist_id: user.id,
        answers,
        signature_base64: signature || undefined,
        device_info: `iPad · ${new Date().toLocaleDateString('pt-BR')}`,
      });

      if (anamnesis && patient) {
        // Gerar PDF
        const pdf = await generateAnamnesisPDF(
          anamnesis,
          patient.full_name,
          user.full_name,
        );
        setPdfUri(pdf);
      }

      setSaved(true);
    } catch (e: any) {
      Alert.alert('Erro ao salvar', e.message || 'Tente novamente');
    } finally {
      setSaving(false);
    }
  };

  // Tela de sucesso após salvar
  if (saved && pdfUri) {
    return (
      <View style={styles.successContainer}>
        <View style={styles.successCard}>
          <Text style={styles.successEmoji}>✅</Text>
          <Text style={styles.successTitle}>Anamnese salva com sucesso!</Text>
          <Text style={styles.successSubtitle}>
            A ficha foi salva no prontuário de {patient?.full_name}
          </Text>

          {criticalAlerts.length > 0 && (
            <View style={styles.alertsBox}>
              <Text style={styles.alertsBoxTitle}>⚠️ Alertas identificados:</Text>
              {criticalAlerts.map(q => (
                <Text key={q.key} style={styles.alertItem}>• {q.label}</Text>
              ))}
            </View>
          )}

          <View style={styles.successActions}>
            <Button
              label="🖨️ Imprimir"
              onPress={() => printAnamnesis(pdfUri)}
              variant="primary" fullWidth size="lg"
            />
            <Button
              label="📤 Compartilhar / WhatsApp"
              onPress={() => shareAnamnesis(pdfUri, patient?.full_name || 'Paciente')}
              variant="secondary" fullWidth size="lg"
            />
            <Button
              label="Voltar ao prontuário"
              onPress={() => navigation.goBack()}
              variant="ghost" fullWidth size="lg"
            />
          </View>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenHeader
        title="Anamnese"
        subtitle={patient?.full_name || 'Carregando...'}
        onBack={() => navigation.goBack()}
      />

      {/* Barra de progresso */}
      <View style={styles.progressContainer}>
        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: `${progress}%` }]} />
        </View>
        <Text style={styles.progressText}>{progress}% respondido</Text>
      </View>

      {/* Navegação por seção */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.sectionNav}
        contentContainerStyle={{ paddingHorizontal: Spacing.base }}
      >
        {sectionNames.map((sec, i) => (
          <TouchableOpacity
            key={sec}
            style={[styles.sectionNavItem, currentSection === sec && styles.sectionNavItemActive]}
            onPress={() => setCurrentSection(sec)}
          >
            <Text style={[styles.sectionNavText, currentSection === sec && styles.sectionNavTextActive]}>
              {sec}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView
        ref={scrollRef}
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {/* Instrução para o paciente */}
        <View style={styles.instructionBox}>
          <Text style={styles.instructionTitle}>📋 Instruções ao paciente</Text>
          <Text style={styles.instructionText}>
            Por favor, responda todas as perguntas abaixo com honestidade. As informações são
            confidenciais e essenciais para garantir um atendimento seguro. Ao final, assine
            com o dedo ou Apple Pencil na área indicada.
          </Text>
        </View>

        {/* Seções de perguntas */}
        {sectionNames.map((sectionName) => (
          <View key={sectionName} style={styles.sectionBlock}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>{sectionName}</Text>
            </View>

            {sections[sectionName].map(question => {
              if (question.type === 'yesno') {
                return (
                  <YesNoQuestion
                    key={question.key}
                    question={question}
                    value={answers[question.key] ?? null}
                    followUpValue={answers[question.followUp?.key || ''] || ''}
                    onChange={(v) => setAnswer(question.key, v)}
                    onFollowUpChange={question.followUp
                      ? (v) => setAnswer(question.followUp!.key, v)
                      : undefined
                    }
                  />
                );
              }
              if (question.type === 'text') {
                return (
                  <TextQuestion
                    key={question.key}
                    question={question}
                    value={answers[question.key] || ''}
                    onChange={(v) => setAnswer(question.key, v)}
                  />
                );
              }
              return null;
            })}
          </View>
        ))}

        {/* Resumo de alertas críticos */}
        {criticalAlerts.length > 0 && (
          <View style={styles.criticalSummary}>
            <Text style={styles.criticalSummaryTitle}>⚠️ Atenção — Condições críticas identificadas:</Text>
            {criticalAlerts.map(q => (
              <View key={q.key} style={styles.criticalSummaryItem}>
                <Text style={styles.criticalSummaryText}>• {q.label}</Text>
                {answers[q.followUp?.key || ''] && (
                  <Text style={styles.criticalSummaryDetail}>
                    → {answers[q.followUp!.key]}
                  </Text>
                )}
              </View>
            ))}
          </View>
        )}

        {/* ÁREA DE ASSINATURA */}
        <View style={styles.signatureSection}>
          <Text style={styles.signatureSectionTitle}>✍️ Assinatura Digital</Text>
          <Text style={styles.signatureSectionText}>
            Ao assinar abaixo, o paciente declara que as informações fornecidas são
            verdadeiras e completa e autoriza a realização do tratamento proposto,
            conforme a Lei 14.063/2020 sobre assinatura eletrônica em saúde.
          </Text>
          <View style={styles.signatureWrapper}>
            <SignatureCanvas
              onSignatureChange={setSignature}
              height={220}
            />
          </View>
          {signature && (
            <View style={styles.signatureConfirmation}>
              <Text style={styles.signatureConfirmationText}>
                ✅ Assinado digitalmente em {new Date().toLocaleDateString('pt-BR')} às {new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
              </Text>
            </View>
          )}
        </View>

        {/* Botão salvar */}
        <View style={styles.saveSection}>
          <Button
            label={saving ? 'Salvando...' : '💾 Salvar Anamnese'}
            onPress={handleSave}
            loading={saving}
            fullWidth size="lg"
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
  content: { paddingBottom: Spacing.xxxl * 2 },

  // Progresso
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.white,
    gap: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  progressBar: {
    flex: 1, height: 6, backgroundColor: Colors.divider,
    borderRadius: Radius.full, overflow: 'hidden',
  },
  progressFill: {
    height: '100%', backgroundColor: Colors.success,
    borderRadius: Radius.full,
  },
  progressText: {
    fontSize: Typography.xs, fontWeight: Typography.semibold,
    color: Colors.textSecondary, width: 80, textAlign: 'right',
  },

  // Navegação de seção
  sectionNav: {
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
    maxHeight: 44,
  },
  sectionNavItem: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    marginRight: Spacing.xs,
    borderRadius: Radius.full,
    backgroundColor: Colors.background,
    marginVertical: Spacing.xs,
  },
  sectionNavItemActive: { backgroundColor: Colors.primary },
  sectionNavText: {
    fontSize: 11, fontWeight: Typography.semibold,
    color: Colors.textSecondary,
  },
  sectionNavTextActive: { color: Colors.white },

  // Instrução
  instructionBox: {
    backgroundColor: Colors.primaryFade,
    borderLeftWidth: 4, borderLeftColor: Colors.primary,
    padding: Spacing.base,
    margin: Spacing.base,
    borderRadius: Radius.sm,
  },
  instructionTitle: {
    fontSize: Typography.sm, fontWeight: Typography.bold,
    color: Colors.primary, marginBottom: Spacing.xs,
  },
  instructionText: {
    fontSize: Typography.sm, color: Colors.textSecondary, lineHeight: 20,
  },

  // Seção de perguntas
  sectionBlock: { marginBottom: Spacing.sm },
  sectionHeader: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
  },
  sectionTitle: {
    fontSize: Typography.sm, fontWeight: Typography.bold,
    color: Colors.white, textTransform: 'uppercase', letterSpacing: 0.5,
  },

  // Pergunta sim/não
  questionBlock: {
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
    backgroundColor: Colors.white,
  },
  questionCritical: {
    backgroundColor: Colors.dangerLight,
    borderLeftWidth: 3,
    borderLeftColor: Colors.danger,
  },
  questionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  questionText: {
    flex: 1,
    fontSize: Typography.sm,
    color: Colors.textPrimary,
    lineHeight: 20,
  },
  questionTextCritical: { color: Colors.danger },
  yesNoButtons: { flexDirection: 'row', gap: Spacing.xs },
  answerBtn: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.full,
    borderWidth: 1.5,
    borderColor: Colors.border,
    minWidth: 52,
    alignItems: 'center',
  },
  answerBtnYes: {
    backgroundColor: Colors.danger,
    borderColor: Colors.danger,
  },
  answerBtnNo: {
    backgroundColor: Colors.success,
    borderColor: Colors.success,
  },
  answerBtnText: {
    fontSize: 12,
    fontWeight: Typography.bold,
    color: Colors.textSecondary,
  },
  answerBtnTextActive: { color: Colors.white },

  // Follow-up
  followUpContainer: {
    marginTop: Spacing.sm,
    backgroundColor: Colors.background,
    borderRadius: Radius.sm,
    padding: Spacing.sm,
    borderLeftWidth: 3,
    borderLeftColor: Colors.danger,
  },
  followUpLabel: {
    fontSize: Typography.xs,
    fontWeight: Typography.semibold,
    color: Colors.danger,
    marginBottom: Spacing.xs,
  },
  followUpInput: {
    fontSize: Typography.sm,
    color: Colors.textPrimary,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    padding: Spacing.sm,
    backgroundColor: Colors.white,
    minHeight: 60,
    textAlignVertical: 'top',
  },

  // Pergunta texto
  textAreaInput: {
    marginTop: Spacing.sm,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: Spacing.md,
    fontSize: Typography.sm,
    color: Colors.textPrimary,
    backgroundColor: Colors.white,
    minHeight: 80,
    textAlignVertical: 'top',
  },

  // Resumo crítico
  criticalSummary: {
    margin: Spacing.base,
    backgroundColor: Colors.dangerLight,
    borderRadius: Radius.lg,
    padding: Spacing.base,
    borderWidth: 1,
    borderColor: Colors.danger + '40',
  },
  criticalSummaryTitle: {
    fontSize: Typography.sm, fontWeight: Typography.bold,
    color: Colors.danger, marginBottom: Spacing.sm,
  },
  criticalSummaryItem: { marginBottom: Spacing.xs },
  criticalSummaryText: { fontSize: Typography.sm, color: Colors.danger },
  criticalSummaryDetail: {
    fontSize: Typography.xs, color: Colors.textSecondary,
    marginLeft: Spacing.base, marginTop: 2,
  },

  // Assinatura
  signatureSection: {
    margin: Spacing.base,
    backgroundColor: Colors.white,
    borderRadius: Radius.lg,
    padding: Spacing.base,
    ...Shadows.sm,
  },
  signatureSectionTitle: {
    fontSize: Typography.lg, fontWeight: Typography.bold,
    color: Colors.textPrimary, marginBottom: Spacing.sm,
  },
  signatureSectionText: {
    fontSize: Typography.xs, color: Colors.textSecondary,
    lineHeight: 18, marginBottom: Spacing.base,
  },
  signatureWrapper: {
    borderRadius: Radius.md,
    overflow: 'hidden',
  },
  signatureConfirmation: {
    marginTop: Spacing.sm,
    backgroundColor: Colors.successLight,
    borderRadius: Radius.sm,
    padding: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.success + '40',
  },
  signatureConfirmationText: {
    fontSize: Typography.xs,
    color: Colors.success,
    fontWeight: Typography.semibold,
    textAlign: 'center',
  },

  // Salvar
  saveSection: {
    padding: Spacing.base,
    gap: Spacing.sm,
  },

  // Tela de sucesso
  successContainer: {
    flex: 1,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  successCard: {
    backgroundColor: Colors.white,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    width: '100%',
    alignItems: 'center',
    ...Shadows.lg,
  },
  successEmoji: { fontSize: 56, marginBottom: Spacing.md },
  successTitle: {
    fontSize: Typography.xl, fontWeight: Typography.heavy,
    color: Colors.textPrimary, textAlign: 'center',
  },
  successSubtitle: {
    fontSize: Typography.sm, color: Colors.textSecondary,
    textAlign: 'center', marginTop: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  alertsBox: {
    width: '100%',
    backgroundColor: Colors.dangerLight,
    borderRadius: Radius.md,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.danger + '40',
  },
  alertsBoxTitle: {
    fontSize: Typography.sm, fontWeight: Typography.bold,
    color: Colors.danger, marginBottom: Spacing.xs,
  },
  alertItem: {
    fontSize: Typography.xs, color: Colors.danger,
    marginTop: 4, lineHeight: 18,
  },
  successActions: { width: '100%', gap: Spacing.sm },
});
