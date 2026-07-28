// src/screens/anamnesis/AnamnesisHistoryScreen.tsx
// Histórico de anamneses do paciente — ver, comparar, imprimir e atualizar

import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  ActivityIndicator, Alert,
} from 'react-native';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  getAnamnesisHistory, getCurrentAnamnesis,
  generateAnamnesisPDF, printAnamnesis, shareAnamnesis,
  isAnamnesisExpired, anamnesisExpiryDays,
  getAnamnesisQuestions, Anamnesis,
} from '../../services/anamnesisService';
import { getPatientById } from '../../services/patientService';
import { Colors, Typography, Spacing, Radius, Shadows } from '../../theme';
import { ScreenHeader, Card, Badge, Button } from '../../components/UI';
import { Patient } from '../../services/supabase';

// ========================
// CARD DE ANAMNESE
// ========================
function AnamnesisCard({
  anamnesis,
  isCurrent,
  onView,
  onPrint,
  onShare,
}: {
  anamnesis: Anamnesis & { dentist?: any };
  isCurrent: boolean;
  onView: () => void;
  onPrint: () => void;
  onShare: () => void;
}) {
  const date = format(new Date(anamnesis.created_at), "dd 'de' MMMM 'de' yyyy", { locale: ptBR });
  const time = format(new Date(anamnesis.created_at), 'HH:mm');
  const questions = getAnamnesisQuestions();
  const answers = anamnesis.answers as Record<string, any>;

  // Contar alertas críticos
  const criticalCount = questions.filter(q => q.critical && answers[q.key] === true).length;

  return (
    <View style={[styles.card, isCurrent && styles.cardCurrent]}>
      {/* Header */}
      <View style={styles.cardHeader}>
        <View style={{ flex: 1 }}>
          <View style={styles.cardBadgeRow}>
            {isCurrent && <Badge label="Atual" color={Colors.success} />}
            {anamnesis.signature_url && <Badge label="✍ Assinada" color={Colors.primary} />}
            {criticalCount > 0 && (
              <Badge label={`⚠️ ${criticalCount} alerta${criticalCount > 1 ? 's' : ''}`} color={Colors.danger} />
            )}
          </View>
          <Text style={styles.cardDate}>{date} às {time}</Text>
          {anamnesis.dentist?.full_name && (
            <Text style={styles.cardDentist}>👨‍⚕️ {anamnesis.dentist.full_name}</Text>
          )}
        </View>
      </View>

      {/* Preview de alertas críticos */}
      {criticalCount > 0 && (
        <View style={styles.cardAlerts}>
          {questions
            .filter(q => q.critical && answers[q.key] === true)
            .slice(0, 3)
            .map(q => (
              <Text key={q.key} style={styles.cardAlertItem}>⚠ {q.label}</Text>
            ))
          }
          {criticalCount > 3 && (
            <Text style={styles.cardAlertMore}>+ {criticalCount - 3} mais...</Text>
          )}
        </View>
      )}

      {/* Ações */}
      <View style={styles.cardActions}>
        <TouchableOpacity style={styles.cardAction} onPress={onView}>
          <Text style={styles.cardActionIcon}>👁️</Text>
          <Text style={styles.cardActionText}>Ver</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.cardAction} onPress={onPrint}>
          <Text style={styles.cardActionIcon}>🖨️</Text>
          <Text style={styles.cardActionText}>Imprimir</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.cardAction} onPress={onShare}>
          <Text style={styles.cardActionIcon}>📤</Text>
          <Text style={styles.cardActionText}>Compartilhar</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ========================
