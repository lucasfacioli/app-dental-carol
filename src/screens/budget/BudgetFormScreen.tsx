// src/screens/budget/BudgetFormScreen.tsx
// Criação e edição de orçamento completo

import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  Alert, TextInput, KeyboardAvoidingView, Platform, Modal,
} from 'react-native';
import {
  createBudget, updateBudget, getBudgetById,
  calculateBudgetTotals, simulateInstallments,
  saveBudgetSignature, generateBudgetPDF,
  printBudget, shareBudget, PROCEDURE_CATEGORIES,
} from '../../services/budgetService';
import { getPriceTable } from '../../services/budgetService';
import { searchPatients } from '../../services/patientService';
import { useAuthStore } from '../../services/authStore';
import { BudgetItem, Patient, PriceTableItem } from '../../services/supabase';
import SignatureCanvas from '../../components/SignatureCanvas';
import { Colors, Typography, Spacing, Radius, Shadows } from '../../theme';
import { ScreenHeader, Button, Section, InputField, SelectField } from '../../components/UI';

const PAYMENT_OPTIONS = [
  { label: 'Dinheiro', value: 'cash' },
  { label: 'PIX', value: 'pix' },
  { label: 'Cartão de Débito', value: 'debit' },
  { label: 'Cartão de Crédito', value: 'credit' },
  { label: 'Parcelado', value: 'installment' },
  { label: 'Convênio', value: 'insurance' },
];

const VALID_DAYS_OPTIONS = [
  { label: '15 dias', value: '15' },
  { label: '30 dias', value: '30' },
  { label: '45 dias', value: '45' },
  { label: '60 dias', value: '60' },
  { label: '90 dias', value: '90' },
];

