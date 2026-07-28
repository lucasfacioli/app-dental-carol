// src/screens/whatsapp/WhatsAppScreen.tsx
// Central do WhatsApp — templates, envio em massa e configuração do chatbot

import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  Alert, TextInput, Modal, ActivityIndicator,
} from 'react-native';
import {
  MESSAGE_TEMPLATES, TEMPLATE_CATEGORIES,
  openWhatsApp, sendBulkMessages, MessageTemplate,
} from '../../services/whatsappService';
import { supabase } from '../../services/supabase';
import { getBirthdayPatients } from '../../services/reportsService';
import { Colors, Typography, Spacing, Radius, Shadows } from '../../theme';
import { ScreenHeader, Card, Button } from '../../components/UI';

// ========================
// CARD DE TEMPLATE
// ========================
function TemplateCard({
  template,
  onPreview,
  onSend,
}: {
  template: MessageTemplate;
  onPreview: () => void;
  onSend: () => void;
}) {
  return (
    <TouchableOpacity style={styles.templateCard} onPress={onPreview} activeOpacity={0.85}>
      <Text style={styles.templateEmoji}>{template.emoji}</Text>
      <View style={{ flex: 1 }}>
        <Text style={styles.templateName}>{template.name}</Text>
        <Text style={styles.templateCategory}>{template.category}</Text>
      </View>
      <TouchableOpacity style={styles.sendBtn} onPress={onSend}>
        <Text style={styles.sendBtnText}>Enviar</Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );
}

