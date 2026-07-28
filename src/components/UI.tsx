// src/components/UI.tsx
// Componentes reutilizáveis em todo o aplicativo

import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, ActivityIndicator, Modal,
  ScrollView, Dimensions, Image,
} from 'react-native';
import { Colors, Typography, Spacing, Radius, Shadows } from '../theme';

const logo = require('../../assets/logo.png');

const { width, height } = Dimensions.get('window');

// ========================
// BOTÃO PRIMÁRIO
// ========================
interface ButtonProps {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  icon?: string;
  fullWidth?: boolean;
}

export function Button({
  label, onPress, loading, disabled,
  variant = 'primary', size = 'md', icon, fullWidth,
}: ButtonProps) {
  const bgColors = {
    primary: Colors.primary,
    secondary: Colors.accent,
    danger: Colors.danger,
    ghost: 'transparent',
  };
  const textColors = {
    primary: Colors.white,
    secondary: Colors.white,
    danger: Colors.white,
    ghost: Colors.primary,
  };
  const heights = { sm: 38, md: 48, lg: 56 };
  const fontSizes = { sm: Typography.sm, md: Typography.base, lg: Typography.md };

  return (
    <TouchableOpacity
      style={[
        styles.btn,
        { backgroundColor: bgColors[variant], height: heights[size] },
        variant === 'ghost' && styles.btnGhost,
        fullWidth && { width: '100%' },
        (disabled || loading) && styles.btnDisabled,
      ]}
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.85}
    >
      {loading ? (
        <ActivityIndicator color={textColors[variant]} size="small" />
      ) : (
        <View style={styles.btnInner}>
          {icon && <Text style={styles.btnIcon}>{icon}</Text>}
          <Text style={[styles.btnLabel, { color: textColors[variant], fontSize: fontSizes[size] }]}>
            {label}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

// ========================
// CAMPO DE TEXTO
// ========================
interface InputProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  required?: boolean;
  keyboardType?: any;
  autoCapitalize?: any;
  secureTextEntry?: boolean;
  multiline?: boolean;
  numberOfLines?: number;
  editable?: boolean;
  icon?: string;
  hint?: string;
  error?: string;
  onBlur?: () => void;
  returnKeyType?: any;
  onSubmitEditing?: () => void;
  maxLength?: number;
}

export function InputField({
  label, value, onChangeText, placeholder,
  required, keyboardType, autoCapitalize, secureTextEntry,
  multiline, numberOfLines, editable = true, icon, hint, error,
  onBlur, returnKeyType, onSubmitEditing, maxLength,
}: InputProps) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.inputGroup}>
      <Text style={styles.inputLabel}>
        {label}
        {required && <Text style={styles.required}> *</Text>}
      </Text>
      <View style={[
        styles.inputWrapper,
        focused && styles.inputFocused,
        !!error && styles.inputError,
        !editable && styles.inputDisabled,
        multiline && { height: (numberOfLines || 3) * 24 + 24, alignItems: 'flex-start' },
      ]}>
        {icon && <Text style={[styles.inputIcon, multiline && { marginTop: 12 }]}>{icon}</Text>}
        <TextInput
          style={[
            styles.textInput,
            multiline && { height: '100%', textAlignVertical: 'top', paddingTop: 4 },
          ]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder || `Digite ${label.toLowerCase()}`}
          placeholderTextColor={Colors.textMuted}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize || 'sentences'}
          secureTextEntry={secureTextEntry}
          multiline={multiline}
          numberOfLines={numberOfLines}
          editable={editable}
          onFocus={() => setFocused(true)}
          onBlur={() => { setFocused(false); onBlur?.(); }}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          maxLength={maxLength}
        />
      </View>
      {hint && !error && <Text style={styles.hint}>{hint}</Text>}
      {error && <Text style={styles.errorText}>⚠ {error}</Text>}
    </View>
  );
}

// ========================
// SELETOR (picker simples)
// ========================
interface SelectProps {
  label: string;
  value: string;
  options: { label: string; value: string }[];
  onSelect: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  icon?: string;
}

