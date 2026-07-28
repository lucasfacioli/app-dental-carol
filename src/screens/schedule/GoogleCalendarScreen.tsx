// src/screens/schedule/GoogleCalendarScreen.tsx
// Tela de configuração e status da integração com Google Calendar

import React, { useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet,
  TouchableOpacity, Alert, Linking,
} from 'react-native';
import { Colors, Typography, Spacing, Radius, Shadows } from '../../theme';
import { ScreenHeader, Card, Button } from '../../components/UI';

// ========================
// STATUS DE CONEXÃO
// ========================
function ConnectionStatus({ connected }: { connected: boolean }) {
  return (
    <View style={[
      styles.statusCard,
      { borderColor: connected ? Colors.success : Colors.warning },
    ]}>
      <View style={[styles.statusDot, { backgroundColor: connected ? Colors.success : Colors.warning }]} />
      <View style={{ flex: 1 }}>
        <Text style={styles.statusTitle}>
          {connected ? '✅ Google Calendar conectado' : '⚠️ Google Calendar não conectado'}
        </Text>
        <Text style={styles.statusSubtitle}>
          {connected
            ? 'Consultas são sincronizadas automaticamente'
            : 'Configure abaixo para ativar a sincronização'}
        </Text>
      </View>
    </View>
  );
}