// ========================
// MODAL: PREVIEW DO TEMPLATE
// ========================
function PreviewModal({
  template, onClose, onSend,
}: {
  template: MessageTemplate;
  onClose: () => void;
  onSend: (customVars: Record<string, string>) => void;
}) {
  const [vars, setVars] = useState<Record<string, string>>({
    patientName: 'João Silva',
    date: '15/01/2025',
    time: '14:30',
    dentist: 'Dra. Maria',
    clinic: 'Dra. Caroline Mendes Odontologia',
    amount: '250,00',
    dueDate: '20/01/2025',
    months: '6',
    total: '1.500,00',
    expiryDate: '30/01/2025',
    newDate: '20/01/2025',
    newTime: '10:00',
  });

  const preview = template.template(vars);

  return (
    <Modal visible transparent animationType="slide">
      <View style={styles.modalOverlay}>
        <View style={styles.modal}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{template.emoji} {template.name}</Text>
            <TouchableOpacity onPress={onClose}>
              <Text style={{ color: Colors.white, fontSize: 20 }}>✕</Text>
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={{ padding: Spacing.base }}>
            {/* Preview da mensagem */}
            <View style={styles.previewBubble}>
              <Text style={styles.previewText}>{preview}</Text>
            </View>

            {/* Botões de ação */}
            <View style={styles.previewActions}>
              <Button
                label="📱 Abrir WhatsApp"
                onPress={() => {
                  const phone = vars.phone || '';
                  if (!phone) { Alert.alert('Digite o telefone do paciente'); return; }
                  openWhatsApp(phone, preview);
                  onClose();
                }}
                fullWidth variant="secondary" size="lg"
              />
              <Button label="Fechar" onPress={onClose} variant="ghost" fullWidth />
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// ========================
// TELA PRINCIPAL
// ========================
export default function WhatsAppScreen({ navigation }: any) {
  const [activeTab, setActiveTab] = useState<'templates' | 'bulk' | 'birthdays' | 'chatbot'>('templates');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [previewTemplate, setPreviewTemplate] = useState<MessageTemplate | null>(null);
  const [birthdays, setBirthdays] = useState<any[]>([]);
  const [loadingBirthdays, setLoadingBirthdays] = useState(false);
  const [sendingBirthdays, setSendingBirthdays] = useState(false);

  useEffect(() => {
    if (activeTab === 'birthdays') loadBirthdays();
  }, [activeTab]);

  const loadBirthdays = async () => {
    setLoadingBirthdays(true);
    const data = await getBirthdayPatients();
    setBirthdays(data);
    setLoadingBirthdays(false);
  };

  const handleSendBirthdayMessages = async () => {
    Alert.alert(
      '🎂 Mensagens de Aniversário',
      `Enviar mensagem para ${birthdays.length} aniversariante(s) do mês?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Enviar', onPress: async () => {
            setSendingBirthdays(true);
            try {
              const contacts = birthdays.map(p => ({
                phone: p.whatsapp || p.phone,
                name: p.full_name,
                vars: { clinic: 'Dra. Caroline Mendes Odontologia' },
              }));
              const results = await sendBulkMessages(contacts, 'birthday');
              const success = results.filter(r => r.success).length;
              Alert.alert('✅ Concluído!', `${success}/${results.length} mensagens enviadas com sucesso.`);
            } catch (e: any) {
              Alert.alert('Erro', e.message);
            } finally {
              setSendingBirthdays(false);
            }
          }
        }
      ]
    );
  };

  const filteredTemplates = selectedCategory
    ? MESSAGE_TEMPLATES.filter(t => t.category === selectedCategory)
    : MESSAGE_TEMPLATES;

  const TABS = [
    { key: 'templates', label: '📝 Templates', desc: 'Mensagens prontas' },
    { key: 'bulk', label: '📢 Em massa', desc: 'Campanhas' },
    { key: 'birthdays', label: '🎂 Aniversários', desc: 'Automático' },
    { key: 'chatbot', label: '🤖 Chatbot', desc: 'Configuração' },
  ];

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="WhatsApp"
        subtitle="Mensagens e automação"
        onBack={() => navigation.goBack()}
      />

      {/* Abas */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabs}>
        {TABS.map(tab => (
          <TouchableOpacity
            key={tab.key}
            style={[styles.tab, activeTab === tab.key && styles.tabActive]}
            onPress={() => setActiveTab(tab.key as any)}
          >
            <Text style={[styles.tabLabel, activeTab === tab.key && styles.tabLabelActive]}>
              {tab.label}
            </Text>
            <Text style={styles.tabDesc}>{tab.desc}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={styles.content}>

        {/* ── ABA: TEMPLATES ── */}
        {activeTab === 'templates' && (
          <View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryFilter}>
              {['', ...TEMPLATE_CATEGORIES].map(cat => (
                <TouchableOpacity
                  key={cat || 'all'}
                  style={[styles.catChip, selectedCategory === cat && styles.catChipActive]}
                  onPress={() => setSelectedCategory(cat)}
                >
                  <Text style={[styles.catChipText, selectedCategory === cat && styles.catChipTextActive]}>
                    {cat || 'Todos'}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {filteredTemplates.map(template => (
              <TemplateCard
                key={template.id}
                template={template}
                onPreview={() => setPreviewTemplate(template)}
                onSend={() => setPreviewTemplate(template)}
              />
            ))}
          </View>
        )}

        {/* ── ABA: EM MASSA ── */}
        {activeTab === 'bulk' && (
          <View>
            <Card style={styles.infoCard}>
              <Text style={styles.infoTitle}>📢 Campanhas em Massa</Text>
              <Text style={styles.infoText}>
                Envie mensagens personalizadas para grupos de pacientes. Selecione um template e o público-alvo.
              </Text>
            </Card>

            {[
              {
                title: '👋 Reativação de Inativos',
                desc: 'Pacientes sem consulta há mais de 6 meses',
                icon: '👋',
                color: Colors.accent,
                templateId: 'reactivation',
              },
              {
                title: '💰 Lembrete de Pagamento',
                desc: 'Pacientes com parcelas em atraso',
                icon: '💰',
                color: Colors.warning,
                templateId: 'payment_reminder',
              },
              {
                title: '⏳ Orçamento Vencendo',
                desc: 'Orçamentos com validade próxima',
                icon: '⏳',
                color: Colors.danger,
                templateId: 'budget_expiring',
              },
            ].map(campaign => (
              <TouchableOpacity
                key={campaign.templateId}
                style={[styles.campaignCard, { borderLeftColor: campaign.color }]}
                onPress={() => Alert.alert(
                  campaign.title,
                  'Esta funcionalidade envia mensagens via Z-API. Configure sua instância em Configurações → WhatsApp.',
                  [{ text: 'OK' }]
                )}
              >
                <Text style={styles.campaignIcon}>{campaign.icon}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.campaignTitle}>{campaign.title}</Text>
                  <Text style={styles.campaignDesc}>{campaign.desc}</Text>
                </View>
                <Text style={styles.campaignArrow}>→</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* ── ABA: ANIVERSÁRIOS ── */}
        {activeTab === 'birthdays' && (
          <View>
            <Card style={styles.infoCard}>
              <Text style={styles.infoTitle}>🎂 Aniversariantes do Mês</Text>
              <Text style={styles.infoText}>
                Envie mensagens automáticas para todos os pacientes que fazem aniversário este mês.
              </Text>
            </Card>

            {loadingBirthdays ? (
              <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: Spacing.xl }} />
            ) : birthdays.length === 0 ? (
              <View style={styles.empty}>
                <Text style={{ fontSize: 48 }}>🎂</Text>
                <Text style={styles.emptyTitle}>Nenhum aniversariante este mês</Text>
              </View>
            ) : (
              <>
                <Button
                  label={sendingBirthdays ? 'Enviando...' : `🎂 Enviar para ${birthdays.length} aniversariante(s)`}
                  onPress={handleSendBirthdayMessages}
                  loading={sendingBirthdays}
                  fullWidth size="lg"
                />
                <View style={{ marginTop: Spacing.md }}>
                  {birthdays.map(p => {
                    const day = new Date(p.birth_date).getDate();
                    const isToday = day === new Date().getDate();
                    return (
                      <TouchableOpacity
                        key={p.id}
                        style={[styles.birthdayCard, isToday && styles.birthdayCardToday]}
                        onPress={() => openWhatsApp(
                          p.whatsapp || p.phone,
                          `🎂 Feliz Aniversário, ${p.full_name.split(' ')[0]}! 😊`
                        )}
                      >
                        <Text style={styles.birthdayDay}>
                          {isToday ? '🎉' : `Dia ${day}`}
                        </Text>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.birthdayName}>{p.full_name}</Text>
                          <Text style={styles.birthdayPhone}>{p.whatsapp || p.phone}</Text>
                        </View>
                        <Text style={styles.birthdayWa}>💬</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}
          </View>
        )}

        {/* ── ABA: CHATBOT ── */}
        {activeTab === 'chatbot' && (
          <View>
            <Card style={styles.infoCard}>
              <Text style={styles.infoTitle}>🤖 Chatbot WhatsApp</Text>
              <Text style={styles.infoText}>
                O chatbot responde automaticamente às mensagens dos pacientes fora do horário comercial e encaminha agendamentos.
              </Text>
            </Card>

            {/* Status */}
            <View style={[styles.statusCard, { borderColor: Colors.warning }]}>
              <Text style={{ fontSize: 24 }}>⚙️</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.statusTitle}>Chatbot não configurado</Text>
                <Text style={styles.statusDesc}>Configure a integração com Z-API para ativar</Text>
              </View>
            </View>

            {/* Passos de configuração */}
            <Text style={styles.sectionTitle}>Como configurar:</Text>
            {[
              { n: '1', title: 'Criar conta no Z-API', desc: 'Acesse z-api.io e crie sua instância gratuitamente', url: 'https://z-api.io' },
              { n: '2', title: 'Conectar o WhatsApp Business', desc: 'Escaneie o QR Code na plataforma Z-API com seu celular' },
              { n: '3', title: 'Copiar credenciais', desc: 'Copie o Instance ID e Token do painel Z-API' },
              { n: '4', title: 'Inserir no app', desc: 'Vá em Configurações → WhatsApp e cole suas credenciais' },
              { n: '5', title: 'Testar', desc: 'Envie uma mensagem para o número e veja o chatbot responder' },
            ].map(step => (
              <View key={step.n} style={styles.step}>
                <View style={styles.stepNum}>
                  <Text style={styles.stepNumText}>{step.n}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.stepTitle}>{step.title}</Text>
                  <Text style={styles.stepDesc}>{step.desc}</Text>
                </View>
              </View>
            ))}

            {/* Fluxo do chatbot */}
            <Text style={styles.sectionTitle}>Fluxo do chatbot:</Text>
            <View style={styles.flowCard}>
              {[
                '👋 Paciente manda qualquer mensagem',
                '🤖 Bot responde com menu de opções',
                '📅 Paciente escolhe "Agendar consulta"',
                '📝 Bot coleta nome e procedimento',
                '✅ Solicitação registrada no sistema',
                '👩‍💼 Equipe confirma horário e envia confirmação',
              ].map((step, i) => (
                <View key={i} style={styles.flowStep}>
                  <View style={styles.flowDot} />
                  <Text style={styles.flowText}>{step}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

      </ScrollView>

      {previewTemplate && (
        <PreviewModal
          template={previewTemplate}
          onClose={() => setPreviewTemplate(null)}
          onSend={() => setPreviewTemplate(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.base, paddingBottom: Spacing.xxxl * 2 },

  tabs: {
    backgroundColor: Colors.white,
    borderBottomWidth: 1, borderBottomColor: Colors.divider,
    paddingVertical: Spacing.xs,
  },
  tab: {
    paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm,
    borderBottomWidth: 2, borderBottomColor: 'transparent',
    minWidth: 90, alignItems: 'center',
  },
  tabActive: { borderBottomColor: Colors.primary },
  tabLabel: { fontSize: Typography.sm, color: Colors.textSecondary, fontWeight: Typography.medium },
  tabLabelActive: { color: Colors.primary, fontWeight: Typography.bold },
  tabDesc: { fontSize: 10, color: Colors.textMuted, marginTop: 2 },

  categoryFilter: { marginBottom: Spacing.md },
  catChip: {
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs,
    borderRadius: Radius.full, borderWidth: 1.5,
    borderColor: Colors.border, backgroundColor: Colors.white, marginRight: Spacing.xs,
  },
  catChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  catChipText: { fontSize: 11, fontWeight: Typography.semibold, color: Colors.textSecondary },
  catChipTextActive: { color: Colors.white },

  templateCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.white, borderRadius: Radius.md,
    padding: Spacing.md, marginBottom: Spacing.sm,
    gap: Spacing.md, borderWidth: 1, borderColor: Colors.border, ...Shadows.sm,
  },
  templateEmoji: { fontSize: 28 },
  templateName: { fontSize: Typography.sm, fontWeight: Typography.semibold, color: Colors.textPrimary },
  templateCategory: { fontSize: Typography.xs, color: Colors.textMuted, marginTop: 2 },
  sendBtn: {
    backgroundColor: Colors.primary, borderRadius: Radius.full,
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs,
  },
  sendBtnText: { color: Colors.white, fontSize: Typography.xs, fontWeight: Typography.bold },

  infoCard: { marginBottom: Spacing.md, backgroundColor: Colors.primaryFade, borderWidth: 1, borderColor: Colors.primary + '30' },
  infoTitle: { fontSize: Typography.base, fontWeight: Typography.bold, color: Colors.primary, marginBottom: Spacing.xs },
  infoText: { fontSize: Typography.sm, color: Colors.textSecondary, lineHeight: 20 },

  campaignCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.white, borderRadius: Radius.md,
    padding: Spacing.md, marginBottom: Spacing.sm,
    borderLeftWidth: 4, gap: Spacing.md, ...Shadows.sm,
  },
  campaignIcon: { fontSize: 28 },
  campaignTitle: { fontSize: Typography.base, fontWeight: Typography.bold, color: Colors.textPrimary },
  campaignDesc: { fontSize: Typography.xs, color: Colors.textSecondary, marginTop: 2 },
  campaignArrow: { fontSize: 22, color: Colors.textMuted },

  birthdayCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.white, borderRadius: Radius.md,
    padding: Spacing.md, marginBottom: Spacing.xs,
    gap: Spacing.md, ...Shadows.sm,
  },
  birthdayCardToday: { backgroundColor: Colors.warningLight, borderWidth: 1.5, borderColor: Colors.warning },
  birthdayDay: { fontSize: Typography.lg, fontWeight: Typography.heavy, color: Colors.primary, width: 50 },
  birthdayName: { fontSize: Typography.sm, fontWeight: Typography.semibold, color: Colors.textPrimary },
  birthdayPhone: { fontSize: Typography.xs, color: Colors.textSecondary, marginTop: 2 },
  birthdayWa: { fontSize: 24 },

  statusCard: {
    flexDirection: 'row', alignItems: 'center',
    borderRadius: Radius.md, borderWidth: 1.5,
    padding: Spacing.md, gap: Spacing.md,
    backgroundColor: Colors.warningLight, marginBottom: Spacing.lg,
  },
  statusTitle: { fontSize: Typography.sm, fontWeight: Typography.bold, color: Colors.textPrimary },
  statusDesc: { fontSize: Typography.xs, color: Colors.textSecondary },

  sectionTitle: {
    fontSize: Typography.sm, fontWeight: Typography.bold,
    color: Colors.textPrimary, marginBottom: Spacing.md,
    textTransform: 'uppercase', letterSpacing: 0.5,
  },
  step: {
    flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start',
    marginBottom: Spacing.md,
  },
  stepNum: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  stepNumText: { color: Colors.white, fontWeight: Typography.bold, fontSize: Typography.sm },
  stepTitle: { fontSize: Typography.sm, fontWeight: Typography.bold, color: Colors.textPrimary },
  stepDesc: { fontSize: Typography.xs, color: Colors.textSecondary, marginTop: 2, lineHeight: 18 },

  flowCard: {
    backgroundColor: Colors.white, borderRadius: Radius.lg,
    padding: Spacing.base, ...Shadows.sm,
  },
  flowStep: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  flowDot: {
    width: 10, height: 10, borderRadius: 5, backgroundColor: Colors.primary, flexShrink: 0,
  },
  flowText: { fontSize: Typography.sm, color: Colors.textPrimary },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modal: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: Radius.xl, borderTopRightRadius: Radius.xl,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: Colors.primary, padding: Spacing.xl,
    borderTopLeftRadius: Radius.xl, borderTopRightRadius: Radius.xl,
  },
  modalTitle: { fontSize: Typography.lg, fontWeight: Typography.heavy, color: Colors.white },
  previewBubble: {
    backgroundColor: '#DCF8C6', borderRadius: Radius.lg,
    padding: Spacing.base, marginBottom: Spacing.lg,
    borderTopRightRadius: 4,
    alignSelf: 'flex-end', maxWidth: '90%',
  },
  previewText: { fontSize: Typography.sm, color: Colors.textPrimary, lineHeight: 22 },
  previewActions: { gap: Spacing.sm },

  empty: { alignItems: 'center', padding: Spacing.xxxl },
  emptyTitle: { fontSize: Typography.lg, fontWeight: Typography.bold, color: Colors.textPrimary, marginTop: Spacing.md },
});
