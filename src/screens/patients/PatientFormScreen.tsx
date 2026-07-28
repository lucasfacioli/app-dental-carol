// src/screens/patients/PatientFormScreen.tsx
// Formulário completo de cadastro / edição de paciente

import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  Alert, Image, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {
  createPatient, updatePatient,
  fetchAddressByCep, uploadPatientPhoto, getPatientById,
} from '../../services/patientService';
import { Colors, Spacing, Radius, Shadows, Typography } from '../../theme';
import {
  InputField, SelectField, Button, Section, ScreenHeader,
} from '../../components/UI';

// ========================
// OPÇÕES DOS SELECTS
// ========================
const GENDER_OPTIONS = [
  { label: 'Masculino', value: 'M' },
  { label: 'Feminino', value: 'F' },
  { label: 'Outro / Prefiro não informar', value: 'other' },
];

const MARITAL_OPTIONS = [
  { label: 'Solteiro(a)', value: 'single' },
  { label: 'Casado(a)', value: 'married' },
  { label: 'Divorciado(a)', value: 'divorced' },
  { label: 'Viúvo(a)', value: 'widowed' },
  { label: 'União estável', value: 'union' },
];

const HOW_FOUND_OPTIONS = [
  { label: 'Indicação de paciente', value: 'referral' },
  { label: 'Google / Pesquisa online', value: 'google' },
  { label: 'Instagram', value: 'instagram' },
  { label: 'Facebook', value: 'facebook' },
  { label: 'Passou na frente', value: 'walk_in' },
  { label: 'Convênio', value: 'insurance' },
  { label: 'Outro', value: 'other' },
];

const STATE_OPTIONS = [
  'AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS',
  'MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC',
  'SP','SE','TO',
].map(s => ({ label: s, value: s }));

// ========================
// ESTADO INICIAL DO FORM
// ========================
const emptyForm = {
  full_name: '',
  cpf: '',
  rg: '',
  birth_date: '',
  gender: '',
  marital_status: '',
  occupation: '',
  phone: '',
  whatsapp: '',
  email: '',
  zip_code: '',
  street: '',
  number: '',
  complement: '',
  neighborhood: '',
  city: '',
  state: '',
  how_found_us: '',
  insurance_name: '',
  insurance_card: '',
  insurance_expiry: '',
  guardian_name: '',
  guardian_cpf: '',
  guardian_phone: '',
  guardian_relationship: '',
  alerts: '',
  notes: '',
};

// ========================
// HELPERS DE MÁSCARA
// ========================
function maskCPF(v: string) {
  return v.replace(/\D/g, '').slice(0, 11)
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
}

function maskPhone(v: string) {
  const d = v.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 10) return d.replace(/(\d{2})(\d{4})(\d{0,4})/, '($1) $2-$3');
  return d.replace(/(\d{2})(\d{5})(\d{0,4})/, '($1) $2-$3');
}

function maskCEP(v: string) {
  return v.replace(/\D/g, '').slice(0, 8).replace(/(\d{5})(\d{0,3})/, '$1-$2');
}

function maskDate(v: string) {
  return v.replace(/\D/g, '').slice(0, 8)
    .replace(/(\d{2})(\d)/, '$1/$2')
    .replace(/(\d{2})(\d)/, '$1/$2');
}

// Converte DD/MM/YYYY → YYYY-MM-DD para o banco
function dateToISO(date: string) {
  const parts = date.split('/');
  if (parts.length !== 3 || parts[2].length !== 4) return null;
  return `${parts[2]}-${parts[1]}-${parts[0]}`;
}

