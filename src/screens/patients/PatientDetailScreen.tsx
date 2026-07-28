// src/screens/patients/PatientDetailScreen.tsx
// Perfil completo do paciente com abas: Dados, Prontuário, Financeiro, Arquivos

import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  Image, Alert, ActivityIndicator, Linking,
} from 'react-native';
import { format, differenceInYears } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { getPatientById, getPatientStats, deactivatePatient } from '../../services/patientService';
import { Patient } from '../../services/supabase';
import { Colors, Typography, Spacing, Radius, Shadows } from '../../theme';
import { ScreenHeader, Badge, InfoRow, Card, Button } from '../../components/UI';

const TABS = ['Dados', 'Prontuário', 'Financeiro', 'Arquivos'];

export default function PatientDetailScreen({ route, navigation }: any) {
  const { patientId } = route.params;
  const [patient, setPatient] = useState<Patient | null>(null);
  const [stats, setStats] = useState<any>(null);
  const [activeTab, setActiveTab] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, [patientId]);

  const loadData = async () => {
    setLoading(true);
    const [p, s] = await Promise.all([
      getPatientById(patientId),
      getPatientStats(patientId),
    ]);
    setPatient(p);
    setStats(s);
    setLoading(false);
  };

  const handleWhatsApp = () => {
    const number = (patient?.whatsapp || patient?.phone || '').replace(/\D/g, '');
    if (!number) return;
    Linking.openURL(`https://wa.me/55${number}`);
  };

  const handleCall = () => {
    const number = (patient?.phone || '').replace(/\D/g, '');
    if (!number) return;
    Linking.openURL(`tel:${number}`);
  };

  const handleDeactivate = () => {
    Alert.alert(
      'Inativar paciente',
      `Deseja inativar ${patient?.full_name}? Ele não aparecerá nas buscas, mas o histórico será mantido.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Inativar', style: 'destructive',
          onPress: async () => {
            await deactivatePatient(patientId);
            navigation.goBack();
          }
        }
      ]
    );
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (!patient) {
    return (
      <View style={[styles.container, styles.center]}>
        <Text style={styles.errorText}>Paciente não encontrado</Text>
      </View>
    );
  }

  const age = patient.birth_date
    ? differenceInYears(new Date(), new Date(patient.birth_date))
    : null;

  const initials = patient.full_name
    .split(' ').slice(0, 2).map(n => n[0]).join('').toUpperCase();

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Paciente"
        onBack={() => navigation.goBack()}
        rightAction={{
          label: 'Editar',
          icon: '✏️',
          onPress: () => navigation.navigate('PatientForm', { patientId }),
        }}
      />

      <ScrollView stickyHeaderIndices={[1]}>

        {/* Header do paciente */}
        <View style={styles.profileHeader}>
          {patient.photo_url ? (
            <Image source={{ uri: patient.photo_url }} style={styles.photo} />
          ) : (
            <View style={styles.photoFallback}>
              <Text style={styles.photoInitials}>{initials}</Text>
            </View>
          )}
          <Text style={styles.patientName}>{patient.full_name}</Text>
          {age && (
            <Text style={styles.patientAge}>{age} anos · {patient.gender === 'M' ? 'Masculino' : patient.gender === 'F' ? 'Feminino' : 'Outro'}</Text>
          )}

          {/* Alertas */}
          {patient.alerts && (
            <View style={styles.alertBanner}>
              <Text style={styles.alertBannerText}>⚠️ {patient.alerts}</Text>
            </View>
          )}

          {/* Ações rápidas */}
          <View style={styles.quickActions}>
            <TouchableOpacity style={[styles.quickBtn, { backgroundColor: Colors.success }]} onPress={handleWhatsApp}>
              <Text style={styles.quickBtnEmoji}>💬</Text>
              <Text style={styles.quickBtnLabel}>WhatsApp</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.quickBtn, { backgroundColor: Colors.primary }]} onPress={handleCall}>
              <Text style={styles.quickBtnEmoji}>📞</Text>
              <Text style={styles.quickBtnLabel}>Ligar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.quickBtn, { backgroundColor: Colors.accent }]}
              onPress={() => navigation.navigate('NewAppointment', { patientId })}
            >
              <Text style={styles.quickBtnEmoji}>📅</Text>
              <Text style={styles.quickBtnLabel}>Agendar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.quickBtn, { backgroundColor: Colors.warning }]}
              onPress={() => navigation.navigate('NewBudget', { patientId })}
            >
              <Text style={styles.quickBtnEmoji}>💰</Text>
              <Text style={styles.quickBtnLabel}>Orçamento</Text>
            </TouchableOpacity>
          </View>

          {/* Stats do paciente */}
          {stats && (
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{stats.totalAppointments}</Text>
                <Text style={styles.statLabel}>Consultas</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={[styles.statValue, { color: Colors.success }]}>
                  R$ {stats.totalSpent.toLocaleString('pt-BR', { minimumFractionDigits: 0 })}
                </Text>
                <Text style={styles.statLabel}>Total pago</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={[styles.statValue, { color: stats.pendingAmount > 0 ? Colors.warning : Colors.textMuted }]}>
                  R$ {stats.pendingAmount.toLocaleString('pt-BR', { minimumFractionDigits: 0 })}
                </Text>
                <Text style={styles.statLabel}>Pendente</Text>
              </View>
            </View>
          )}
        </View>

        {/* Abas */}
        <View style={styles.tabsContainer}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {TABS.map((tab, i) => (
              <TouchableOpacity
                key={tab}
                style={[styles.tab, activeTab === i && styles.tabActive]}
                onPress={() => setActiveTab(i)}
              >
                <Text style={[styles.tabLabel, activeTab === i && styles.tabLabelActive]}>
                  {tab}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Conteúdo das abas */}
        <View style={styles.tabContent}>

          {/* ABA: Dados */}
          {activeTab === 0 && (
            <View style={styles.section}>
              <Card>
                <InfoRow icon="📞" label="Telefone" value={patient.phone} />
                <InfoRow icon="💬" label="WhatsApp" value={patient.whatsapp || patient.phone} />
                <InfoRow icon="✉️" label="E-mail" value={patient.email || ''} />
                <InfoRow icon="🪪" label="CPF" value={patient.cpf || ''} />
                <InfoRow icon="📅" label="Data de nascimento"
                  value={patient.birth_date
                    ? format(new Date(patient.birth_date), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })
                    : ''} />
                <InfoRow icon="💼" label="Profissão" value={patient.occupation || ''} />
                <InfoRow icon="💡" label="Como nos conheceu"
                  value={patient.how_found_us || ''} />
              </Card>

              {(patient.street || patient.city) && (
                <Card style={{ marginTop: Spacing.md }}>
                  <Text style={styles.cardSectionTitle}>📍 Endereço</Text>
                  <InfoRow icon="🏠" label="Logradouro"
                    value={[patient.street, patient.number, patient.complement].filter(Boolean).join(', ')} />
                  <InfoRow icon="🏙️" label="Bairro / Cidade"
                    value={[patient.neighborhood, patient.city, patient.state].filter(Boolean).join(' — ')} />
                  <InfoRow icon="📮" label="CEP" value={patient.zip_code || ''} />
                </Card>
              )}

              {patient.insurance_name && (
                <Card style={{ marginTop: Spacing.md }}>
                  <Text style={styles.cardSectionTitle}>🏥 Convênio</Text>
                  <InfoRow icon="🏥" label="Convênio" value={patient.insurance_name} />
                  <InfoRow icon="💳" label="Carteirinha" value={patient.insurance_card || ''} />
                  <InfoRow icon="📅" label="Validade" value={patient.insurance_expiry || ''} />
                </Card>
              )}

              {patient.guardian_name && (
                <Card style={{ marginTop: Spacing.md }}>
                  <Text style={styles.cardSectionTitle}>👨‍👧 Responsável Legal</Text>
                  <InfoRow icon="👤" label="Nome" value={patient.guardian_name} />
                  <InfoRow icon="🔗" label="Parentesco" value={patient.guardian_relationship || ''} />
                  <InfoRow icon="📞" label="Telefone" value={patient.guardian_phone || ''} />
                </Card>
              )}

              <TouchableOpacity style={styles.deactivateBtn} onPress={handleDeactivate}>
                <Text style={styles.deactivateText}>🚫 Inativar paciente</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* ABA: Prontuário (Lote 5) */}
          {activeTab === 1 && (
            <View style={styles.comingSoon}>
              <Text style={styles.comingSoonEmoji}>🦷</Text>
              <Text style={styles.comingSoonTitle}>Prontuário Clínico</Text>
              <Text style={styles.comingSoonText}>Disponível no Lote 5</Text>
              <Text style={styles.comingSoonSub}>Odontograma, evolução clínica e imagens</Text>
            </View>
          )}

          {/* ABA: Financeiro (Lote 8) */}
          {activeTab === 2 && (
            <View style={styles.comingSoon}>
              <Text style={styles.comingSoonEmoji}>💰</Text>
              <Text style={styles.comingSoonTitle}>Financeiro do Paciente</Text>
              <Text style={styles.comingSoonText}>Disponível no Lote 8</Text>
              <Text style={styles.comingSoonSub}>Orçamentos, pagamentos e histórico financeiro</Text>
            </View>
          )}

          {/* ABA: Arquivos (Lote 5) */}
          {activeTab === 3 && (
            <View style={styles.comingSoon}>
              <Text style={styles.comingSoonEmoji}>📁</Text>
              <Text style={styles.comingSoonTitle}>Arquivos do Paciente</Text>
              <Text style={styles.comingSoonText}>Disponível no Lote 5</Text>
              <Text style={styles.comingSoonSub}>Raio-X, fotos, anamneses e receitas</Text>
            </View>
          )}

        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  center: { alignItems: 'center', justifyContent: 'center' },
  errorText: { color: Colors.textSecondary, fontSize: Typography.base },

  // Header do paciente
  profileHeader: {
    backgroundColor: Colors.primary,
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xl,
    paddingTop: Spacing.lg,
  },
  photo: { width: 90, height: 90, borderRadius: 45, borderWidth: 3, borderColor: Colors.white },
  photoFallback: {
    width: 90, height: 90, borderRadius: 45,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 3, borderColor: 'rgba(255,255,255,0.4)',
  },
  photoInitials: { fontSize: 30, fontWeight: Typography.bold, color: Colors.white },
  patientName: {
    fontSize: Typography.xl, fontWeight: Typography.heavy,
    color: Colors.white, marginTop: Spacing.sm, textAlign: 'center',
  },
  patientAge: { color: 'rgba(255,255,255,0.7)', fontSize: Typography.sm, marginTop: 4 },

  alertBanner: {
    backgroundColor: Colors.warning + '30',
    borderRadius: Radius.sm,
    padding: Spacing.sm,
    marginTop: Spacing.sm,
    borderWidth: 1, borderColor: Colors.warning + '60',
    width: '100%',
  },
  alertBannerText: { color: Colors.white, fontSize: Typography.sm, textAlign: 'center' },

  quickActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.lg,
  },
  quickBtn: {
    flex: 1, borderRadius: Radius.md,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
  },
  quickBtnEmoji: { fontSize: 20, marginBottom: 4 },
  quickBtnLabel: { color: Colors.white, fontSize: 11, fontWeight: Typography.semibold },

  statsRow: {
    flexDirection: 'row',
    marginTop: Spacing.lg,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: Radius.md,
    padding: Spacing.md,
    width: '100%',
  },
  statItem: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: Typography.md, fontWeight: Typography.heavy, color: Colors.white },
  statLabel: { fontSize: Typography.xs, color: 'rgba(255,255,255,0.65)', marginTop: 4 },
  statDivider: { width: 1, backgroundColor: 'rgba(255,255,255,0.2)', marginHorizontal: Spacing.sm },

  // Abas
  tabsContainer: {
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  tab: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: { borderBottomColor: Colors.primary },
  tabLabel: { fontSize: Typography.sm, color: Colors.textSecondary, fontWeight: Typography.medium },
  tabLabelActive: { color: Colors.primary, fontWeight: Typography.bold },

  // Conteúdo
  tabContent: { padding: Spacing.base },
  section: { gap: Spacing.md },
  cardSectionTitle: {
    fontSize: Typography.sm, fontWeight: Typography.bold,
    color: Colors.textSecondary, marginBottom: Spacing.sm,
    textTransform: 'uppercase', letterSpacing: 0.4,
  },
  deactivateBtn: {
    alignItems: 'center', padding: Spacing.lg,
    marginTop: Spacing.md,
  },
  deactivateText: { color: Colors.danger, fontSize: Typography.sm, fontWeight: Typography.medium },

  // Coming soon
  comingSoon: {
    alignItems: 'center', padding: Spacing.xxxl,
    backgroundColor: Colors.white, borderRadius: Radius.lg,
    ...Shadows.sm,
  },
  comingSoonEmoji: { fontSize: 48, marginBottom: Spacing.md },
  comingSoonTitle: { fontSize: Typography.lg, fontWeight: Typography.bold, color: Colors.textPrimary },
  comingSoonText: { fontSize: Typography.sm, color: Colors.accent, marginTop: Spacing.xs, fontWeight: Typography.semibold },
  comingSoonSub: { fontSize: Typography.sm, color: Colors.textSecondary, marginTop: Spacing.xs, textAlign: 'center' },
});
