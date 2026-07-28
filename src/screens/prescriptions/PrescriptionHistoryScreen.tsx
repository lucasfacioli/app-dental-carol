// src/screens/prescriptions/PrescriptionHistoryScreen.tsx
// Histórico de receitas e documentos do paciente

import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  Alert, ActivityIndicator,
} from 'react-native';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  getPrescriptionsByPatient, generatePrescriptionPDF,
  printPrescription, sharePrescription,
  PRESCRIPTION_TYPE_CONFIG, Prescription, MedicationItem,
} from '../../services/prescriptionService';
import { getPatientById } from '../../services/patientService';
import { Colors, Typography, Spacing, Radius, Shadows } from '../../theme';
import { ScreenHeader, Badge } from '../../components/UI';
import { Patient } from '../../services/supabase';

function PrescriptionCard({
  prescription,
  onPrint,
  onShare,
  onReuse,
}: {
  prescription: Prescription & { dentist?: any };
  onPrint: () => void;
  onShare: () => void;
  onReuse: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const cfg = PRESCRIPTION_TYPE_CONFIG[prescription.type];
  const date = format(new Date(prescription.created_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR });
  const meds = prescription.medications as MedicationItem[];
  const isMed = !['certificate', 'declaration', 'referral'].includes(prescription.type);

  return (
    <View style={[styles.card, { borderLeftColor: cfg.color }]}>
      <TouchableOpacity onPress={() => setExpanded(!expanded)} activeOpacity={0.85}>
        <View style={styles.cardHeader}>
          <View style={[styles.typeIcon, { backgroundColor: cfg.bgColor }]}>
            <Text style={{ fontSize: 20 }}>{cfg.emoji}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.cardType, { color: cfg.color }]}>{cfg.label}</Text>
            <Text style={styles.cardDate}>{date}</Text>
            {prescription.dentist?.full_name && (
              <Text style={styles.cardDentist}>👨‍⚕️ {prescription.dentist.full_name}</Text>
            )}
            {isMed && meds.length > 0 && (
              <Text style={styles.cardPreview} numberOfLines={1}>
                {meds.map(m => m.name).join(', ')}
              </Text>
            )}
          </View>
          <Text style={styles.expandIcon}>{expanded ? '▲' : '▼'}</Text>
        </View>
      </TouchableOpacity>

      {expanded && (
        <View style={styles.cardBody}>
          {isMed ? (
            meds.map((med, i) => (
              <View key={i} style={styles.medRow}>
                <View style={styles.medRowNum}>
                  <Text style={styles.medRowNumText}>{i + 1}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.medName}>{med.name} {med.dosage} — {med.form}</Text>
                  <Text style={styles.medPosology}>
                    {med.frequency} · {med.duration} · {med.quantity}
                  </Text>
                  {med.instructions && (
                    <Text style={styles.medInstructions}>{med.instructions}</Text>
                  )}
                </View>
              </View>
            ))
          ) : (
            <Text style={styles.certText}>{prescription.certificate_text}</Text>
          )}

          {prescription.instructions && (
            <View style={styles.instructionsBox}>
              <Text style={styles.instructionsLabel}>Orientações gerais:</Text>
              <Text style={styles.instructionsText}>{prescription.instructions}</Text>
            </View>
          )}

          <View style={styles.cardActions}>
            <TouchableOpacity style={styles.cardAction} onPress={onPrint}>
              <Text style={styles.cardActionIcon}>🖨️</Text>
              <Text style={styles.cardActionText}>Imprimir</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.cardAction} onPress={onShare}>
              <Text style={styles.cardActionIcon}>📤</Text>
              <Text style={styles.cardActionText}>Compartilhar</Text>
            </TouchableOpacity>
            {isMed && (
              <TouchableOpacity
                style={[styles.cardAction, { backgroundColor: Colors.primaryFade }]}
                onPress={onReuse}
              >
                <Text style={styles.cardActionIcon}>🔁</Text>
                <Text style={[styles.cardActionText, { color: Colors.primary }]}>Reutilizar</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}
    </View>
  );
}