// ========================
// PASSO A PASSO
// ========================
function SetupStep({
  number, title, description, actionLabel, onAction,
}: {
  number: number;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.step}>
      <View style={styles.stepNumber}>
        <Text style={styles.stepNumberText}>{number}</Text>
      </View>
      <View style={styles.stepContent}>
        <Text style={styles.stepTitle}>{title}</Text>
        <Text style={styles.stepDescription}>{description}</Text>
        {actionLabel && onAction && (
          <TouchableOpacity style={styles.stepAction} onPress={onAction}>
            <Text style={styles.stepActionText}>{actionLabel} →</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

// ========================
// TELA PRINCIPAL
// ========================
export default function GoogleCalendarScreen({ navigation }: any) {
  const [connected] = useState(false); // Virará true após configurar

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Google Calendar"
        subtitle="Sincronização com agenda"
        onBack={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={styles.content}>

        <ConnectionStatus connected={connected} />

        {/* O que a integração faz */}
        <Card style={styles.section}>
          <Text style={styles.sectionTitle}>📅 O que você ganha com a integração</Text>
          {[
            'Consultas agendadas no app aparecem automaticamente no Google Calendar',
            'Cada dentista pode ter seu próprio calendário sincronizado',
            'Lembretes automáticos chegam no celular do dentista via Google',
            'Dentistas parceiros recebem convite de evento no dia que atendem',
            'Funciona em iPhone, Android, Apple Watch e web',
            'Bloqueios de agenda (almoço, folga) sincronizados automaticamente',
          ].map((item, i) => (
            <View key={i} style={styles.benefitRow}>
              <Text style={styles.benefitDot}>✓</Text>
              <Text style={styles.benefitText}>{item}</Text>
            </View>
          ))}
        </Card>

        {/* Passo a passo */}
        <Card style={styles.section}>
          <Text style={styles.sectionTitle}>⚙️ Como configurar (1 vez só)</Text>

          <SetupStep
            number={1}
            title="Criar projeto no Google Cloud"
            description="Acesse console.cloud.google.com, crie um projeto chamado 'Dental App' e ative a Google Calendar API."
            actionLabel="Abrir Google Cloud Console"
            onAction={() => Linking.openURL('https://console.cloud.google.com')}
          />

          <SetupStep
            number={2}
            title="Criar credenciais OAuth2"
            description='No Google Cloud: APIs e Serviços → Credenciais → Criar credenciais → ID do cliente OAuth. Tipo: aplicativo iOS. Bundle ID: com.clinicadental.app'
          />

          <SetupStep
            number={3}
            title="Copiar o Client ID"
            description="Copie o valor que termina em .apps.googleusercontent.com e cole no arquivo src/services/scheduleService.ts na variável GOOGLE_CLIENT_ID."
          />

          <SetupStep
            number={4}
            title="Instalar biblioteca de autenticação"
            description="No terminal do VS Code, rode o comando abaixo para instalar o módulo de login com Google:"
          />

          <View style={styles.codeBlock}>
            <Text style={styles.codeText}>
              npx expo install expo-auth-session expo-web-browser
            </Text>
          </View>

          <SetupStep
            number={5}
            title="Conectar conta Google"
            description="Após configurar, volte nesta tela e toque em 'Conectar com Google' para fazer login e autorizar o acesso ao calendário."
          />
        </Card>

        {/* Botão de conexão */}
        <Button
          label={connected ? '🔄 Reconectar conta Google' : '🔗 Conectar com Google'}
          onPress={() => {
            Alert.alert(
              'Configuração necessária',
              'Complete os passos 1 a 4 antes de conectar. Precisa de ajuda?',
              [
                { text: 'Já configurei, conectar', onPress: () => Alert.alert('Em breve', 'Implementação OAuth2 disponível após inserir o Client ID no código.') },
                { text: 'Ver instruções', style: 'cancel' },
              ]
            );
          }}
          variant={connected ? 'secondary' : 'primary'}
          fullWidth size="lg" icon="📅"
        />

        {/* Configurações avançadas (quando conectado) */}
        {connected && (
          <Card style={[styles.section, { marginTop: Spacing.md }]}>
            <Text style={styles.sectionTitle}>⚙️ Configurações de sincronização</Text>
            {[
              { label: 'Sincronizar novos agendamentos', value: true },
              { label: 'Sincronizar alterações de status', value: true },
              { label: 'Sincronizar cancelamentos', value: true },
              { label: 'Enviar convites ao paciente', value: false },
              { label: 'Incluir nome do paciente no evento', value: true },
            ].map((item, i) => (
              <View key={i} style={styles.settingRow}>
                <Text style={styles.settingLabel}>{item.label}</Text>
                <View style={[
                  styles.toggle,
                  item.value && styles.toggleOn,
                ]}>
                  <View style={[styles.toggleKnob, item.value && styles.toggleKnobOn]} />
                </View>
              </View>
            ))}
          </Card>
        )}

        {/* Nota de privacidade */}
        <View style={styles.privacyNote}>
          <Text style={styles.privacyText}>
            🔒 O app solicita apenas permissão de leitura e escrita na agenda do Google. Nenhum dado de saúde é enviado ao Google — apenas horário, nome e procedimento.
          </Text>
        </View>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.base, paddingBottom: Spacing.xxxl * 2 },

  // Status
  statusCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: Radius.lg, padding: Spacing.lg,
    borderWidth: 2, marginBottom: Spacing.md,
    gap: Spacing.md, ...Shadows.sm,
  },
  statusDot: { width: 14, height: 14, borderRadius: 7 },
  statusTitle: { fontSize: Typography.base, fontWeight: Typography.bold, color: Colors.textPrimary },
  statusSubtitle: { fontSize: Typography.xs, color: Colors.textSecondary, marginTop: 3 },

  // Section
  section: { marginBottom: Spacing.md },
  sectionTitle: {
    fontSize: Typography.base, fontWeight: Typography.bold,
    color: Colors.textPrimary, marginBottom: Spacing.md,
  },

  // Benefits
  benefitRow: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.sm },
  benefitDot: { color: Colors.success, fontWeight: Typography.bold, fontSize: Typography.base },
  benefitText: { flex: 1, fontSize: Typography.sm, color: Colors.textSecondary, lineHeight: 20 },

  // Steps
  step: {
    flexDirection: 'row', gap: Spacing.md,
    marginBottom: Spacing.lg, alignItems: 'flex-start',
  },
  stepNumber: {
    width: 30, height: 30, borderRadius: 15,
    backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center',
    flexShrink: 0,
  },
  stepNumberText: { color: Colors.white, fontWeight: Typography.bold, fontSize: Typography.sm },
  stepContent: { flex: 1 },
  stepTitle: { fontSize: Typography.base, fontWeight: Typography.bold, color: Colors.textPrimary, marginBottom: 4 },
  stepDescription: { fontSize: Typography.sm, color: Colors.textSecondary, lineHeight: 20 },
  stepAction: { marginTop: Spacing.xs },
  stepActionText: { color: Colors.primaryLight, fontWeight: Typography.semibold, fontSize: Typography.sm },

  // Code block
  codeBlock: {
    backgroundColor: '#1E2D3D',
    borderRadius: Radius.md,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
    marginLeft: 46,
  },
  codeText: { color: '#A8D8A8', fontFamily: 'Courier', fontSize: 13 },

  // Settings
  settingRow: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  settingLabel: { fontSize: Typography.sm, color: Colors.textPrimary },
  toggle: {
    width: 44, height: 24, borderRadius: 12,
    backgroundColor: Colors.border,
    justifyContent: 'center', paddingHorizontal: 2,
  },
  toggleOn: { backgroundColor: Colors.success },
  toggleKnob: {
    width: 20, height: 20, borderRadius: 10,
    backgroundColor: Colors.white,
  },
  toggleKnobOn: { alignSelf: 'flex-end' },

  // Privacy
  privacyNote: {
    backgroundColor: Colors.primaryFade,
    borderRadius: Radius.md,
    padding: Spacing.md,
    marginTop: Spacing.md,
    borderWidth: 1, borderColor: Colors.primary + '30',
  },
  privacyText: { fontSize: Typography.xs, color: Colors.textSecondary, lineHeight: 18 },
});
