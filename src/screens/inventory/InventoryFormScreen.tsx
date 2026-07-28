// src/screens/inventory/InventoryFormScreen.tsx
// Formulário de cadastro/edição de item de estoque

import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, StyleSheet,
  KeyboardAvoidingView, Platform, Alert,
} from 'react-native';
import {
  createInventoryItem, updateInventoryItem,
  getInventoryItems, INVENTORY_CATEGORIES, UNIT_OPTIONS,
  InventoryItem,
} from '../../services/inventoryService';
import { Colors, Spacing } from '../../theme';
import { ScreenHeader, Button, InputField, SelectField, Section } from '../../components/UI';

function maskDate(v: string) {
  return v.replace(/\D/g, '').slice(0, 8)
    .replace(/(\d{2})(\d)/, '$1/$2')
    .replace(/(\d{2})(\d)/, '$1/$2');
}

export default function InventoryFormScreen({ route, navigation }: any) {
  const editingId = route?.params?.itemId;
  const isEditing = !!editingId;

  const [form, setForm] = useState({
    name: '',
    brand: '',
    reference: '',
    category: 'dental_material',
    unit: 'un',
    quantity: '',
    min_quantity: '',
    location: '',
    expiry_date: '',
    preferred_supplier: '',
    notes: '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isEditing) loadItem();
  }, [editingId]);

  const loadItem = async () => {
    const items = await getInventoryItems();
    const item = items.find(i => i.id === editingId);
    if (!item) return;
    setForm({
      name: item.name,
      brand: item.brand || '',
      reference: item.reference || '',
      category: item.category,
      unit: item.unit,
      quantity: String(item.quantity),
      min_quantity: String(item.min_quantity),
      location: item.location || '',
      expiry_date: item.expiry_date
        ? item.expiry_date.split('-').reverse().join('/')
        : '',
      preferred_supplier: item.preferred_supplier || '',
      notes: item.notes || '',
    });
  };

  const set = (field: string) => (value: string) =>
    setForm(prev => ({ ...prev, [field]: value }));

  const handleSave = async () => {
    if (!form.name.trim()) { Alert.alert('Digite o nome do material'); return; }
    const qty = parseFloat(form.quantity.replace(',', '.'));
    const min = parseFloat(form.min_quantity.replace(',', '.'));
    if (isNaN(qty) || qty < 0) { Alert.alert('Quantidade atual inválida'); return; }
    if (isNaN(min) || min < 0) { Alert.alert('Quantidade mínima inválida'); return; }

    let expiryISO: string | undefined;
    if (form.expiry_date) {
      const parts = form.expiry_date.split('/');
      if (parts.length === 3 && parts[2].length === 4) {
        expiryISO = `${parts[2]}-${parts[1]}-${parts[0]}`;
      }
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        brand: form.brand || undefined,
        reference: form.reference || undefined,
        category: form.category,
        unit: form.unit,
        quantity: qty,
        min_quantity: min,
        location: form.location || undefined,
        expiry_date: expiryISO,
        preferred_supplier: form.preferred_supplier || undefined,
        notes: form.notes || undefined,
        is_active: true,
      };

      if (isEditing) {
        await updateInventoryItem(editingId, payload);
      } else {
        await createInventoryItem(payload as any);
      }

      Alert.alert(
        '✅ Sucesso',
        isEditing ? 'Item atualizado!' : 'Item cadastrado!',
        [{ text: 'OK', onPress: () => navigation.goBack() }]
      );
    } catch (e: any) {
      Alert.alert('Erro', e.message || 'Tente novamente');
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenHeader
        title={isEditing ? 'Editar Item' : 'Novo Item'}
        subtitle="Estoque"
        onBack={() => navigation.goBack()}
      />
      <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">

        <Section title="Identificação" emoji="📦">
          <InputField label="Nome do material" value={form.name} onChangeText={set('name')}
            required placeholder="Ex: Luva de Procedimento (M)" />
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <InputField label="Marca" value={form.brand} onChangeText={set('brand')}
                placeholder="Ex: Descarpack" />
            </View>
            <View style={{ flex: 1 }}>
              <InputField label="Referência" value={form.reference} onChangeText={set('reference')}
                placeholder="Ex: DES-LV-M" />
            </View>
          </View>
          <SelectField label="Categoria" value={form.category}
            options={INVENTORY_CATEGORIES} onSelect={set('category')} icon="📂" required />
          <SelectField label="Unidade de medida" value={form.unit}
            options={UNIT_OPTIONS} onSelect={set('unit')} icon="📏" required />
        </Section>

        <Section title="Quantidade" emoji="🔢">
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <InputField label="Quantidade atual" value={form.quantity}
                onChangeText={set('quantity')} keyboardType="decimal-pad"
                icon="📊" required placeholder="0" />
            </View>
            <View style={{ flex: 1 }}>
              <InputField label="Quantidade mínima" value={form.min_quantity}
                onChangeText={set('min_quantity')} keyboardType="decimal-pad"
                icon="⚠️" required placeholder="1"
                hint="Alerta ao atingir este valor" />
            </View>
          </View>
          <InputField label="Localização no consultório" value={form.location}
            onChangeText={set('location')} icon="📍"
            placeholder="Ex: Armário 2, prateleira B" />
          <InputField label="Validade" value={form.expiry_date}
            onChangeText={v => set('expiry_date')(maskDate(v))}
            placeholder="DD/MM/AAAA" keyboardType="numeric" icon="📅"
            hint="Para materiais com prazo de validade" />
        </Section>

        <Section title="Fornecedor" emoji="🏢">
          <InputField label="Fornecedor preferencial" value={form.preferred_supplier}
            onChangeText={set('preferred_supplier')}
            placeholder="Ex: DentalMed, Dental Cremer..." icon="🏢" />
          <InputField label="Observações" value={form.notes} onChangeText={set('notes')}
            multiline numberOfLines={3}
            placeholder="Informações adicionais sobre o material..." />
        </Section>

        <View style={styles.saveSection}>
          <Button
            label={saving ? 'Salvando...' : isEditing ? 'Salvar alterações' : 'Cadastrar item'}
            onPress={handleSave} loading={saving} fullWidth size="lg" icon="💾"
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
  saveSection: { gap: Spacing.sm, marginTop: Spacing.lg },
});