// ========================
// COMPONENTE: BUSCA DE PACIENTE
// ========================
function PatientSearch({ value, onSelect }: { value: Patient | null; onSelect: (p: Patient | null) => void }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Patient[]>([]);
  const [open, setOpen] = useState(false);

  const handleSearch = async (q: string) => {
    setQuery(q);
    if (q.length < 2) { setResults([]); return; }
    const data = await searchPatients(q);
    setResults(data);
    setOpen(true);
  };

  if (value) {
    return (
      <View style={styles.selectedPatient}>
        <View style={styles.selectedAvatar}>
          <Text style={styles.selectedAvatarText}>
            {value.full_name.split(' ').slice(0, 2).map(n => n[0]).join('').toUpperCase()}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.selectedName}>{value.full_name}</Text>
          <Text style={styles.selectedPhone}>{value.phone}</Text>
        </View>
        <TouchableOpacity onPress={() => onSelect(null)}>
          <Text style={{ color: Colors.textMuted, fontSize: 18 }}>✕</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View>
      <View style={styles.searchBox}>
        <Text style={{ fontSize: 18, marginRight: Spacing.sm }}>🔍</Text>
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar paciente..."
          placeholderTextColor={Colors.textMuted}
          value={query}
          onChangeText={handleSearch}
          autoCorrect={false}
        />
      </View>
      {open && results.length > 0 && (
        <View style={styles.searchDropdown}>
          {results.slice(0, 5).map(p => (
            <TouchableOpacity key={p.id} style={styles.searchResult}
              onPress={() => { onSelect(p); setQuery(''); setOpen(false); }}>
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
// COMPONENTE: ITEM DO ORÇAMENTO
// ========================
function BudgetItemRow({
  item, index, onRemove, onDiscountChange,
}: {
  item: BudgetItem; index: number;
  onRemove: () => void;
  onDiscountChange: (discount: number) => void;
}) {
  const [discountText, setDiscountText] = useState(item.discount > 0 ? item.discount.toFixed(2) : '');

  return (
    <View style={styles.itemRow}>
      <View style={styles.itemInfo}>
        <Text style={styles.itemName}>{item.procedure_name}</Text>
        <Text style={styles.itemQty}>Qtd: {item.quantity} × R$ {item.unit_price.toFixed(2)}</Text>
      </View>
      <View style={styles.itemDiscount}>
        <Text style={styles.itemDiscountLabel}>Desc. R$</Text>
        <TextInput
          style={styles.itemDiscountInput}
          value={discountText}
          onChangeText={t => {
            setDiscountText(t);
            const v = parseFloat(t.replace(',', '.')) || 0;
            onDiscountChange(v);
          }}
          keyboardType="decimal-pad"
          placeholder="0"
          placeholderTextColor={Colors.textMuted}
        />
      </View>
      <View style={styles.itemTotal}>
        <Text style={styles.itemTotalValue}>R$ {item.total.toFixed(2)}</Text>
        <TouchableOpacity onPress={onRemove}>
          <Text style={styles.itemRemove}>🗑</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ========================
// TELA PRINCIPAL
// ========================
export default function BudgetFormScreen({ route, navigation }: any) {
  const editingId = route?.params?.budgetId;
  const defaultPatientId = route?.params?.patientId;
  const { user } = useAuthStore();

  const [patient, setPatient] = useState<Patient | null>(null);
  const [priceItems, setPriceItems] = useState<PriceTableItem[]>([]);
  const [budgetItems, setBudgetItems] = useState<BudgetItem[]>([]);
  const [globalDiscount, setGlobalDiscount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [installments, setInstallments] = useState('1');
  const [validDays, setValidDays] = useState('30');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // Modal de adição de procedimento
  const [showAddItem, setShowAddItem] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedProcId, setSelectedProcId] = useState('');
  const [itemQty, setItemQty] = useState('1');

  // Modal de assinatura
  const [showSignature, setShowSignature] = useState(false);
  const [signature, setSignature] = useState<string | null>(null);
  const [savedBudgetId, setSavedBudgetId] = useState<string | null>(null);

  // Modal de simulação de parcelas
  const [showInstallments, setShowInstallments] = useState(false);

  useEffect(() => {
    loadPriceItems();
    if (editingId) loadBudget();
    if (defaultPatientId) loadDefaultPatient();
  }, []);

  const loadPriceItems = async () => {
    const items = await getPriceTable();
    setPriceItems(items);
  };

  const loadBudget = async () => {
    const b = await getBudgetById(editingId);
    if (!b) return;
    if (b.patient) setPatient(b.patient as any);
    setBudgetItems((b.items as BudgetItem[]) || []);
    setGlobalDiscount(b.discount > 0 ? b.discount.toFixed(2) : '');
    setPaymentMethod(b.payment_method || '');
    setInstallments(String(b.installments || 1));
    setNotes(b.notes || '');
  };

  const loadDefaultPatient = async () => {
    const { supabase } = require('../../services/supabase');
    const { data } = await supabase.from('patients').select('*').eq('id', defaultPatientId).single();
    if (data) setPatient(data);
  };

  // Procedimentos filtrados por categoria
  const categoryOptions = [
    { label: 'Todas as categorias', value: '' },
    ...PROCEDURE_CATEGORIES.map(c => ({ label: c, value: c })),
  ];

  const filteredProcs = priceItems.filter(p =>
    !selectedCategory || p.category === selectedCategory
  );

  const procOptions = [
    { label: '— Selecione o procedimento —', value: '' },
    ...filteredProcs.map(p => ({
      label: `${p.name} — R$ ${p.price.toFixed(2)}`,
      value: p.id,
    })),
  ];

  const handleAddItem = () => {
    if (!selectedProcId) { Alert.alert('Selecione um procedimento'); return; }
    const proc = priceItems.find(p => p.id === selectedProcId);
    if (!proc) return;
    const qty = parseInt(itemQty) || 1;
    const newItem: BudgetItem = {
      procedure_id: proc.id,
      procedure_name: proc.name,
      quantity: qty,
      unit_price: proc.price,
      discount: 0,
      total: proc.price * qty,
    };
    setBudgetItems(prev => [...prev, newItem]);
    setSelectedProcId('');
    setItemQty('1');
    setShowAddItem(false);
  };

  const handleRemoveItem = (index: number) => {
    setBudgetItems(prev => prev.filter((_, i) => i !== index));
  };

  const handleItemDiscount = (index: number, discount: number) => {
    setBudgetItems(prev => prev.map((item, i) => {
      if (i !== index) return item;
      const total = Math.max(0, (item.unit_price * item.quantity) - discount);
      return { ...item, discount, total };
    }));
  };

  const { subtotal, discount, total } = calculateBudgetTotals(
    budgetItems,
    parseFloat(globalDiscount.replace(',', '.')) || 0
  );

  const installmentSimulations = simulateInstallments(total);

  const handleSave = async (withSignature = false) => {
    if (!user) return;
    if (!patient) { Alert.alert('Selecione o paciente'); return; }
    if (budgetItems.length === 0) { Alert.alert('Adicione pelo menos um procedimento'); return; }

    setSaving(true);
    try {
      const data = {
        patient_id: patient.id,
        dentist_id: user.id,
        items: budgetItems,
        discount: parseFloat(globalDiscount.replace(',', '.')) || 0,
        payment_method: paymentMethod || undefined,
        installments: parseInt(installments) || 1,
        notes: notes || undefined,
        valid_days: parseInt(validDays) || 30,
      };

      let budgetId = editingId;
      if (editingId) {
        await updateBudget(editingId, { ...data, subtotal, total });
      } else {
        const budget = await createBudget(data);
        budgetId = budget?.id;
      }

      if (withSignature && budgetId) {
        setSavedBudgetId(budgetId);
        setShowSignature(true);
        setSaving(false);
        return;
      }

      Alert.alert('✅ Orçamento salvo!', '', [{ text: 'OK', onPress: () => navigation.goBack() }]);
    } catch (e: any) {
      Alert.alert('Erro', e.message || 'Tente novamente');
    } finally {
      setSaving(false);
    }
  };

  const handleSignatureComplete = async () => {
    if (!signature || !savedBudgetId) return;
    setSaving(true);
    try {
      await saveBudgetSignature(savedBudgetId, signature);
      const budget = await getBudgetById(savedBudgetId);
      if (budget && patient) {
        const pdf = await generateBudgetPDF(budget);
        Alert.alert('✅ Orçamento aprovado e assinado!', 'Deseja imprimir ou compartilhar?', [
          { text: '🖨️ Imprimir', onPress: () => printBudget(pdf) },
          { text: '📤 WhatsApp/E-mail', onPress: () => shareBudget(pdf, patient.full_name) },
          { text: 'Fechar', onPress: () => navigation.goBack() },
        ]);
      }
    } catch (e: any) {
      Alert.alert('Erro ao salvar assinatura', e.message);
    } finally {
      setSaving(false);
      setShowSignature(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenHeader
        title={editingId ? 'Editar Orçamento' : 'Novo Orçamento'}
        onBack={() => navigation.goBack()}
      />

      <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">

        {/* Paciente */}
        <Section title="Paciente" emoji="👤">
          <PatientSearch value={patient} onSelect={setPatient} />
        </Section>

        {/* Procedimentos */}
        <Section title="Procedimentos" emoji="🦷">
          {budgetItems.length > 0 && (
            <View style={styles.itemsList}>
              {budgetItems.map((item, i) => (
                <BudgetItemRow
                  key={i} item={item} index={i}
                  onRemove={() => handleRemoveItem(i)}
                  onDiscountChange={v => handleItemDiscount(i, v)}
                />
              ))}
            </View>
          )}

          {showAddItem ? (
            <View style={styles.addItemForm}>
              <SelectField
                label="Categoria" value={selectedCategory}
                options={categoryOptions} onSelect={setSelectedCategory}
              />
              <SelectField
                label="Procedimento" value={selectedProcId}
                options={procOptions} onSelect={setSelectedProcId}
                required icon="🦷"
              />
              <View style={styles.row}>
                <View style={{ width: 100 }}>
                  <InputField label="Quantidade" value={itemQty}
                    onChangeText={setItemQty} keyboardType="numeric" />
                </View>
                {selectedProcId && (
                  <View style={styles.procPreview}>
                    {(() => {
                      const proc = priceItems.find(p => p.id === selectedProcId);
                      return proc ? (
                        <>
                          <Text style={styles.procPreviewLabel}>Valor unitário</Text>
                          <Text style={styles.procPreviewValue}>R$ {proc.price.toFixed(2)}</Text>
                          <Text style={styles.procPreviewDuration}>⏱ {proc.duration_minutes} min</Text>
                        </>
                      ) : null;
                    })()}
                  </View>
                )}
              </View>
              <View style={styles.row}>
                <Button label="Cancelar" onPress={() => setShowAddItem(false)} variant="ghost" size="sm" />
                <Button label="Adicionar" onPress={handleAddItem} size="sm" icon="＋" />
              </View>
            </View>
          ) : (
            <TouchableOpacity style={styles.addItemBtn} onPress={() => setShowAddItem(true)}>
              <Text style={styles.addItemBtnText}>＋ Adicionar procedimento</Text>
            </TouchableOpacity>
          )}
        </Section>

        {/* Totais */}
        {budgetItems.length > 0 && (
          <Section title="Valores" emoji="💰">
            <View style={styles.totalsBox}>
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Subtotal</Text>
                <Text style={styles.totalValue}>R$ {subtotal.toFixed(2)}</Text>
              </View>
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Desconto geral (R$)</Text>
                <TextInput
                  style={styles.discountInput}
                  value={globalDiscount}
                  onChangeText={setGlobalDiscount}
                  keyboardType="decimal-pad"
                  placeholder="0,00"
                  placeholderTextColor={Colors.textMuted}
                />
              </View>
              {discount > 0 && (
                <View style={styles.totalRow}>
                  <Text style={[styles.totalLabel, { color: Colors.danger }]}>Desconto aplicado</Text>
                  <Text style={[styles.totalValue, { color: Colors.danger }]}>- R$ {discount.toFixed(2)}</Text>
                </View>
              )}
              <View style={[styles.totalRow, styles.totalFinalRow]}>
                <Text style={styles.totalFinalLabel}>TOTAL</Text>
                <Text style={styles.totalFinalValue}>R$ {total.toFixed(2)}</Text>
              </View>
            </View>
          </Section>
        )}

        {/* Pagamento */}
        <Section title="Pagamento" emoji="💳">
          <SelectField
            label="Forma de pagamento" value={paymentMethod}
            options={PAYMENT_OPTIONS} onSelect={setPaymentMethod}
            icon="💳"
          />
          {paymentMethod === 'installment' && (
            <SelectField
              label="Parcelas" value={installments}
              options={Array.from({ length: 12 }, (_, i) => ({
                label: `${i + 1}x${i === 0 ? ' (à vista)' : i < 3 ? ' sem juros' : ' com juros'}`,
                value: String(i + 1),
              }))}
              onSelect={setInstallments}
            />
          )}

          {/* Simulação de parcelas */}
          {total > 0 && (
            <TouchableOpacity
              style={styles.simulationBtn}
              onPress={() => setShowInstallments(true)}
            >
              <Text style={styles.simulationBtnText}>📊 Ver simulação de parcelamento</Text>
            </TouchableOpacity>
          )}
        </Section>

        {/* Validade */}
        <Section title="Validade e Observações" emoji="📅">
          <SelectField
            label="Validade do orçamento" value={validDays}
            options={VALID_DAYS_OPTIONS} onSelect={setValidDays}
            icon="📅"
          />
          <InputField
            label="Observações" value={notes}
            onChangeText={setNotes}
            multiline numberOfLines={3}
            placeholder="Informações adicionais sobre o tratamento..."
          />
        </Section>

        {/* Botões */}
        <View style={styles.saveSection}>
          <Button
            label="💾 Salvar orçamento"
            onPress={() => handleSave(false)}
            loading={saving} fullWidth size="lg"
            variant="secondary"
          />
          <Button
            label="✍️ Salvar e colher assinatura"
            onPress={() => handleSave(true)}
            loading={saving} fullWidth size="lg"
          />
          <Button
            label="Cancelar"
            onPress={() => navigation.goBack()}
            variant="ghost" fullWidth
          />
        </View>

      </ScrollView>

      {/* Modal de assinatura */}
      <Modal visible={showSignature} animationType="slide">
        <View style={styles.signatureModal}>
          <View style={styles.signatureModalHeader}>
            <Text style={styles.signatureModalTitle}>✍️ Assinatura do Paciente</Text>
            <TouchableOpacity onPress={() => setShowSignature(false)}>
              <Text style={styles.signatureModalClose}>✕</Text>
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={styles.signatureModalContent}>
            <Text style={styles.signatureModalSubtitle}>
              {patient?.full_name}, por favor assine abaixo para confirmar a aprovação do orçamento no valor de
              <Text style={{ fontWeight: Typography.bold, color: Colors.primary }}> R$ {total.toFixed(2)}</Text>
            </Text>
            <View style={styles.budgetSummary}>
              {budgetItems.map((item, i) => (
                <Text key={i} style={styles.budgetSummaryItem}>• {item.procedure_name} — R$ {item.total.toFixed(2)}</Text>
              ))}
            </View>
            <SignatureCanvas onSignatureChange={setSignature} height={240} />
            <View style={styles.signatureActions}>
              <Button
                label={saving ? 'Salvando...' : '✅ Confirmar aprovação'}
                onPress={handleSignatureComplete}
                loading={saving}
                disabled={!signature}
                fullWidth size="lg"
              />
              <Button
                label="Cancelar"
                onPress={() => setShowSignature(false)}
                variant="ghost" fullWidth
              />
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Modal de simulação de parcelas */}
      <Modal visible={showInstallments} animationType="slide" transparent>
        <View style={styles.simOverlay}>
          <View style={styles.simSheet}>
            <View style={styles.simHeader}>
              <Text style={styles.simTitle}>📊 Simulação de Parcelamento</Text>
              <TouchableOpacity onPress={() => setShowInstallments(false)}>
                <Text style={{ fontSize: 20, color: Colors.textSecondary }}>✕</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.simTotal}>Total: R$ {total.toFixed(2)}</Text>
            <ScrollView>
              {installmentSimulations.map(sim => (
                <TouchableOpacity
                  key={sim.installments}
                  style={styles.simRow}
                  onPress={() => {
                    setPaymentMethod('installment');
                    setInstallments(String(sim.installments));
                    setShowInstallments(false);
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.simLabel}>{sim.label}</Text>
                    {sim.interestRate > 0 && (
                      <Text style={styles.simInterest}>Taxa: {sim.interestRate.toFixed(2)}% a.m.</Text>
                    )}
                  </View>
                  <Text style={[
                    styles.simValue,
                    sim.interestRate > 0 && { color: Colors.warning },
                  ]}>
                    R$ {sim.monthlyValue.toFixed(2)}/mês
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.base, paddingBottom: Spacing.xxxl * 2 },
  row: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-end' },

  // Paciente
  selectedPatient: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.primaryFade, borderRadius: Radius.md,
    padding: Spacing.md, gap: Spacing.md,
    borderWidth: 1.5, borderColor: Colors.primary + '40',
  },
  selectedAvatar: {
    width: 42, height: 42, borderRadius: 21,
    backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  selectedAvatarText: { color: Colors.white, fontWeight: Typography.bold, fontSize: Typography.md },
  selectedName: { fontSize: Typography.base, fontWeight: Typography.semibold, color: Colors.textPrimary },
  selectedPhone: { fontSize: Typography.xs, color: Colors.textSecondary },
  searchBox: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1.5, borderColor: Colors.border,
    borderRadius: Radius.md, backgroundColor: Colors.white,
    paddingHorizontal: Spacing.md, height: 48,
  },
  searchInput: { flex: 1, fontSize: Typography.base, color: Colors.textPrimary },
  searchDropdown: {
    backgroundColor: Colors.white, borderRadius: Radius.md,
    marginTop: 4, ...Shadows.md,
    borderWidth: 1, borderColor: Colors.border,
  },
  searchResult: { padding: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.divider },
  searchResultName: { fontSize: Typography.base, fontWeight: Typography.semibold, color: Colors.textPrimary },
  searchResultPhone: { fontSize: Typography.xs, color: Colors.textSecondary, marginTop: 2 },

  // Items
  itemsList: {
    backgroundColor: Colors.white, borderRadius: Radius.md,
    borderWidth: 1, borderColor: Colors.border,
    overflow: 'hidden', marginBottom: Spacing.sm,
  },
  itemRow: {
    flexDirection: 'row', alignItems: 'center',
    padding: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.divider,
    gap: Spacing.sm,
  },
  itemInfo: { flex: 1 },
  itemName: { fontSize: Typography.sm, fontWeight: Typography.semibold, color: Colors.textPrimary },
  itemQty: { fontSize: Typography.xs, color: Colors.textSecondary, marginTop: 2 },
  itemDiscount: { alignItems: 'center', width: 80 },
  itemDiscountLabel: { fontSize: 9, color: Colors.textMuted, marginBottom: 2 },
  itemDiscountInput: {
    width: 72, height: 32, borderWidth: 1, borderColor: Colors.border,
    borderRadius: Radius.sm, textAlign: 'center',
    fontSize: Typography.sm, color: Colors.danger,
    backgroundColor: Colors.background, paddingHorizontal: 4,
  },
  itemTotal: { alignItems: 'flex-end', gap: 4 },
  itemTotalValue: { fontSize: Typography.sm, fontWeight: Typography.bold, color: Colors.primary },
  itemRemove: { fontSize: 16 },

  addItemForm: {
    backgroundColor: Colors.primaryFade,
    borderRadius: Radius.md, padding: Spacing.md,
    gap: Spacing.sm, borderWidth: 1, borderColor: Colors.primary + '40',
  },
  addItemBtn: {
    alignItems: 'center', padding: Spacing.md,
    borderWidth: 1.5, borderColor: Colors.primary,
    borderRadius: Radius.md, borderStyle: 'dashed',
  },
  addItemBtnText: { color: Colors.primary, fontWeight: Typography.semibold, fontSize: Typography.sm },

  procPreview: {
    flex: 1, backgroundColor: Colors.primaryFade,
    borderRadius: Radius.md, padding: Spacing.sm,
    justifyContent: 'center',
  },
  procPreviewLabel: { fontSize: 10, color: Colors.textMuted },
  procPreviewValue: { fontSize: Typography.lg, fontWeight: Typography.heavy, color: Colors.primary },
  procPreviewDuration: { fontSize: Typography.xs, color: Colors.textSecondary },

  // Totais
  totalsBox: {
    backgroundColor: Colors.white, borderRadius: Radius.md,
    borderWidth: 1, borderColor: Colors.border, overflow: 'hidden',
  },
  totalRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  totalLabel: { fontSize: Typography.sm, color: Colors.textSecondary },
  totalValue: { fontSize: Typography.sm, fontWeight: Typography.semibold, color: Colors.textPrimary },
  discountInput: {
    textAlign: 'right', fontSize: Typography.sm, color: Colors.danger,
    borderWidth: 1, borderColor: Colors.border, borderRadius: Radius.sm,
    paddingHorizontal: Spacing.sm, height: 36, width: 100,
  },
  totalFinalRow: { backgroundColor: Colors.primaryFade, borderBottomWidth: 0 },
  totalFinalLabel: { fontSize: Typography.md, fontWeight: Typography.heavy, color: Colors.primary },
  totalFinalValue: { fontSize: Typography.xl, fontWeight: Typography.heavy, color: Colors.primary },

  // Simulação
  simulationBtn: {
    alignItems: 'center', padding: Spacing.sm, marginTop: Spacing.xs,
  },
  simulationBtnText: { color: Colors.primaryLight, fontSize: Typography.sm, fontWeight: Typography.medium },

  // Salvar
  saveSection: { gap: Spacing.sm, marginTop: Spacing.lg },

  // Modal assinatura
  signatureModal: { flex: 1, backgroundColor: Colors.background },
  signatureModalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: Colors.primary, padding: Spacing.xl,
  },
  signatureModalTitle: { fontSize: Typography.xl, fontWeight: Typography.heavy, color: Colors.white },
  signatureModalClose: { color: Colors.white, fontSize: 22 },
  signatureModalContent: { padding: Spacing.xl },
  signatureModalSubtitle: {
    fontSize: Typography.base, color: Colors.textSecondary,
    lineHeight: 24, marginBottom: Spacing.md,
  },
  budgetSummary: {
    backgroundColor: Colors.primaryFade, borderRadius: Radius.md,
    padding: Spacing.md, marginBottom: Spacing.lg,
  },
  budgetSummaryItem: { fontSize: Typography.sm, color: Colors.primary, marginBottom: 4 },
  signatureActions: { gap: Spacing.sm, marginTop: Spacing.lg },

  // Modal simulação
  simOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  simSheet: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: Radius.xl, borderTopRightRadius: Radius.xl,
    padding: Spacing.xl, maxHeight: '80%',
  },
  simHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  simTitle: { fontSize: Typography.lg, fontWeight: Typography.bold, color: Colors.textPrimary },
  simTotal: {
    fontSize: Typography.sm, color: Colors.textSecondary,
    marginBottom: Spacing.md, paddingBottom: Spacing.md,
    borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  simRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  simLabel: { fontSize: Typography.sm, color: Colors.textPrimary, fontWeight: Typography.medium },
  simInterest: { fontSize: Typography.xs, color: Colors.warning, marginTop: 2 },
  simValue: { fontSize: Typography.sm, fontWeight: Typography.bold, color: Colors.success },
});
