// src/components/Odontogram.tsx
// Odontograma interativo — toque em cada dente para registrar condição

import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  ScrollView, Modal, Dimensions,
} from 'react-native';
import {
  Odontogram as OdontogramType, ToothData, ToothCondition,
  ADULT_TEETH, CHILD_TEETH, TOOTH_CONDITION_CONFIG,
} from '../services/clinicalService';
import { Colors, Typography, Spacing, Radius, Shadows } from '../theme';

const { width } = Dimensions.get('window');
const TOOTH_SIZE = Math.floor((width - Spacing.base * 2 - 32) / 8) - 2;

interface Props {
  odontogram: OdontogramType;
  onChange: (updated: OdontogramType) => void;
  mode?: 'adult' | 'child';
  readOnly?: boolean;
}

// ========================
// TOOLTIP DE DENTE
// ========================
function ToothModal({
  toothNumber,
  toothData,
  onSave,
  onClose,
}: {
  toothNumber: number;
  toothData: ToothData;
  onSave: (data: ToothData) => void;
  onClose: () => void;
}) {
  const [condition, setCondition] = useState<ToothCondition>(toothData.condition || 'healthy');
  const [notes, setNotes] = useState(toothData.notes || '');

  return (
    <Modal visible transparent animationType="fade">
      <TouchableOpacity style={styles.overlay} onPress={onClose} activeOpacity={1}>
        <TouchableOpacity activeOpacity={1} style={styles.modal}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Dente {toothNumber}</Text>
            <TouchableOpacity onPress={onClose} style={styles.modalCloseBtn}>
              <Text style={styles.modalCloseText}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Condição atual */}
          <Text style={styles.modalSectionLabel}>CONDIÇÃO</Text>
          <View style={styles.conditionsGrid}>
            {(Object.keys(TOOTH_CONDITION_CONFIG) as ToothCondition[]).map(cond => {
              const cfg = TOOTH_CONDITION_CONFIG[cond];
              const selected = condition === cond;
              return (
                <TouchableOpacity
                  key={cond}
                  style={[
                    styles.conditionBtn,
                    { borderColor: cfg.color, backgroundColor: selected ? cfg.color : cfg.bgColor },
                  ]}
                  onPress={() => setCondition(cond)}
                >
                  <Text style={[styles.conditionIcon, selected && { color: Colors.white }]}>
                    {cfg.icon}
                  </Text>
                  <Text style={[
                    styles.conditionLabel,
                    { color: selected ? Colors.white : cfg.color },
                  ]}>
                    {cfg.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Observação */}
          <Text style={[styles.modalSectionLabel, { marginTop: Spacing.md }]}>OBSERVAÇÃO</Text>
          <View style={styles.notesInput}>
            <Text
              style={styles.notesText}
              onPress={() => {/* abre teclado */}}
            >
              {notes || 'Toque para adicionar observação...'}
            </Text>
          </View>

          {/* Botões */}
          <View style={styles.modalActions}>
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={onClose}
            >
              <Text style={styles.cancelBtnText}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.saveBtn, { backgroundColor: TOOTH_CONDITION_CONFIG[condition].color }]}
              onPress={() => { onSave({ condition, notes }); onClose(); }}
            >
              <Text style={styles.saveBtnText}>Salvar</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

// ========================
// COMPONENTE: DENTE ÚNICO
// ========================
function Tooth({
  number,
  data,
  onPress,
  readOnly,
  isUpper,
}: {
  number: number;
  data?: ToothData;
  onPress: () => void;
  readOnly?: boolean;
  isUpper: boolean;
}) {
  const condition = data?.condition || 'healthy';
  const cfg = TOOTH_CONDITION_CONFIG[condition];

  const isMolar = [6, 7, 8].includes(number % 10) || number % 10 === 6;
  const isIncisor = [1, 2].includes(number % 10);

  return (
    <TouchableOpacity
      style={[
        styles.tooth,
        {
          backgroundColor: cfg.bgColor,
          borderColor: cfg.color,
          width: TOOTH_SIZE,
          height: TOOTH_SIZE,
          borderRadius: isIncisor ? Radius.sm : isMolar ? 4 : Radius.sm,
        },
        condition !== 'healthy' && styles.toothModified,
      ]}
      onPress={readOnly ? undefined : onPress}
      activeOpacity={readOnly ? 1 : 0.7}
    >
      <Text style={[styles.toothIcon, { color: cfg.color, fontSize: condition === 'healthy' ? 8 : 12 }]}>
        {condition === 'healthy' ? '' : cfg.icon}
      </Text>
      <Text style={[styles.toothNumber, { color: condition === 'healthy' ? Colors.textMuted : cfg.color }]}>
        {number}
      </Text>
    </TouchableOpacity>
  );
}

// ========================
// ODONTOGRAMA PRINCIPAL
// ========================
export default function OdontogramComponent({
  odontogram,
  onChange,
  mode = 'adult',
  readOnly = false,
}: Props) {
  const [selectedTooth, setSelectedTooth] = useState<number | null>(null);
  const teeth = mode === 'adult' ? ADULT_TEETH : CHILD_TEETH;

  const handleToothPress = (number: number) => {
    if (!readOnly) setSelectedTooth(number);
  };

  const handleSaveTooth = (toothNumber: number, data: ToothData) => {
    onChange({ ...odontogram, [toothNumber]: data });
  };

  const renderRow = (toothNumbers: number[], isUpper: boolean, reverse = false) => {
    const ordered = reverse ? [...toothNumbers].reverse() : toothNumbers;
    return (
      <View style={styles.toothRow}>
        {ordered.map(num => (
          <Tooth
            key={num}
            number={num}
            data={odontogram[num]}
            onPress={() => handleToothPress(num)}
            readOnly={readOnly}
            isUpper={isUpper}
          />
        ))}
      </View>
    );
  };

  // Contar condições para o resumo
  const conditionCounts = Object.values(odontogram).reduce((acc, tooth) => {
    const c = tooth.condition;
    acc[c] = (acc[c] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  return (
    <View style={styles.container}>
      {/* Seletor adulto / infantil */}
      <View style={styles.modeRow}>
        <Text style={styles.modeLabel}>
          {mode === 'adult' ? '🦷 Dentição Permanente (Adulto)' : '🍼 Dentição Decídua (Infantil)'}
        </Text>
      </View>

      {/* Grade do odontograma */}
      <View style={styles.odontogram}>
        {/* Superior */}
        <View style={styles.arch}>
          <Text style={styles.archLabel}>SUPERIOR</Text>
          <View style={styles.archRow}>
            {/* Quadrante 1 — superior direito */}
            <View style={styles.quadrant}>
              {renderRow(teeth.upperRight, true, true)}
            </View>
            <View style={styles.midLine} />
            {/* Quadrante 2 — superior esquerdo */}
            <View style={styles.quadrant}>
              {renderRow(teeth.upperLeft, true)}
            </View>
          </View>
        </View>

        {/* Linha horizontal central */}
        <View style={styles.centerLine} />

        {/* Inferior */}
        <View style={styles.arch}>
          <View style={styles.archRow}>
            {/* Quadrante 4 — inferior direito */}
            <View style={styles.quadrant}>
              {renderRow(teeth.lowerRight, false, true)}
            </View>
            <View style={styles.midLine} />
            {/* Quadrante 3 — inferior esquerdo */}
            <View style={styles.quadrant}>
              {renderRow(teeth.lowerLeft, false)}
            </View>
          </View>
          <Text style={styles.archLabel}>INFERIOR</Text>
        </View>

        {/* Labels direito/esquerdo */}
        <View style={styles.sideLabels}>
          <Text style={styles.sideLabel}>← DIREITO</Text>
          <Text style={styles.sideLabel}>ESQUERDO →</Text>
        </View>
      </View>

      {/* Legenda */}
      <View style={styles.legend}>
        <Text style={styles.legendTitle}>Legenda</Text>
        <View style={styles.legendGrid}>
          {(Object.entries(TOOTH_CONDITION_CONFIG) as [ToothCondition, any][])
            .filter(([key]) => key !== 'healthy')
            .map(([key, cfg]) => (
              <View key={key} style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: cfg.color }]}>
                  <Text style={styles.legendIcon}>{cfg.icon}</Text>
                </View>
                <Text style={styles.legendLabel}>{cfg.label}</Text>
                {conditionCounts[key] && (
                  <Text style={[styles.legendCount, { color: cfg.color }]}>
                    ({conditionCounts[key]})
                  </Text>
                )}
              </View>
            ))}
        </View>
      </View>

      {/* Resumo */}
      {Object.keys(conditionCounts).length > 0 && (
        <View style={styles.summary}>
          <Text style={styles.summaryTitle}>📊 Resumo do odontograma</Text>
          {(Object.entries(conditionCounts) as [string, number][]).map(([cond, count]) => {
            const cfg = TOOTH_CONDITION_CONFIG[cond as ToothCondition];
            if (!cfg || cond === 'healthy') return null;
            return (
              <Text key={cond} style={[styles.summaryItem, { color: cfg.color }]}>
                {cfg.icon} {cfg.label}: {count} dente{count > 1 ? 's' : ''}
              </Text>
            );
          })}
        </View>
      )}

      {/* Modal de edição do dente */}
      {selectedTooth !== null && (
        <ToothModal
          toothNumber={selectedTooth}
          toothData={odontogram[selectedTooth] || { condition: 'healthy' }}
          onSave={(data) => handleSaveTooth(selectedTooth, data)}
          onClose={() => setSelectedTooth(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%' },

  // Modo
  modeRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  modeLabel: {
    fontSize: Typography.sm,
    fontWeight: Typography.semibold,
    color: Colors.primary,
  },

  // Odontograma
  odontogram: {
    backgroundColor: Colors.white,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  arch: { alignItems: 'center' },
  archLabel: {
    fontSize: 9,
    fontWeight: Typography.bold,
    color: Colors.textMuted,
    letterSpacing: 1,
    marginVertical: Spacing.xs,
  },
  archRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  quadrant: { flexDirection: 'row', gap: 2 },
  midLine: {
    width: 2,
    height: TOOTH_SIZE * 1.5,
    backgroundColor: Colors.primary,
    marginHorizontal: Spacing.xs,
    borderRadius: 1,
  },
  centerLine: {
    height: 2,
    backgroundColor: Colors.primary,
    marginVertical: Spacing.xs,
    marginHorizontal: Spacing.md,
    borderRadius: 1,
  },
  sideLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: Spacing.xs,
  },
  sideLabel: {
    fontSize: 9,
    color: Colors.textMuted,
    letterSpacing: 0.5,
  },

  // Dente
  toothRow: { flexDirection: 'row', gap: 2 },
  tooth: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    margin: 1,
  },
  toothModified: {
    borderWidth: 2,
    ...Shadows.sm,
  },
  toothIcon: {
    fontWeight: Typography.bold,
    lineHeight: 14,
  },
  toothNumber: {
    fontSize: 7,
    fontWeight: Typography.semibold,
    lineHeight: 10,
  },

  // Legenda
  legend: {
    marginTop: Spacing.md,
    padding: Spacing.md,
    backgroundColor: Colors.background,
    borderRadius: Radius.md,
  },
  legendTitle: {
    fontSize: Typography.xs,
    fontWeight: Typography.bold,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  legendGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    width: '45%',
  },
  legendDot: {
    width: 18,
    height: 18,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legendIcon: { color: Colors.white, fontSize: 9, fontWeight: Typography.bold },
  legendLabel: { fontSize: 10, color: Colors.textSecondary, flex: 1 },
  legendCount: { fontSize: 10, fontWeight: Typography.bold },

  // Resumo
  summary: {
    marginTop: Spacing.sm,
    padding: Spacing.md,
    backgroundColor: Colors.primaryFade,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.primary + '30',
  },
  summaryTitle: {
    fontSize: Typography.sm,
    fontWeight: Typography.bold,
    color: Colors.primary,
    marginBottom: Spacing.xs,
  },
  summaryItem: {
    fontSize: Typography.xs,
    fontWeight: Typography.medium,
    marginTop: 3,
  },

  // Modal do dente
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  modal: {
    backgroundColor: Colors.white,
    borderRadius: Radius.xl,
    width: '100%',
    maxWidth: 500,
    padding: Spacing.xl,
    ...Shadows.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  modalTitle: {
    fontSize: Typography.xl,
    fontWeight: Typography.heavy,
    color: Colors.textPrimary,
  },
  modalCloseBtn: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: Colors.background,
    alignItems: 'center', justifyContent: 'center',
  },
  modalCloseText: { fontSize: 16, color: Colors.textSecondary },
  modalSectionLabel: {
    fontSize: 11, fontWeight: Typography.bold,
    color: Colors.textMuted, letterSpacing: 0.8,
    marginBottom: Spacing.sm,
  },
  conditionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  conditionBtn: {
    width: '30%',
    borderWidth: 2,
    borderRadius: Radius.md,
    padding: Spacing.sm,
    alignItems: 'center',
    gap: 4,
  },
  conditionIcon: { fontSize: 18, fontWeight: Typography.bold },
  conditionLabel: { fontSize: 10, fontWeight: Typography.semibold, textAlign: 'center' },
  notesInput: {
    borderWidth: 1.5, borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: Spacing.md,
    minHeight: 60,
    backgroundColor: Colors.background,
  },
  notesText: { fontSize: Typography.sm, color: Colors.textMuted },
  modalActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.lg,
  },
  cancelBtn: {
    flex: 1, height: 48,
    borderRadius: Radius.md,
    borderWidth: 1.5, borderColor: Colors.border,
    alignItems: 'center', justifyContent: 'center',
  },
  cancelBtnText: { color: Colors.textSecondary, fontWeight: Typography.medium },
  saveBtn: {
    flex: 2, height: 48,
    borderRadius: Radius.md,
    alignItems: 'center', justifyContent: 'center',
  },
  saveBtnText: { color: Colors.white, fontWeight: Typography.bold, fontSize: Typography.base },
});