export function SelectField({ label, value, options, onSelect, placeholder, required, icon }: SelectProps) {
  const [open, setOpen] = useState(false);
  const selected = options.find(o => o.value === value);

  return (
    <View style={styles.inputGroup}>
      <Text style={styles.inputLabel}>
        {label}
        {required && <Text style={styles.required}> *</Text>}
      </Text>
      <TouchableOpacity
        style={styles.selectBtn}
        onPress={() => setOpen(true)}
        activeOpacity={0.8}
      >
        {icon && <Text style={styles.inputIcon}>{icon}</Text>}
        <Text style={[styles.selectText, !selected && { color: Colors.textMuted }]}>
          {selected?.label || placeholder || `Selecione ${label.toLowerCase()}`}
        </Text>
        <Text style={styles.selectArrow}>▾</Text>
      </TouchableOpacity>

      <Modal visible={open} transparent animationType="fade">
        <TouchableOpacity style={styles.modalOverlay} onPress={() => setOpen(false)} activeOpacity={1}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{label}</Text>
              <TouchableOpacity onPress={() => setOpen(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>
            <ScrollView>
              {options.map(opt => (
                <TouchableOpacity
                  key={opt.value}
                  style={[styles.optionRow, opt.value === value && styles.optionSelected]}
                  onPress={() => { onSelect(opt.value); setOpen(false); }}
                >
                  <Text style={[styles.optionText, opt.value === value && styles.optionTextSelected]}>
                    {opt.label}
                  </Text>
                  {opt.value === value && <Text style={styles.checkmark}>✓</Text>}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

// ========================
// SEÇÃO COM TÍTULO
// ========================
export function Section({ title, children, emoji }: { title: string; children: React.ReactNode; emoji?: string }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        {emoji && <Text style={styles.sectionEmoji}>{emoji}</Text>}
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      <View style={styles.sectionBody}>{children}</View>
    </View>
  );
}

// ========================
// BADGE DE STATUS
// ========================
export function Badge({ label, color }: { label: string; color: string }) {
  return (
    <View style={[styles.badge, { backgroundColor: color + '20', borderColor: color + '40' }]}>
      <Text style={[styles.badgeText, { color }]}>{label}</Text>
    </View>
  );
}

// ========================
// CARD SIMPLES
// ========================
export function Card({ children, style }: { children: React.ReactNode; style?: any }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

// ========================
// LINHA DE INFORMAÇÃO
// ========================
export function InfoRow({ icon, label, value }: { icon: string; label: string; value: string }) {
  if (!value) return null;
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoIcon}>{icon}</Text>
      <View style={styles.infoContent}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue}>{value}</Text>
      </View>
    </View>
  );
}

// ========================
// HEADER DE TELA
// ========================
export function ScreenHeader({
  title, subtitle, onBack, rightAction,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  rightAction?: { label: string; onPress: () => void; icon?: string };
}) {
  return (
    <View>
      <View style={styles.screenHeader}>
        <View style={styles.headerLeft}>
          {onBack && (
            <TouchableOpacity style={styles.backBtn} onPress={onBack}>
              <Text style={styles.backIcon}>←</Text>
            </TouchableOpacity>
          )}
          <View>
            <Text style={styles.headerTitle}>{title}</Text>
            {subtitle && <Text style={styles.headerSubtitle}>{subtitle}</Text>}
          </View>
        </View>
        <View style={styles.headerRightGroup}>
          {rightAction && (
            <TouchableOpacity style={styles.headerRightBtn} onPress={rightAction.onPress}>
              {rightAction.icon && <Text style={styles.headerRightIcon}>{rightAction.icon}</Text>}
              <Text style={styles.headerRightLabel}>{rightAction.label}</Text>
            </TouchableOpacity>
          )}
          <Image source={logo} style={styles.headerLogo} resizeMode="contain" />
        </View>
      </View>
      <View style={styles.headerAccentBar} />
    </View>
  );
}

// ========================
// ESTILOS
// ========================
const styles = StyleSheet.create({
  // Botão
  btn: {
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.sm,
  },
  btnGhost: {
    borderWidth: 1.5,
    borderColor: Colors.primary,
    shadowOpacity: 0,
    elevation: 0,
  },
  btnDisabled: { opacity: 0.55 },
  btnInner: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  btnIcon: { fontSize: 16 },
  btnLabel: { fontWeight: Typography.semibold },

  // Input
  inputGroup: { marginBottom: Spacing.base },
  inputLabel: {
    fontSize: Typography.sm,
    fontWeight: Typography.semibold,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  required: { color: Colors.danger },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    backgroundColor: Colors.white,
    paddingHorizontal: Spacing.md,
    minHeight: 48,
  },
  inputFocused: { borderColor: Colors.primaryLight },
  inputError: { borderColor: Colors.danger },
  inputDisabled: { backgroundColor: Colors.background, opacity: 0.7 },
  inputIcon: { fontSize: 18, marginRight: Spacing.sm },
  textInput: {
    flex: 1,
    fontSize: Typography.base,
    color: Colors.textPrimary,
    paddingVertical: Spacing.sm,
  },
  hint: { fontSize: Typography.xs, color: Colors.textMuted, marginTop: 4 },
  errorText: { fontSize: Typography.xs, color: Colors.danger, marginTop: 4 },

  // Select
  selectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    backgroundColor: Colors.white,
    paddingHorizontal: Spacing.md,
    height: 48,
  },
  selectText: { flex: 1, fontSize: Typography.base, color: Colors.textPrimary },
  selectArrow: { color: Colors.textMuted, fontSize: 14 },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    maxHeight: height * 0.6,
    paddingBottom: Spacing.xxxl,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.xl,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  modalTitle: { fontSize: Typography.md, fontWeight: Typography.bold, color: Colors.textPrimary },
  modalClose: { fontSize: 18, color: Colors.textSecondary, padding: Spacing.xs },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  optionSelected: { backgroundColor: Colors.primaryFade },
  optionText: { flex: 1, fontSize: Typography.base, color: Colors.textPrimary },
  optionTextSelected: { color: Colors.primary, fontWeight: Typography.semibold },
  checkmark: { color: Colors.primary, fontSize: 18, fontWeight: Typography.bold },

  // Section
  section: { marginBottom: Spacing.lg },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
    paddingBottom: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  sectionEmoji: { fontSize: 20 },
  sectionTitle: {
    fontSize: Typography.md,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
  },
  sectionBody: { gap: Spacing.xs },

  // Badge
  badge: {
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  badgeText: { fontSize: 11, fontWeight: Typography.semibold },

  // Card
  card: {
    backgroundColor: Colors.white,
    borderRadius: Radius.lg,
    padding: Spacing.base,
    ...Shadows.sm,
  },

  // InfoRow
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  infoIcon: { fontSize: 18, width: 28, textAlign: 'center' },
  infoContent: { flex: 1 },
  infoLabel: { fontSize: Typography.xs, color: Colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.4 },
  infoValue: { fontSize: Typography.base, color: Colors.textPrimary, marginTop: 2 },

  // ScreenHeader
  screenHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.lg,
  },
  headerAccentBar: {
    height: 4,
    backgroundColor: Colors.accent,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, flex: 1 },
  headerRightGroup: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  headerLogo: { width: 34, height: 25, opacity: 0.95 },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backIcon: { color: Colors.white, fontSize: 20 },
  headerTitle: { fontSize: Typography.lg, fontWeight: Typography.bold, color: Colors.white },
  headerSubtitle: { fontSize: Typography.xs, color: 'rgba(255,255,255,0.65)', marginTop: 2 },
  headerRightBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  headerRightIcon: { fontSize: 16 },
  headerRightLabel: { color: Colors.white, fontSize: Typography.sm, fontWeight: Typography.semibold },
});