// ========================
// TELA PRINCIPAL
// ========================
export default function PatientFormScreen({ route, navigation }: any) {
  const editingId = route?.params?.patientId;
  const isEditing = !!editingId;

  const [form, setForm] = useState({ ...emptyForm });
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [existingPhotoUrl, setExistingPhotoUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [loadingCep, setLoadingCep] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (isEditing) loadPatient();
  }, [editingId]);

  const loadPatient = async () => {
    const patient = await getPatientById(editingId);
    if (!patient) return;
    setForm({
      full_name: patient.full_name || '',
      cpf: patient.cpf || '',
      rg: patient.rg || '',
      birth_date: patient.birth_date
        ? patient.birth_date.split('-').reverse().join('/') : '',
      gender: patient.gender || '',
      marital_status: patient.marital_status || '',
      occupation: patient.occupation || '',
      phone: patient.phone || '',
      whatsapp: patient.whatsapp || '',
      email: patient.email || '',
      zip_code: patient.zip_code || '',
      street: patient.street || '',
      number: patient.number || '',
      complement: patient.complement || '',
      neighborhood: patient.neighborhood || '',
      city: patient.city || '',
      state: patient.state || '',
      how_found_us: patient.how_found_us || '',
      insurance_name: patient.insurance_name || '',
      insurance_card: patient.insurance_card || '',
      insurance_expiry: patient.insurance_expiry
        ? patient.insurance_expiry.split('-').reverse().join('/') : '',
      guardian_name: patient.guardian_name || '',
      guardian_cpf: patient.guardian_cpf || '',
      guardian_phone: patient.guardian_phone || '',
      guardian_relationship: patient.guardian_relationship || '',
      alerts: patient.alerts || '',
      notes: patient.notes || '',
    });
    setExistingPhotoUrl(patient.photo_url || null);
  };

  const set = (field: string) => (value: string) =>
    setForm(prev => ({ ...prev, [field]: value }));

  // Busca automática de CEP
  const handleCepBlur = async () => {
    const cep = form.zip_code.replace(/\D/g, '');
    if (cep.length !== 8) return;
    setLoadingCep(true);
    const addr = await fetchAddressByCep(cep);
    if (addr) {
      setForm(prev => ({
        ...prev,
        street: addr.street || prev.street,
        neighborhood: addr.neighborhood || prev.neighborhood,
        city: addr.city || prev.city,
        state: addr.state || prev.state,
      }));
    } else {
      Alert.alert('CEP não encontrado', 'Preencha o endereço manualmente.');
    }
    setLoadingCep(false);
  };

  // Seleção de foto
  const handlePickPhoto = async () => {
    Alert.alert('Foto do Paciente', 'Como deseja adicionar a foto?', [
      {
        text: '📷 Tirar foto', onPress: async () => {
          const perm = await ImagePicker.requestCameraPermissionsAsync();
          if (!perm.granted) { Alert.alert('Permissão necessária', 'Permita o acesso à câmera.'); return; }
          const result = await ImagePicker.launchCameraAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.8,
          });
          if (!result.canceled) setPhotoUri(result.assets[0].uri);
        }
      },
      {
        text: '🖼️ Escolher da galeria', onPress: async () => {
          const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
          if (!perm.granted) { Alert.alert('Permissão necessária', 'Permita o acesso à galeria.'); return; }
          const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.8,
          });
          if (!result.canceled) setPhotoUri(result.assets[0].uri);
        }
      },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  };

  // Validação
  const validate = () => {
    const errs: Record<string, string> = {};
    if (!form.full_name.trim()) errs.full_name = 'Nome é obrigatório';
    if (!form.phone.trim()) errs.phone = 'Telefone é obrigatório';
    if (form.birth_date && form.birth_date.length < 10)
      errs.birth_date = 'Data incompleta (DD/MM/AAAA)';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  // Salvar
  const handleSave = async () => {
    if (!validate()) {
      Alert.alert('Campos obrigatórios', 'Preencha os campos marcados com *');
      return;
    }
    setSaving(true);
    try {
      const birthDateISO = form.birth_date ? dateToISO(form.birth_date) : undefined;
      const insuranceExpiryISO = form.insurance_expiry ? dateToISO(form.insurance_expiry) : undefined;

      const payload: any = {
        full_name: form.full_name.trim(),
        cpf: form.cpf || null,
        rg: form.rg || null,
        birth_date: birthDateISO || null,
        gender: (form.gender as any) || null,
        marital_status: form.marital_status || null,
        occupation: form.occupation || null,
        phone: form.phone,
        whatsapp: form.whatsapp || null,
        email: form.email || null,
        zip_code: form.zip_code || null,
        street: form.street || null,
        number: form.number || null,
        complement: form.complement || null,
        neighborhood: form.neighborhood || null,
        city: form.city || null,
        state: form.state || null,
        how_found_us: form.how_found_us || null,
        insurance_name: form.insurance_name || null,
        insurance_card: form.insurance_card || null,
        insurance_expiry: insuranceExpiryISO || null,
        guardian_name: form.guardian_name || null,
        guardian_cpf: form.guardian_cpf || null,
        guardian_phone: form.guardian_phone || null,
        guardian_relationship: form.guardian_relationship || null,
        alerts: form.alerts || null,
        notes: form.notes || null,
        is_active: true,
      };

      let patientId = editingId;

      if (isEditing) {
        await updatePatient(editingId, payload);
      } else {
        const newPatient = await createPatient(payload);
        patientId = newPatient?.id;
      }

      // Upload da foto para o Google Drive (se selecionou uma nova)
      if (photoUri && patientId) {
        try {
          const { uploadToDrive } = require('../../services/googleDriveService');
          const patientCode = `P${patientId.slice(0, 4).toUpperCase()}`;
          const driveResult = await uploadToDrive({
            localUri: photoUri,
            fileType: 'foto_perfil',
            patientName: payload.full_name,
            patientCode,
            mimeType: 'image/jpeg',
          });
          // Salva a URL do Drive no perfil do paciente
          await updatePatient(patientId, { photo_url: driveResult.webViewLink });
        } catch {
          // Se Drive não estiver configurado, salva local normalmente
          await uploadPatientPhoto(patientId, photoUri);
        }
      }

      Alert.alert(
        '✅ Sucesso',
        isEditing ? 'Paciente atualizado com sucesso!' : 'Paciente cadastrado com sucesso!',
        [{ text: 'OK', onPress: () => navigation.goBack() }]
      );
    } catch (e: any) {
      Alert.alert('Erro ao salvar', e.message || 'Tente novamente');
    } finally {
      setSaving(false);
    }
  };

  const photoSource = photoUri || existingPhotoUrl;
  const initials = form.full_name
    .split(' ').slice(0, 2).map(n => n[0]).join('').toUpperCase() || '?';

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenHeader
        title={isEditing ? 'Editar Paciente' : 'Novo Paciente'}
        subtitle={isEditing ? form.full_name : 'Preencha os dados do paciente'}
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >

        {/* Foto */}
        <View style={styles.photoSection}>
          <TouchableOpacity style={styles.photoBtn} onPress={handlePickPhoto}>
            {photoSource ? (
              <Image source={{ uri: photoSource }} style={styles.photo} />
            ) : (
              <View style={styles.photoFallback}>
                <Text style={styles.photoInitials}>{initials}</Text>
              </View>
            )}
            <View style={styles.photoOverlay}>
              <Text style={styles.photoOverlayText}>📷</Text>
            </View>
          </TouchableOpacity>
          <Text style={styles.photoHint}>Toque para {photoSource ? 'alterar' : 'adicionar'} foto</Text>
        </View>

        {/* SEÇÃO 1: Dados pessoais */}
        <Section title="Dados Pessoais" emoji="👤">
          <InputField
            label="Nome completo" required
            value={form.full_name} onChangeText={set('full_name')}
            icon="👤" error={errors.full_name}
            autoCapitalize="words"
          />
          <View style={styles.row}>
            <View style={styles.flex1}>
              <InputField
                label="CPF" value={form.cpf}
                onChangeText={v => set('cpf')(maskCPF(v))}
                icon="🪪" keyboardType="numeric"
                placeholder="000.000.000-00"
              />
            </View>
            <View style={styles.flex1}>
              <InputField
                label="RG" value={form.rg}
                onChangeText={set('rg')} keyboardType="numeric"
              />
            </View>
          </View>
          <View style={styles.row}>
            <View style={styles.flex1}>
              <InputField
                label="Data de nascimento" value={form.birth_date}
                onChangeText={v => set('birth_date')(maskDate(v))}
                icon="📅" placeholder="DD/MM/AAAA"
                keyboardType="numeric" error={errors.birth_date}
              />
            </View>
            <View style={styles.flex1}>
              <SelectField
                label="Sexo" value={form.gender}
                options={GENDER_OPTIONS}
                onSelect={set('gender')} icon="⚥"
              />
            </View>
          </View>
          <View style={styles.row}>
            <View style={styles.flex1}>
              <SelectField
                label="Estado civil" value={form.marital_status}
                options={MARITAL_OPTIONS}
                onSelect={set('marital_status')}
              />
            </View>
            <View style={styles.flex1}>
              <InputField
                label="Profissão" value={form.occupation}
                onChangeText={set('occupation')} icon="💼"
              />
            </View>
          </View>
        </Section>

        {/* SEÇÃO 2: Contato */}
        <Section title="Contato" emoji="📱">
          <InputField
            label="Telefone / Celular" required
            value={form.phone}
            onChangeText={v => set('phone')(maskPhone(v))}
            icon="📞" keyboardType="phone-pad"
            error={errors.phone}
            placeholder="(00) 00000-0000"
          />
          <InputField
            label="WhatsApp" value={form.whatsapp}
            onChangeText={v => set('whatsapp')(maskPhone(v))}
            icon="💬" keyboardType="phone-pad"
            placeholder="(00) 00000-0000"
            hint="Deixe em branco se for igual ao telefone"
          />
          <InputField
            label="E-mail" value={form.email}
            onChangeText={set('email')}
            icon="✉️" keyboardType="email-address"
            autoCapitalize="none"
          />
        </Section>

        {/* SEÇÃO 3: Endereço */}
        <Section title="Endereço" emoji="📍">
          <View style={styles.row}>
            <View style={{ flex: 1.2 }}>
              <InputField
                label="CEP" value={form.zip_code}
                onChangeText={v => set('zip_code')(maskCEP(v))}
                icon={loadingCep ? '⏳' : '📮'} keyboardType="numeric"
                placeholder="00000-000"
                onBlur={handleCepBlur}
                hint="Preenchimento automático ao sair do campo"
              />
            </View>
            <View style={styles.flex1}>
              <SelectField
                label="Estado" value={form.state}
                options={STATE_OPTIONS}
                onSelect={set('state')}
              />
            </View>
          </View>
          <InputField
            label="Rua / Logradouro" value={form.street}
            onChangeText={set('street')} icon="🏠"
            editable={!loadingCep}
          />
          <View style={styles.row}>
            <View style={{ width: 100 }}>
              <InputField
                label="Número" value={form.number}
                onChangeText={set('number')} keyboardType="numeric"
              />
            </View>
            <View style={styles.flex1}>
              <InputField
                label="Complemento" value={form.complement}
                onChangeText={set('complement')}
                placeholder="Apto, bloco..."
              />
            </View>
          </View>
          <View style={styles.row}>
            <View style={styles.flex1}>
              <InputField
                label="Bairro" value={form.neighborhood}
                onChangeText={set('neighborhood')}
                editable={!loadingCep}
              />
            </View>
            <View style={styles.flex1}>
              <InputField
                label="Cidade" value={form.city}
                onChangeText={set('city')}
                editable={!loadingCep}
              />
            </View>
          </View>
        </Section>

        {/* SEÇÃO 4: Como nos conheceu */}
        <Section title="Como nos conheceu?" emoji="💡">
          <SelectField
            label="Canal de origem" value={form.how_found_us}
            options={HOW_FOUND_OPTIONS}
            onSelect={set('how_found_us')}
            placeholder="Selecione uma opção"
          />
        </Section>

        {/* SEÇÃO 5: Convênio */}
        <Section title="Convênio / Plano de Saúde" emoji="🏥">
          <InputField
            label="Nome do convênio" value={form.insurance_name}
            onChangeText={set('insurance_name')} icon="🏥"
            placeholder="Ex: Unimed, SulAmérica..."
          />
          <View style={styles.row}>
            <View style={styles.flex1}>
              <InputField
                label="Número da carteirinha" value={form.insurance_card}
                onChangeText={set('insurance_card')} keyboardType="numeric"
              />
            </View>
            <View style={styles.flex1}>
              <InputField
                label="Validade" value={form.insurance_expiry}
                onChangeText={v => set('insurance_expiry')(maskDate(v))}
                keyboardType="numeric" placeholder="DD/MM/AAAA"
              />
            </View>
          </View>
        </Section>

        {/* SEÇÃO 6: Responsável (para menores) */}
        <Section title="Responsável Legal" emoji="👨‍👧">
          <Text style={styles.sectionHint}>Preencha apenas para pacientes menores de 18 anos</Text>
          <InputField
            label="Nome do responsável" value={form.guardian_name}
            onChangeText={set('guardian_name')} icon="👤"
            autoCapitalize="words"
          />
          <View style={styles.row}>
            <View style={styles.flex1}>
              <InputField
                label="CPF do responsável" value={form.guardian_cpf}
                onChangeText={v => set('guardian_cpf')(maskCPF(v))}
                keyboardType="numeric"
              />
            </View>
            <View style={styles.flex1}>
              <InputField
                label="Telefone" value={form.guardian_phone}
                onChangeText={v => set('guardian_phone')(maskPhone(v))}
                keyboardType="phone-pad"
              />
            </View>
          </View>
          <InputField
            label="Grau de parentesco" value={form.guardian_relationship}
            onChangeText={set('guardian_relationship')}
            placeholder="Ex: Mãe, pai, avó..."
          />
        </Section>

        {/* SEÇÃO 7: Observações e Alertas */}
        <Section title="Alertas e Observações" emoji="⚠️">
          <InputField
            label="Alertas importantes" value={form.alerts}
            onChangeText={set('alerts')}
            icon="⚠️"
            multiline numberOfLines={2}
            placeholder="Ex: alergia à penicilina, ansiedade severa, pressão alta..."
            hint="Aparecerá destacado no prontuário"
          />
          <InputField
            label="Observações gerais" value={form.notes}
            onChangeText={set('notes')}
            multiline numberOfLines={3}
            placeholder="Informações adicionais..."
          />
        </Section>

        {/* Botão salvar */}
        <View style={styles.saveSection}>
          <Button
            label={saving ? 'Salvando...' : isEditing ? 'Salvar alterações' : 'Cadastrar paciente'}
            onPress={handleSave}
            loading={saving}
            fullWidth
            size="lg"
            icon={isEditing ? '💾' : '✅'}
          />
          <Button
            label="Cancelar"
            onPress={() => navigation.goBack()}
            variant="ghost"
            fullWidth
            size="lg"
          />
        </View>

      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.base, paddingBottom: Spacing.xxxl * 2 },

  // Foto
  photoSection: { alignItems: 'center', marginBottom: Spacing.xl },
  photoBtn: { position: 'relative' },
  photo: {
    width: 100, height: 100, borderRadius: 50,
    borderWidth: 3, borderColor: Colors.white,
    ...Shadows.md,
  },
  photoFallback: {
    width: 100, height: 100, borderRadius: 50,
    backgroundColor: Colors.primaryFade,
    borderWidth: 3, borderColor: Colors.white,
    alignItems: 'center', justifyContent: 'center',
    ...Shadows.md,
  },
  photoInitials: { fontSize: 32, fontWeight: Typography.bold, color: Colors.primary },
  photoOverlay: {
    position: 'absolute', bottom: 0, right: 0,
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: Colors.white,
  },
  photoOverlayText: { fontSize: 14 },
  photoHint: { color: Colors.textSecondary, fontSize: Typography.xs, marginTop: Spacing.sm },

  // Layout
  row: { flexDirection: 'row', gap: Spacing.sm },
  flex1: { flex: 1 },
  sectionHint: {
    fontSize: Typography.xs, color: Colors.textMuted,
    marginBottom: Spacing.sm, fontStyle: 'italic',
  },

  // Salvar
  saveSection: { gap: Spacing.sm, marginTop: Spacing.xl },
});
