// src/screens/partner/PartnerDentistScreen.tsx
// Dentista parceiro — gestão de sessões, divisão de receita e repasse

import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  Alert, Modal, ActivityIndicator,
} from 'react-native';
import { format, startOfMonth, endOfMonth, subMonths } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { supabase } from '../../services/supabase';
import { getPartnerReport, printReport, shareReport } from '../../services/reportsService';
import { generateFinancialReportPDF } from '../../services/financialService';
import { Colors, Typography, Spacing, Radius, Shadows } from '../../theme';
import { ScreenHeader, Card, Button, InputField } from '../../components/UI';

// ========================
// CARD DO PARCEIRO
// ========================
function PartnerCard({
  partner,
  onSelect,
  onEdit,
}: {
  partner: any;
  onSelect: () => void;
  onEdit: () => void;
}) {
  return (
    <TouchableOpacity style={styles.partnerCard} onPress={onSelect} activeOpacity={0.85}>
      <View style={styles.partnerAvatar}>
        <Text style={styles.partnerAvatarText}>
          {partner.full_name.split(' ').slice(0, 2).map((n: string) => n[0]).join('').toUpperCase()}
        </Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.partnerName}>{partner.full_name}</Text>
        <Text style={styles.partnerSpecialty}>{partner.specialty || 'Especialidade não informada'}</Text>
        <Text style={styles.partnerCRO}>{partner.cro ? `CRO: ${partner.cro}` : ''}</Text>
      </View>
      <View style={styles.partnerSplit}>
        <Text style={styles.partnerSplitValue}>{partner.revenue_split || 50}%</Text>
        <Text style={styles.partnerSplitLabel}>repasse</Text>
      </View>
      <TouchableOpacity style={styles.editBtn} onPress={onEdit}>
        <Text style={{ fontSize: 16 }}>✏️</Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );
}