// VISUALIZADOR DE RESPOSTAS
// ========================
function AnamnesisViewer({ anamnesis, onClose }: { anamnesis: Anamnesis; onClose: () => void }) {
  const questions = getAnamnesisQuestions();
  const answers = anamnesis.answers as Record<string, any>;

  const sections = questions.reduce((acc, q) => {
    if (!acc[q.section]) acc[q.section] = [];
    acc[q.section].push(q);
    return acc;
  }, {} as Record<string, typeof questions>);

  return (
    <View style={styles.viewerOverlay}>
      <View style={styles.viewerSheet}>
        <View style={styles.viewerHeader}>
          <Text style={styles.viewerTitle}>Ficha de Anamnese</Text>
          <TouchableOpacity onPress={onClose} style={styles.viewerClose}>
            <Text style={styles.viewerCloseText}>✕</Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.viewerContent}>
          {Object.entries(sections).map(([sectionName, sectionQuestions]) => (
            <View key={sectionName} style={styles.viewerSection}>
              <Text style={styles.viewerSectionTitle}>{sectionName}</Text>
              {sectionQuestions.map(q => {
                const answer = answers[q.key];
                const isYes = answer === true;
                const isNo = answer === false;
                const isUnanswered = answer === undefined;
                if (q.type === 'text') {
                  return answer ? (
                    <View key={q.key} style={styles.viewerRow}>
                      <Text style={styles.viewerQuestion}>{q.label}</Text>
                      <Text style={styles.viewerAnswerText}>{answer}</Text>
                    </View>
                  ) : null;
                }
                return (
                  <View key={q.key} style={[
                    styles.viewerRow,
                    isYes && q.critical && styles.viewerRowCritical,
                  ]}>
                    <Text style={[
                      styles.viewerQuestion,
                      isYes && q.critical && styles.viewerQuestionCritical,
                    ]}>
                      {q.label}
                    </Text>
                    <Text style={[
                      styles.viewerAnswer,
                      isYes && { color: Colors.danger },
                      isNo && { color: Colors.success },
                      isUnanswered && { color: Colors.textMuted },
                    ]}>
                      {isYes ? '✓ SIM' : isNo ? '✗ NÃO' : '—'}
                    </Text>
                    {isYes && q.followUp && answers[q.followUp.key] && (
                      <Text style={styles.viewerFollowUp}>
                        → {answers[q.followUp.key]}
                      </Text>
                    )}
                  </View>
                );
              })}
            </View>
          ))}

          {anamnesis.signature_url && (
            <View style={styles.viewerSignature}>
              <Text style={styles.viewerSignatureLabel}>✍️ Assinado digitalmente em</Text>
              <Text style={styles.viewerSignatureDate}>
                {anamnesis.signed_at
                  ? format(new Date(anamnesis.signed_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })
                  : '—'}
              </Text>
            </View>
          )}
        </ScrollView>
      </View>
    </View>
  );
}

