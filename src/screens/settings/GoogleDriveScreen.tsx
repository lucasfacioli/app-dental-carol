// src/screens/settings/GoogleDriveScreen.tsx
// Tela de configuração e autenticação do Google Drive

import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  Alert, ActivityIndicator, Linking, Image,
} from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import {
  GOOGLE_DRIVE_CONFIG,
  setDriveAccessToken,
  getDriveAccessToken,
  getDriveStats,
  ensureRootFolder,
} from '../../services/googleDriveService';
import { Colors, Typography, Spacing, Radius, Shadows } from '../../theme';
import { ScreenHeader, Button, Card } from '../../components/UI';
import * as SecureStore from 'expo-secure-store';

const STORAGE_KEY = 'google_drive_token';

export default function GoogleDriveScreen({ navigation }: any) {
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [creatingFolders, setCreatingFolders] = useState(false);
  const [stats, setStats] = useState<{ used: string; total: string; percentUsed: number } | null>(null);
  const [rootFolderId, setRootFolderId] = useState<string | null>(null);

  useEffect(() => { checkConnection(); }, []);

  const checkConnection = async () => {
    setLoading(true);
    try {
      const token = await SecureStore.getItemAsync(STORAGE_KEY);
      if (token) {
        setDriveAccessToken(token);
        setConnected(true);
        loadStats();
      }
    } catch {}
    setLoading(false);
  };

  const loadStats = async () => {
    try {
      const s = await getDriveStats();
      setStats(s);
    } catch {}
  };

  // Inicia o fluxo OAuth2 com Google
  const handleConnect = async () => {
    setConnecting(true);
    try {
      // URL de autorização OAuth2 do Google
      const redirectUri = 'https://auth.expo.io/@seu-usuario/dental-app';
      const authUrl =
        `https://accounts.google.com/o/oauth2/v2/auth` +
        `?client_id=${GOOGLE_DRIVE_CONFIG.CLIENT_ID}` +
        `&redirect_uri=${encodeURIComponent(redirectUri)}` +
        `&response_type=token` +
        `&scope=${encodeURIComponent(GOOGLE_DRIVE_CONFIG.SCOPES.join(' '))}` +
        `&prompt=select_account`;

      const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUri);

      if (result.type === 'success' && result.url) {
        // Extrair access_token da URL de retorno
        const params = new URLSearchParams(result.url.split('#')[1]);
        const token = params.get('access_token');

        if (token) {
          await SecureStore.setItemAsync(STORAGE_KEY, token);
          setDriveAccessToken(token);
          setConnected(true);
          loadStats();
          Alert.alert('✅ Conectado!', 'Google Drive vinculado com sucesso.');
        }
      }
    } catch (e: any) {
      Alert.alert('Erro', 'Não foi possível conectar. Tente novamente.\n\n' + e.message);
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = () => {
    Alert.alert(
      'Desconectar Google Drive',
      'Isso não apaga os arquivos já enviados. Deseja continuar?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Desconectar',
          style: 'destructive',
          onPress: async () => {
            await SecureStore.deleteItemAsync(STORAGE_KEY);
            setDriveAccessToken('');
            setConnected(false);
            setStats(null);
          },
        },
      ]
    );
  };

  const handleCreateFolders = async () => {
    setCreatingFolders(true);
    try {
      const folderId = await ensureRootFolder();
      setRootFolderId(folderId);
      Alert.alert(
        '✅ Estrutura criada!',
        'As pastas foram criadas no Google Drive:\n\n' +
        '📁 Dra. Caroline Mendes — Odontologia\n' +
        '  └── 📁 Pacientes\n' +
        '  └── 📁 Relatorios\n' +
        '  └── 📁 Financeiro\n' +
        '  └── 📁 Clinica\n\n' +
        'Confira no Google Drive!'
      );
    } catch (e: any) {
      Alert.alert('Erro', e.message);
    } finally {
      setCreatingFolders(false);
    }
  };

  const openDrive = () => {
    Linking.openURL('https://drive.google.com');
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <ScreenHeader title="Google Drive" subtitle="Storage de imagens" onBack={() => navigation.goBack()} />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Google Drive"
        subtitle="Storage de imagens e PDFs"
        onBack={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={styles.content}>

        {/* Status da conexão */}
        <View style={[styles.statusCard, { borderColor: connected ? Colors.primary : Colors.border }]}>
          <View style={[styles.statusDot, { backgroundColor: connected ? Colors.primary : Colors.textMuted }]} />
          <View style={{ flex: 1 }}>
            <Text style={styles.statusTitle}>
              {connected ? '✅ Google Drive conectado' : '⚪ Google Drive não conectado'}
            </Text>
            <Text style={styles.statusDesc}>
              {connected
                ? 'Imagens e PDFs serão salvos automaticamente no seu Drive'
                : 'Conecte para salvar raio-X, fotos e documentos nos seus 500 GB'}
            </Text>
          </View>
        </View>

        {/* Estatísticas de armazenamento */}
        {connected && stats && (
          <Card style={styles.statsCard}>
            <Text style={styles.statsTitle}>💾 Seu armazenamento</Text>
            <View style={styles.statsBar}>
              <View style={[styles.statsBarFill, { width: `${Math.min(stats.percentUsed, 100)}%` as any }]} />
            </View>
            <View style={styles.statsRow}>
              <Text style={styles.statsUsed}>{stats.used} usados</Text>
              <Text style={styles.statsTotal}>{stats.total} total</Text>
            </View>
            <Text style={styles.statsFree}>
              {stats.percentUsed < 5
                ? `🟢 Praticamente vazio — muito espaço disponível`
                : stats.percentUsed < 50
                ? `🟡 ${100 - stats.percentUsed}% livre`
                : `🔴 ${100 - stats.percentUsed}% restante`}
            </Text>
          </Card>
        )}

        {/* Como funciona */}
        <Text style={styles.sectionTitle}>Como funciona</Text>
        <Card style={styles.howCard}>
          {[
            { emoji: '📸', title: 'Raio-X e fotos', desc: 'Ao tirar ou importar uma imagem no app, ela vai direto para a pasta do paciente no Drive' },
            { emoji: '📄', title: 'PDFs gerados', desc: 'Anamneses, orçamentos e receitas assinadas são salvos automaticamente no Drive' },
            { emoji: '🗂️', title: 'Organizado por paciente', desc: 'Cada paciente tem sua própria pasta com subpastas por tipo de arquivo' },
            { emoji: '🔗', title: 'Links no prontuário', desc: 'O app guarda apenas o link do arquivo — os dados clínicos ficam no banco (Supabase)' },
            { emoji: '📱', title: 'Acesso universal', desc: 'Abra os arquivos pelo Google Drive no celular, tablet ou computador' },
          ].map((item, i) => (
            <View key={i} style={[styles.howRow, i > 0 && styles.howRowBorder]}>
              <Text style={styles.howEmoji}>{item.emoji}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.howTitle}>{item.title}</Text>
                <Text style={styles.howDesc}>{item.desc}</Text>
              </View>
            </View>
          ))}
        </Card>

        {/* Estrutura de pastas */}
        <Text style={styles.sectionTitle}>Estrutura de pastas no Drive</Text>
        <Card style={styles.folderCard}>
          <Text style={styles.folderTree}>
            {'📁 Dra. Caroline Mendes — Odontologia\n'}
            {'├── 📁 Pacientes\n'}
            {'│   └── 📁 SILVA, Maria (P001)\n'}
            {'│       ├── 📁 Fotos\n'}
            {'│       ├── 📁 Raio-X\n'}
            {'│       ├── 📁 Panoramica\n'}
            {'│       ├── 📁 Fotos Clinicas\n'}
            {'│       ├── 📁 Anamnese\n'}
            {'│       ├── 📁 Orcamentos\n'}
            {'│       ├── 📁 Receitas\n'}
            {'│       └── 📁 Documentos\n'}
            {'├── 📁 Relatorios\n'}
            {'│   ├── 📁 2025\n'}
            {'│   └── 📁 2026\n'}
            {'├── 📁 Financeiro\n'}
            {'│   └── 📁 2025\n'}
            {'└── 📁 Clinica'}
          </Text>
        </Card>

        {/* Ações */}
        <View style={styles.actions}>
          {!connected ? (
            <>
              <Button
                label={connecting ? 'Conectando...' : '🔗 Conectar Google Drive'}
                onPress={handleConnect}
                loading={connecting}
                fullWidth size="lg"
              />
              <Text style={styles.authNote}>
                Você será redirecionado para fazer login com sua conta Google. O app terá acesso apenas aos arquivos que ele mesmo criar.
              </Text>
            </>
          ) : (
            <>
              <Button
                label={creatingFolders ? 'Criando pastas...' : '📁 Criar estrutura de pastas agora'}
                onPress={handleCreateFolders}
                loading={creatingFolders}
                fullWidth size="lg"
              />
              <Button
                label="🌐 Abrir Google Drive"
                onPress={openDrive}
                variant="secondary"
                fullWidth
              />
              <Button
                label="Desconectar"
                onPress={handleDisconnect}
                variant="ghost"
                fullWidth
              />
            </>
          )}
        </View>

        {/* Instrução de configuração */}
        {!connected && (
          <View style={styles.setupNote}>
            <Text style={styles.setupNoteTitle}>⚙️ Antes de conectar</Text>
            <Text style={styles.setupNoteText}>
              É necessário configurar o Google Cloud Console uma única vez.{'\n'}
              O README do projeto tem o passo a passo completo.{'\n\n'}
              Resumo:{'\n'}
              1. Acesse console.cloud.google.com{'\n'}
              2. Crie um projeto "Dental App"{'\n'}
              3. Ative a Google Drive API{'\n'}
              4. Crie credencial OAuth 2.0 (tipo: iOS){'\n'}
              5. Cole o Client ID em googleDriveService.ts
            </Text>
          </View>
        )}

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: Spacing.base, paddingBottom: Spacing.xxxl * 2 },

  statusCard: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    backgroundColor: Colors.white, borderRadius: Radius.lg,
    padding: Spacing.base, marginBottom: Spacing.lg,
    borderWidth: 2, ...Shadows.sm,
  },
  statusDot: { width: 14, height: 14, borderRadius: 7 },
  statusTitle: { fontSize: Typography.base, fontWeight: Typography.bold, color: Colors.textPrimary },
  statusDesc: { fontSize: Typography.xs, color: Colors.textSecondary, marginTop: 3, lineHeight: 18 },

  statsCard: { marginBottom: Spacing.lg, gap: Spacing.sm },
  statsTitle: { fontSize: Typography.base, fontWeight: Typography.bold, color: Colors.textPrimary },
  statsBar: {
    height: 10, backgroundColor: Colors.divider,
    borderRadius: Radius.full, overflow: 'hidden',
  },
  statsBarFill: {
    height: '100%', backgroundColor: Colors.primary,
    borderRadius: Radius.full, minWidth: 4,
  },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  statsUsed: { fontSize: Typography.xs, color: Colors.textSecondary },
  statsTotal: { fontSize: Typography.xs, color: Colors.textMuted },
  statsFree: { fontSize: Typography.xs, color: Colors.primary, fontWeight: Typography.semibold },

  sectionTitle: {
    fontSize: Typography.sm, fontWeight: Typography.bold,
    color: Colors.textSecondary, marginBottom: Spacing.sm,
    textTransform: 'uppercase', letterSpacing: 0.5,
  },

  howCard: { marginBottom: Spacing.lg },
  howRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.md, padding: Spacing.md },
  howRowBorder: { borderTopWidth: 1, borderTopColor: Colors.divider },
  howEmoji: { fontSize: 24, width: 32 },
  howTitle: { fontSize: Typography.sm, fontWeight: Typography.bold, color: Colors.textPrimary },
  howDesc: { fontSize: Typography.xs, color: Colors.textSecondary, marginTop: 3, lineHeight: 18 },

  folderCard: { marginBottom: Spacing.lg, backgroundColor: '#1E1E1E' },
  folderTree: {
    fontFamily: 'monospace', fontSize: 12,
    color: '#A8E6A3', lineHeight: 20,
  },

  actions: { gap: Spacing.sm, marginBottom: Spacing.lg },
  authNote: {
    fontSize: Typography.xs, color: Colors.textMuted,
    textAlign: 'center', lineHeight: 18, paddingHorizontal: Spacing.md,
  },

  setupNote: {
    backgroundColor: Colors.accentFade, borderRadius: Radius.lg,
    padding: Spacing.base, borderWidth: 1, borderColor: Colors.accent + '40',
  },
  setupNoteTitle: {
    fontSize: Typography.base, fontWeight: Typography.bold,
    color: Colors.accent, marginBottom: Spacing.sm,
  },
  setupNoteText: {
    fontSize: Typography.sm, color: Colors.textSecondary, lineHeight: 22,
  },
});