// ========================
// MODAL RELATÓRIO DO PARCEIRO
// ========================
function PartnerReportModal({
  partner, onClose,
}: {
  partner: any;
  onClose: () => void;
}) {
  const [month, setMonth] = useState(new Date());
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [markingPaid, setMarkingPaid] = useState(false);

  useEffect(() => { loadReport(); }, [month]);

  const loadReport = async () => {
    setLoading(true);
    try {
      const r = await getPartnerReport(partner.id, month);
      setReport(r);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleMarkPaid = async () => {
    Alert.alert(
      '✅ Confirmar repasse',
      `Confirma pagamento de R$ ${report?.partnerAmount?.toFixed(2)} para ${partner.full_name}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Confirmar',
          onPress: async () => {
            setMarkingPaid(true);
            await supabase.from('partner_sessions').insert({
              partner_id: partner.id,
              session_date: month.toISOString().split('T')[0],
              total_revenue: report.totalRevenue,
              partner_split_percent: report.splitPercent,
              partner_amount: report.partnerAmount,
              clinic_amount: report.clinicAmount,
              paid_to_partner: true,
              paid_at: new Date().toISOString(),
            });
            setMarkingPaid(false);
            Alert.alert('✅ Repasse registrado!', `R$ ${report?.partnerAmount?.toFixed(2)} pago para ${partner.full_name}`);
          }
        }
      ]
    );
  };

  return (
    <Modal visible transparent animationType="slide">
      <View style={styles.modalOverlay}>
        <View style={styles.modal}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>👨‍⚕️ {partner.full_name}</Text>
            <TouchableOpacity onPress={onClose}>
              <Text style={{ color: Colors.white, fontSize: 20 }}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Seletor de mês */}
          <View style={styles.monthSelector}>
            <TouchableOpacity onPress={() => setMonth(m => subMonths(m, 1))}>
              <Text style={styles.monthArrow}>‹</Text>
            </TouchableOpacity>
            <Text style={styles.monthLabel}>
              {format(month, "MMMM 'de' yyyy", { locale: ptBR })}
            </Text>
            <TouchableOpacity onPress={() => setMonth(m => {
              const next = new Date(m);
              next.setMonth(next.getMonth() + 1);
              return next > new Date() ? m : next;
            })}>
              <Text style={styles.monthArrow}>›</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: Spacing.base }}>
            {loading ? (
              <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: Spacing.xl }} />
            ) : report ? (
              <>
                {/* KPIs */}
                <View style={styles.reportKpis}>
                  <View style={styles.reportKpi}>
                    <Text style={styles.kpiValue}>R$ {report.totalRevenue.toFixed(2)}</Text>
                    <Text style={styles.kpiLabel}>Receita total</Text>
                  </View>
                  <View style={[styles.reportKpi, { borderColor: Colors.success }]}>
                    <Text style={[styles.kpiValue, { color: Colors.success }]}>
                      R$ {report.clinicAmount.toFixed(2)}
                    </Text>
                    <Text style={styles.kpiLabel}>Clínica ({100 - report.splitPercent}%)</Text>
                  </View>
                  <View style={[styles.reportKpi, { borderColor: Colors.accent }]}>
                    <Text style={[styles.kpiValue, { color: Colors.accent }]}>
                      R$ {report.partnerAmount.toFixed(2)}
                    </Text>
                    <Text style={styles.kpiLabel}>Parceiro ({report.splitPercent}%)</Text>
                  </View>
                </View>

                {/* Consultas realizadas */}
                <Text style={styles.sectionTitle}>
                  📅 {report.totalAppointments} consulta{report.totalAppointments !== 1 ? 's' : ''} realizadas
                </Text>
                {(report.appointments || []).slice(0, 10).map((appt: any) => (
                  <View key={appt.id} style={styles.apptRow}>
                    <Text style={styles.apptDate}>
                      {format(new Date(appt.start_time), 'dd/MM')}
                    </Text>
                    <Text style={styles.apptPatient} numberOfLines={1}>
                      {appt.patient?.full_name || '—'}
                    </Text>
                    <Text style={styles.apptProc} numberOfLines={1}>
                      {appt.procedure_name || 'Consulta'}
                    </Text>
                  </View>
                ))}
                {report.appointments?.length > 10 && (
                  <Text style={styles.moreAppts}>
                    + {report.appointments.length - 10} consultas...
                  </Text>
                )}

                {/* Ações */}
                <View style={{ gap: Spacing.sm, marginTop: Spacing.lg }}>
                  {report.totalRevenue > 0 && (
                    <Button
                      label={markingPaid ? 'Registrando...' : `✅ Registrar repasse de R$ ${report.partnerAmount.toFixed(2)}`}
                      onPress={handleMarkPaid}
                      loading={markingPaid}
                      fullWidth size="lg"
                    />
                  )}
                  <Button label="Fechar" onPress={onClose} variant="ghost" fullWidth />
                </View>
              </>
            ) : (
              <View style={styles.empty}>
                <Text style={styles.emptyEmoji}>📭</Text>
                <Text style={styles.emptyTitle}>Nenhum dado encontrado</Text>
                <Text style={styles.emptySubtitle}>Sem consultas realizadas neste mês</Text>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// ========================
// TELA PRINCIPAL
// ========================
export default function PartnerDentistScreen({ navigation }: any) {
  const [partners, setPartners] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPartner, setSelectedPartner] = useState<any>(null);

  useEffect(() => { loadPartners(); }, []);

  const loadPartners = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('role', 'partner_dentist')
      .eq('is_active', true)
      .order('full_name');
    setPartners(data || []);
    setLoading(false);
  };

  const handleAddPartner = () => {
    Alert.alert(
      'Cadastrar Dentista Parceiro',
      'Para cadastrar um dentista parceiro:\n\n1. Vá em Configurações → Usuários\n2. Crie um novo usuário\n3. Selecione o perfil "Dentista Parceiro"\n4. Defina o percentual de repasse',
      [{ text: 'OK' }]
    );
  };

  // Histórico de repasses
  const [repasses, setRepasses] = useState<any[]>([]);
  useEffect(() => {
    supabase.from('partner_sessions')
      .select('*, partner:profiles(full_name)')
      .eq('paid_to_partner', true)
      .order('created_at', { ascending: false })
      .limit(20)
      .then(({ data }) => setRepasses(data || []));
  }, []);

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Dentistas Parceiros"
        subtitle="Sessões e repasses"
        onBack={() => navigation.goBack()}
        rightAction={{ label: 'Adicionar', icon: '＋', onPress: handleAddPartner }}
      />

      <ScrollView contentContainerStyle={styles.content}>

        {/* Info */}
        <View style={styles.infoCard}>
          <Text style={styles.infoIcon}>ℹ️</Text>
          <Text style={styles.infoText}>
            Dentistas parceiros atendem no consultório em dias específicos. O sistema divide automaticamente a receita conforme o percentual configurado.
          </Text>
        </View>

        {/* Lista de parceiros */}
        <Text style={styles.sectionTitle}>Parceiros ativos</Text>
        {loading ? (
          <ActivityIndicator color={Colors.primary} style={{ marginTop: Spacing.xl }} />
        ) : partners.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>👨‍⚕️</Text>
            <Text style={styles.emptyTitle}>Nenhum parceiro cadastrado</Text>
            <Text style={styles.emptySubtitle}>
              Cadastre dentistas parceiros em Configurações → Usuários
            </Text>
          </View>
        ) : (
          partners.map(p => (
            <PartnerCard
              key={p.id}
              partner={p}
              onSelect={() => setSelectedPartner(p)}
              onEdit={() => setSelectedPartner(p)}
            />
          ))
        )}

        {/* Como funciona */}
        <Text style={[styles.sectionTitle, { marginTop: Spacing.xl }]}>Como funciona</Text>
        <Card style={styles.howCard}>
          {[
            { emoji: '📅', text: 'Parceiro atende no consultório — agenda separada com cor diferente' },
            { emoji: '💰', text: 'Cada procedimento gera receita registrada no nome do parceiro' },
            { emoji: '📊', text: 'Sistema calcula automaticamente o split (ex: 50% clínica / 50% parceiro)' },
            { emoji: '✅', text: 'Ao final do mês, gere o relatório e registre o repasse' },
            { emoji: '📄', text: 'Comprovante de repasse gerado em PDF para documentação' },
          ].map((item, i) => (
            <View key={i} style={styles.howRow}>
              <Text style={styles.howEmoji}>{item.emoji}</Text>
              <Text style={styles.howText}>{item.text}</Text>
            </View>
          ))}
        </Card>

        {/* Histórico de repasses */}
        {repasses.length > 0 && (
          <>
            <Text style={[styles.sectionTitle, { marginTop: Spacing.xl }]}>Histórico de repasses</Text>
            {repasses.map(r => (
              <View key={r.id} style={styles.repasseCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.repasseName}>{r.partner?.full_name}</Text>
                  <Text style={styles.repasseDate}>
                    {format(new Date(r.session_date), "MMMM 'de' yyyy", { locale: ptBR })}
                  </Text>
                </View>
                <View style={styles.repasseValues}>
                  <Text style={styles.repasseAmount}>R$ {r.partner_amount?.toFixed(2)}</Text>
                  <Text style={styles.repasseSplit}>{r.partner_split_percent}% do total</Text>
                </View>
              </View>
            ))}
          </>
        )}

      </ScrollView>

      {selectedPartner && (
        <PartnerReportModal
          partner={selectedPartner}
          onClose={() => { setSelectedPartner(null); loadPartners(); }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.base, paddingBottom: Spacing.xxxl * 2 },

  infoCard: {
    flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm,
    backgroundColor: Colors.primaryFade, borderRadius: Radius.md,
    padding: Spacing.md, marginBottom: Spacing.lg,
    borderWidth: 1, borderColor: Colors.primary + '30',
  },
  infoIcon: { fontSize: 20 },
  infoText: { flex: 1, fontSize: Typography.sm, color: Colors.textSecondary, lineHeight: 20 },

  sectionTitle: {
    fontSize: Typography.sm, fontWeight: Typography.bold,
    color: Colors.textSecondary, marginBottom: Spacing.sm,
    textTransform: 'uppercase', letterSpacing: 0.5,
  },

  partnerCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.white, borderRadius: Radius.lg,
    padding: Spacing.md, marginBottom: Spacing.sm,
    gap: Spacing.md, ...Shadows.sm,
  },
  partnerAvatar: {
    width: 50, height: 50, borderRadius: 25,
    backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  partnerAvatarText: { color: Colors.white, fontWeight: Typography.bold, fontSize: Typography.md },
  partnerName: { fontSize: Typography.base, fontWeight: Typography.bold, color: Colors.textPrimary },
  partnerSpecialty: { fontSize: Typography.xs, color: Colors.accent, marginTop: 2 },
  partnerCRO: { fontSize: Typography.xs, color: Colors.textMuted, marginTop: 2 },
  partnerSplit: { alignItems: 'center' },
  partnerSplitValue: { fontSize: Typography.xl, fontWeight: Typography.heavy, color: Colors.primary },
  partnerSplitLabel: { fontSize: 10, color: Colors.textMuted },
  editBtn: { padding: Spacing.xs },

  howCard: { gap: Spacing.sm },
  howRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.md },
  howEmoji: { fontSize: 20, width: 28 },
  howText: { flex: 1, fontSize: Typography.sm, color: Colors.textSecondary, lineHeight: 20 },

  repasseCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.white, borderRadius: Radius.md,
    padding: Spacing.md, marginBottom: Spacing.sm,
    borderLeftWidth: 4, borderLeftColor: Colors.success, ...Shadows.sm,
  },
  repasseName: { fontSize: Typography.sm, fontWeight: Typography.bold, color: Colors.textPrimary },
  repasseDate: { fontSize: Typography.xs, color: Colors.textSecondary, marginTop: 2, textTransform: 'capitalize' },
  repasseValues: { alignItems: 'flex-end' },
  repasseAmount: { fontSize: Typography.base, fontWeight: Typography.heavy, color: Colors.success },
  repasseSplit: { fontSize: Typography.xs, color: Colors.textMuted },

  empty: { alignItems: 'center', padding: Spacing.xxxl },
  emptyEmoji: { fontSize: 52, marginBottom: Spacing.md },
  emptyTitle: { fontSize: Typography.lg, fontWeight: Typography.bold, color: Colors.textPrimary },
  emptySubtitle: { fontSize: Typography.sm, color: Colors.textSecondary, textAlign: 'center', marginTop: Spacing.sm },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modal: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: Radius.xl, borderTopRightRadius: Radius.xl,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: Colors.primary, padding: Spacing.xl,
    borderTopLeftRadius: Radius.xl, borderTopRightRadius: Radius.xl,
  },
  modalTitle: { fontSize: Typography.lg, fontWeight: Typography.heavy, color: Colors.white },
  monthSelector: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: Spacing.base, borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  monthArrow: { fontSize: 32, color: Colors.primary, paddingHorizontal: Spacing.lg },
  monthLabel: { fontSize: Typography.md, fontWeight: Typography.bold, color: Colors.textPrimary, textTransform: 'capitalize' },
  reportKpis: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.lg },
  reportKpi: {
    flex: 1, backgroundColor: Colors.background,
    borderRadius: Radius.md, padding: Spacing.sm,
    alignItems: 'center', borderWidth: 1.5, borderColor: Colors.primary,
  },
  kpiValue: { fontSize: Typography.sm, fontWeight: Typography.heavy, color: Colors.primary },
  kpiLabel: { fontSize: 10, color: Colors.textMuted, textAlign: 'center', marginTop: 2 },
  sectionTitle: {
    fontSize: Typography.sm, fontWeight: Typography.bold,
    color: Colors.textSecondary, marginBottom: Spacing.sm,
    textTransform: 'uppercase',
  },
  apptRow: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    paddingVertical: Spacing.xs, borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  apptDate: { width: 36, fontSize: Typography.xs, color: Colors.textMuted },
  apptPatient: { flex: 1, fontSize: Typography.xs, color: Colors.textPrimary, fontWeight: Typography.medium },
  apptProc: { flex: 1, fontSize: Typography.xs, color: Colors.textSecondary },
  moreAppts: { fontSize: Typography.xs, color: Colors.textMuted, textAlign: 'center', padding: Spacing.sm, fontStyle: 'italic' },
});