// ========================
// TELA PRINCIPAL
// ========================
export default function AnamnesisHistoryScreen({ route, navigation }: any) {
  const { patientId } = route.params;
  const [patient, setPatient] = useState<Patient | null>(null);
  const [history, setHistory] = useState<(Anamnesis & { dentist?: any })[]>([]);
  const [currentAnamnesis, setCurrentAnamnesis] = useState<Anamnesis | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewing, setViewing] = useState<Anamnesis | null>(null);

  useEffect(() => {
    loadData();
  }, [patientId]);

  const loadData = async () => {
    setLoading(true);
    const [p, h, current] = await Promise.all([
      getPatientById(patientId),
      getAnamnesisHistory(patientId),
      getCurrentAnamnesis(patientId),
    ]);
    setPatient(p);
    setHistory(h);
    setCurrentAnamnesis(current);
    setLoading(false);
  };

  const handlePrint = async (anamnesis: Anamnesis) => {
    if (!patient) return;
    try {
      const pdf = await generateAnamnesisPDF(anamnesis, patient.full_name, '');
      await printAnamnesis(pdf);
    } catch (e) {
      Alert.alert('Erro', 'Não foi possível gerar o PDF');
    }
  };

  const handleShare = async (anamnesis: Anamnesis) => {
    if (!patient) return;
    try {
      const pdf = await generateAnamnesisPDF(anamnesis, patient.full_name, '');
      await shareAnamnesis(pdf, patient.full_name);
    } catch (e) {
      Alert.alert('Erro', 'Não foi possível compartilhar');
    }
  };

  const expired = isAnamnesisExpired(currentAnamnesis);
  const daysLeft = anamnesisExpiryDays(currentAnamnesis);

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Anamnese"
        subtitle={patient?.full_name || ''}
        onBack={() => navigation.goBack()}
        rightAction={{
          label: 'Nova',
          icon: '＋',
          onPress: () => navigation.navigate('AnamnesisForm', { patientId }),
        }}
      />

      <ScrollView contentContainerStyle={styles.content}>

        {/* Status da anamnese */}
        {currentAnamnesis ? (
          <View style={[
            styles.statusBanner,
            { backgroundColor: expired ? Colors.dangerLight : daysLeft < 30 ? Colors.warningLight : Colors.successLight },
            { borderColor: expired ? Colors.danger : daysLeft < 30 ? Colors.warning : Colors.success },
          ]}>
            <Text style={[
              styles.statusIcon,
              { color: expired ? Colors.danger : daysLeft < 30 ? Colors.warning : Colors.success },
            ]}>
              {expired ? '⚠️' : daysLeft < 30 ? '🕐' : '✅'}
            </Text>
            <View style={{ flex: 1 }}>
              <Text style={[
                styles.statusText,
                { color: expired ? Colors.danger : daysLeft < 30 ? Colors.warning : Colors.success },
              ]}>
                {expired
                  ? 'Anamnese vencida — solicite atualização'
                  : daysLeft < 30
                  ? `Anamnese vence em ${daysLeft} dias`
                  : `Anamnese válida — vence em ${daysLeft} dias`}
              </Text>
            </View>
            {expired && (
              <TouchableOpacity
                style={styles.renewBtn}
                onPress={() => navigation.navigate('AnamnesisForm', { patientId })}
              >
                <Text style={styles.renewBtnText}>Atualizar</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <View style={[styles.statusBanner, { backgroundColor: Colors.warningLight, borderColor: Colors.warning }]}>
            <Text style={styles.statusIcon}>📋</Text>
            <Text style={[styles.statusText, { color: Colors.warning }]}>
              Paciente sem anamnese — preencha agora
            </Text>
          </View>
        )}

        {/* Botão nova anamnese */}
        {history.length === 0 && (
          <View style={styles.emptyState}>
            <Text style={styles.emptyEmoji}>📋</Text>
            <Text style={styles.emptyTitle}>Nenhuma anamnese registrada</Text>
            <Text style={styles.emptySubtitle}>Clique em "Nova" para iniciar a ficha do paciente</Text>
            <Button
              label="Iniciar Anamnese"
              onPress={() => navigation.navigate('AnamnesisForm', { patientId })}
              variant="primary" size="lg" icon="📋"
            />
          </View>
        )}

        {/* Histórico */}
        {history.map((anamnesis) => (
          <AnamnesisCard
            key={anamnesis.id}
            anamnesis={anamnesis}
            isCurrent={anamnesis.is_current}
            onView={() => setViewing(anamnesis)}
            onPrint={() => handlePrint(anamnesis)}
            onShare={() => handleShare(anamnesis)}
          />
        ))}

      </ScrollView>

      {/* Modal de visualização */}
      {viewing && (
        <AnamnesisViewer
          anamnesis={viewing}
          onClose={() => setViewing(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  center: { alignItems: 'center', justifyContent: 'center' },
  content: { padding: Spacing.base, paddingBottom: Spacing.xxxl * 2 },

  // Status
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.md,
    padding: Spacing.md,
    borderWidth: 1.5,
    marginBottom: Spacing.md,
    gap: Spacing.sm,
  },
  statusIcon: { fontSize: 22 },
  statusText: { fontSize: Typography.sm, fontWeight: Typography.semibold, flex: 1 },
  renewBtn: {
    backgroundColor: Colors.danger,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  renewBtnText: { color: Colors.white, fontSize: Typography.xs, fontWeight: Typography.bold },

  // Card
  card: {
    backgroundColor: Colors.white,
    borderRadius: Radius.lg,
    marginBottom: Spacing.md,
    overflow: 'hidden',
    ...Shadows.sm,
  },
  cardCurrent: { borderWidth: 2, borderColor: Colors.success },
  cardHeader: { padding: Spacing.base },
  cardBadgeRow: { flexDirection: 'row', gap: Spacing.xs, marginBottom: Spacing.xs },
  cardDate: { fontSize: Typography.sm, fontWeight: Typography.semibold, color: Colors.textPrimary },
  cardDentist: { fontSize: Typography.xs, color: Colors.textSecondary, marginTop: 4 },
  cardAlerts: {
    backgroundColor: Colors.dangerLight,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
  },
  cardAlertItem: { fontSize: Typography.xs, color: Colors.danger, marginBottom: 2 },
  cardAlertMore: { fontSize: Typography.xs, color: Colors.textMuted, marginTop: 4, fontStyle: 'italic' },
  cardActions: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  cardAction: {
    flex: 1, alignItems: 'center', paddingVertical: Spacing.sm,
    borderRightWidth: 1, borderRightColor: Colors.divider,
  },
  cardActionIcon: { fontSize: 18, marginBottom: 2 },
  cardActionText: { fontSize: 11, color: Colors.textSecondary, fontWeight: Typography.medium },

  // Empty
  emptyState: {
    alignItems: 'center', padding: Spacing.xxxl,
    backgroundColor: Colors.white, borderRadius: Radius.lg,
    marginBottom: Spacing.md, ...Shadows.sm,
  },
  emptyEmoji: { fontSize: 52, marginBottom: Spacing.md },
  emptyTitle: { fontSize: Typography.lg, fontWeight: Typography.bold, color: Colors.textPrimary },
  emptySubtitle: {
    fontSize: Typography.sm, color: Colors.textSecondary,
    textAlign: 'center', marginTop: Spacing.sm, marginBottom: Spacing.xl,
  },

  // Viewer
  viewerOverlay: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.6)', zIndex: 100,
  },
  viewerSheet: {
    position: 'absolute', top: 48, left: 16, right: 16, bottom: 16,
    backgroundColor: Colors.white, borderRadius: Radius.xl,
    overflow: 'hidden', ...Shadows.lg,
  },
  viewerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    padding: Spacing.base,
  },
  viewerTitle: { fontSize: Typography.lg, fontWeight: Typography.bold, color: Colors.white },
  viewerClose: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center', justifyContent: 'center',
  },
  viewerCloseText: { color: Colors.white, fontSize: 18 },
  viewerContent: { padding: Spacing.base },
  viewerSection: { marginBottom: Spacing.lg },
  viewerSectionTitle: {
    fontSize: Typography.sm, fontWeight: Typography.bold,
    color: Colors.primary, textTransform: 'uppercase',
    letterSpacing: 0.5, marginBottom: Spacing.sm,
    paddingBottom: Spacing.xs,
    borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  viewerRow: {
    paddingVertical: Spacing.xs,
    borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  viewerRowCritical: { backgroundColor: Colors.dangerLight, paddingHorizontal: Spacing.sm },
  viewerQuestion: { fontSize: Typography.sm, color: Colors.textPrimary, flex: 1 },
  viewerQuestionCritical: { color: Colors.danger, fontWeight: Typography.semibold },
  viewerAnswer: { fontSize: Typography.sm, fontWeight: Typography.bold, marginTop: 2 },
  viewerAnswerText: { fontSize: Typography.sm, color: Colors.textSecondary, marginTop: 2 },
  viewerFollowUp: { fontSize: Typography.xs, color: Colors.textSecondary, marginTop: 2, fontStyle: 'italic' },
  viewerSignature: {
    marginTop: Spacing.xl,
    padding: Spacing.md,
    backgroundColor: Colors.primaryFade,
    borderRadius: Radius.md,
    alignItems: 'center',
  },
  viewerSignatureLabel: { fontSize: Typography.xs, color: Colors.textSecondary },
  viewerSignatureDate: {
    fontSize: Typography.sm, fontWeight: Typography.bold,
    color: Colors.primary, marginTop: 4,
  },
});