export default function PrescriptionHistoryScreen({ route, navigation }: any) {
  const { patientId } = route.params;
  const [patient, setPatient] = useState<Patient | null>(null);
  const [prescriptions, setPrescriptions] = useState<(Prescription & { dentist?: any })[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState<string>('');

  useEffect(() => { loadData(); }, [patientId]);

  const loadData = async () => {
    setLoading(true);
    const [p, presc] = await Promise.all([
      getPatientById(patientId),
      getPrescriptionsByPatient(patientId),
    ]);
    setPatient(p);
    setPrescriptions(presc as any);
    setLoading(false);
  };

  const handlePrint = async (p: Prescription) => {
    try {
      const pdf = await generatePrescriptionPDF(p as any);
      await printPrescription(pdf);
    } catch { Alert.alert('Erro', 'Não foi possível gerar o PDF'); }
  };

  const handleShare = async (p: Prescription) => {
    try {
      const pdf = await generatePrescriptionPDF(p as any);
      await sharePrescription(pdf, patient?.full_name || '', p.type);
    } catch { Alert.alert('Erro', 'Não foi possível compartilhar'); }
  };

  const filtered = filterType
    ? prescriptions.filter(p => p.type === filterType)
    : prescriptions;

  if (loading) return (
    <View style={[styles.container, { alignItems: 'center', justifyContent: 'center' }]}>
      <ActivityIndicator size="large" color={Colors.primary} />
    </View>
  );

  const types = [...new Set(prescriptions.map(p => p.type))];

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Receitas e Documentos"
        subtitle={patient?.full_name || ''}
        onBack={() => navigation.goBack()}
        rightAction={{
          label: 'Nova',
          icon: '＋',
          onPress: () => navigation.navigate('PrescriptionForm', { patientId }),
        }}
      />

      <ScrollView contentContainerStyle={styles.content}>

        {/* Filtros */}
        {types.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filters}>
            <TouchableOpacity
              style={[styles.filterBtn, !filterType && styles.filterBtnActive]}
              onPress={() => setFilterType('')}
            >
              <Text style={[styles.filterBtnText, !filterType && styles.filterBtnTextActive]}>
                Todos ({prescriptions.length})
              </Text>
            </TouchableOpacity>
            {types.map(t => {
              const cfg = PRESCRIPTION_TYPE_CONFIG[t as keyof typeof PRESCRIPTION_TYPE_CONFIG];
              const count = prescriptions.filter(p => p.type === t).length;
              return (
                <TouchableOpacity
                  key={t}
                  style={[styles.filterBtn, filterType === t && { backgroundColor: cfg.color, borderColor: cfg.color }]}
                  onPress={() => setFilterType(filterType === t ? '' : t)}
                >
                  <Text style={[styles.filterBtnText, filterType === t && { color: Colors.white }]}>
                    {cfg.emoji} {cfg.label} ({count})
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {filtered.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>💊</Text>
            <Text style={styles.emptyTitle}>Nenhuma receita encontrada</Text>
            <Text style={styles.emptySubtitle}>
              Toque em "Nova" para criar o primeiro documento
            </Text>
          </View>
        ) : (
          filtered.map(p => (
            <PrescriptionCard
              key={p.id}
              prescription={p}
              onPrint={() => handlePrint(p)}
              onShare={() => handleShare(p)}
              onReuse={() => navigation.navigate('PrescriptionForm', {
                patientId,
                reuseMedications: p.medications,
                reuseType: p.type,
              })}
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

  filters: { marginBottom: Spacing.md },
  filterBtn: {
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs,
    borderRadius: Radius.full, borderWidth: 1.5, borderColor: Colors.border,
    backgroundColor: Colors.white, marginRight: Spacing.sm,
  },
  filterBtnActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  filterBtnText: { fontSize: 11, fontWeight: Typography.semibold, color: Colors.textSecondary },
  filterBtnTextActive: { color: Colors.white },

  card: {
    backgroundColor: Colors.white, borderRadius: Radius.lg,
    marginBottom: Spacing.md, borderLeftWidth: 4,
    overflow: 'hidden', ...Shadows.sm,
  },
  cardHeader: {
    flexDirection: 'row', alignItems: 'center',
    padding: Spacing.md, gap: Spacing.md,
  },
  typeIcon: {
    width: 44, height: 44, borderRadius: Radius.md,
    alignItems: 'center', justifyContent: 'center',
  },
  cardType: { fontSize: Typography.sm, fontWeight: Typography.bold },
  cardDate: { fontSize: Typography.xs, color: Colors.textSecondary, marginTop: 2 },
  cardDentist: { fontSize: Typography.xs, color: Colors.textSecondary, marginTop: 2 },
  cardPreview: { fontSize: Typography.xs, color: Colors.textMuted, marginTop: 4, fontStyle: 'italic' },
  expandIcon: { fontSize: 14, color: Colors.textMuted },

  cardBody: {
    padding: Spacing.md, paddingTop: 0,
    borderTopWidth: 1, borderTopColor: Colors.divider,
  },
  medRow: {
    flexDirection: 'row', gap: Spacing.sm,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  medRowNum: {
    width: 24, height: 24, borderRadius: 12,
    backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center',
    flexShrink: 0,
  },
  medRowNumText: { color: Colors.white, fontSize: 11, fontWeight: Typography.bold },
  medName: { fontSize: Typography.sm, fontWeight: Typography.semibold, color: Colors.textPrimary },
  medPosology: { fontSize: Typography.xs, color: Colors.textSecondary, marginTop: 2 },
  medInstructions: {
    fontSize: Typography.xs, color: Colors.textMuted,
    marginTop: 4, fontStyle: 'italic',
  },
  certText: {
    fontSize: Typography.sm, color: Colors.textPrimary,
    lineHeight: 22, paddingVertical: Spacing.md,
  },
  instructionsBox: {
    backgroundColor: Colors.background, borderRadius: Radius.sm,
    padding: Spacing.sm, marginTop: Spacing.sm,
  },
  instructionsLabel: {
    fontSize: Typography.xs, fontWeight: Typography.bold,
    color: Colors.textSecondary, marginBottom: 4,
  },
  instructionsText: { fontSize: Typography.xs, color: Colors.textPrimary, lineHeight: 18 },

  cardActions: {
    flexDirection: 'row', gap: Spacing.sm,
    marginTop: Spacing.md, flexWrap: 'wrap',
  },
  cardAction: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: Colors.background,
    borderRadius: Radius.md, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm,
  },
  cardActionIcon: { fontSize: 16 },
  cardActionText: { fontSize: Typography.xs, fontWeight: Typography.semibold, color: Colors.textSecondary },

  empty: {
    alignItems: 'center', padding: Spacing.xxxl,
    backgroundColor: Colors.white, borderRadius: Radius.lg, ...Shadows.sm,
  },
  emptyEmoji: { fontSize: 52, marginBottom: Spacing.md },
  emptyTitle: { fontSize: Typography.lg, fontWeight: Typography.bold, color: Colors.textPrimary },
  emptySubtitle: {
    fontSize: Typography.sm, color: Colors.textSecondary,
    textAlign: 'center', marginTop: Spacing.sm,
  },
});
