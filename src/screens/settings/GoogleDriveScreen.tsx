// src/screens/settings/GoogleDriveScreen.tsx
// Integração Google Drive usando Google Identity Services (GIS)
// Método correto para aplicações web

import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, StyleSheet,
  TouchableOpacity, Alert, ActivityIndicator, Linking,
} from 'react-native';
import {
  setDriveAccessToken,
  getDriveAccessToken,
  getDriveStats,
  ensureRootFolder,
} from '../../services/googleDriveService';
import { Colors, Typography, Spacing, Radius, Shadows } from '../../theme';
import { ScreenHeader, Button, Card } from '../../components/UI';

const CLIENT_ID = '578574764012-bq7cnvvevbrpfb7uqnmee6r6nd7bgqrr.apps.googleusercontent.com';
const SCOPES = 'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/drive.metadata.readonly';
const TOKEN_KEY = 'gd_access_token';
const TOKEN_EXPIRY_KEY = 'gd_token_expiry';

// ========================
// Funções de storage local (web)
// ========================
function saveToken(token: string, expiresIn: number) {
  try {
    const expiry = Date.now() + expiresIn * 1000;
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(TOKEN_EXPIRY_KEY, String(expiry));
    setDriveAccessToken(token);
  } catch {}
}

function loadToken(): string | null {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const expiry = localStorage.getItem(TOKEN_EXPIRY_KEY);
    if (token && expiry && Date.now() < parseInt(expiry)) {
      setDriveAccessToken(token);
      return token;
    }
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(TOKEN_EXPIRY_KEY);
  } catch {}
  return null;
}

function clearToken() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(TOKEN_EXPIRY_KEY);
  } catch {}
  setDriveAccessToken('');
}

// ========================
// Iniciar fluxo OAuth via popup (Google Identity Services)
// ========================
function startGoogleAuth(): Promise<string> {
  return new Promise((resolve, reject) => {
    const width = 500;
    const height = 600;
    const left = window.screenX + (window.outerWidth - width) / 2;
    const top = window.screenY + (window.outerHeight - height) / 2;

    const authUrl =
      `https://accounts.google.com/o/oauth2/v2/auth` +
      `?client_id=${CLIENT_ID}` +
      `&redirect_uri=${encodeURIComponent(window.location.origin)}` +
      `&response_type=token` +
      `&scope=${encodeURIComponent(SCOPES)}` +
      `&prompt=select_account`;

    const popup = window.open(
      authUrl,
      'google_auth',
      `width=${width},height=${height},left=${left},top=${top}`
    );

    if (!popup) {
      reject(new Error('Popup bloqueado! Permita popups para este site nas configurações do navegador.'));
      return;
    }

    // Polling: verifica se o popup redirecionou de volta com o token
    const timer = setInterval(() => {
      try {
        if (popup.closed) {
          clearInterval(timer);
          reject(new Error('Login cancelado.'));
          return;
        }

        const url = popup.location.href;
        if (url.startsWith(window.location.origin)) {
          clearInterval(timer);
          popup.close();

          // Extrai o token do fragmento da URL (#access_token=...)
          const hash = popup.location.hash || url.split('#')[1] || '';
          const params = new URLSearchParams(hash.replace('#', ''));
          const token = params.get('access_token');
          const expiresIn = parseInt(params.get('expires_in') || '3600');

          if (token) {
            resolve(token);
            saveToken(token, expiresIn);
          } else {
            reject(new Error('Token não recebido. Tente novamente.'));
          }
        }
      } catch {
        // Ignorar erros de cross-origin enquanto o popup está no Google
      }
    }, 500);

    // Timeout de 2 minutos
    setTimeout(() => {
      clearInterval(timer);
      if (!popup.closed) popup.close();
      reject(new Error('Tempo esgotado. Tente novamente.'));
    }, 120000);
  });
}

// ========================
// TELA PRINCIPAL
// ========================
export default function GoogleDriveScreen({ navigation }: any) {
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [creatingFolders, setCreatingFolders] = useState(false);
  const [stats, setStats] = useState<{ used: string; total: string; percentUsed: number } | null>(null);

  useEffect(() => {
    checkConnection();
  }, []);

  const checkConnection = async () => {
    setLoading(true);
    const token = loadToken();
    if (token) {
      setConnected(true);
      loadStats();
    }
    setLoading(false);
  };

  const loadStats = async () => {
    try {
      const s = await getDriveStats();
      setStats(s);
    } catch {}
  };

  const handleConnect = async () => {
    setConnecting(true);
    try {
      const token = await startGoogleAuth();
      setConnected(true);
      loadStats();
      Alert.alert('✅ Conectado!', 'Google Drive vinculado com sucesso!\n\nAgora crie a estrutura de pastas clicando no botão abaixo.');
    } catch (e: any) {
      Alert.alert('Erro ao conectar', e.message || 'Tente novamente.');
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
          text: 'Desconectar', style: 'destructive',
          onPress: () => {
            clearToken();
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
      await ensureRootFolder();
      Alert.alert(
        '✅ Pastas criadas!',
        'Estrutura criada no Google Drive:\n\n' +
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

        {/* Status */}
        <View style={[styles.statusCard, { borderColor: connected ? Colors.primary : Colors.border }]}>
          <View style={[styles.statusDot, { backgroundColor: connected ? Colors.primary : Colors.textMuted }]} />
          <View style={{ flex: 1 }}>
            <Text style={styles.statusTitle}>
              {connected ? '✅ Google Drive conectado' : '⚪ Google Drive não conectado'}
            </Text>
            <Text style={styles.statusDesc}>
              {connected
                ? 'Imagens e PDFs serão salvos automaticamente no seu Drive'
                : 'Conecte para usar seus 500 GB para raio-X e documentos'}
            </Text>
          </View>
        </View>

        {/* Estatísticas */}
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
          </Card>
        )}

        {/* Como funciona */}
        <Text style={styles.sectionTitle}>Como funciona</Text>
        <Card style={styles.howCard}>
          {[
            { emoji: '📸', title: 'Raio-X e fotos', desc: 'Ao adicionar imagem no prontuário, vai direto para a pasta do paciente no Drive' },
            { emoji: '📄', title: 'PDFs gerados', desc: 'Anamneses, orçamentos e receitas assinadas são salvos automaticamente' },
            { emoji: '🗂️', title: 'Organizado por paciente', desc: 'Cada paciente tem sua própria pasta com subpastas por tipo de arquivo' },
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
        <Text style={styles.sectionTitle}>Estrutura de pastas</Text>
        <Card style={styles.folderCard}>
          <Text style={styles.folderTree}>
            {'📁 Dra. Caroline Mendes — Odontologia\n'}
            {'├── 📁 Pacientes\n'}
            {'│   └── 📁 SILVA, Maria (P001)\n'}
            {'│       ├── 📁 Raio-X\n'}
            {'│       ├── 📁 Panoramica\n'}
            {'│       ├── 📁 Fotos Clinicas\n'}
            {'│       ├── 📁 Anamnese\n'}
            {'│       ├── 📁 Orcamentos\n'}
            {'│       └── 📁 Receitas\n'}
            {'├── 📁 Relatorios/2025\n'}
            {'└── 📁 Financeiro/2025'}
          </Text>
        </Card>

        {/* Ações */}
        <View style={styles.actions}>
          {!connected ? (
            <>
              <Button
                label={connecting ? 'Abrindo login Google...' : '🔗 Conectar Google Drive'}
                onPress={handleConnect}
                loading={connecting}
                fullWidth size="lg"
              />
              <Text style={styles.authNote}>
                Abre um popup de login do Google. Se o popup não abrir, verifique se o navegador não está bloqueando popups para este site.
              </Text>
            </>
          ) : (
            <>
              <Button
                label={creatingFolders ? 'Criando pastas...' : '📁 Criar estrutura de pastas'}
                onPress={handleCreateFolders}
                loading={creatingFolders}
                fullWidth size="lg"
              />
              <Button
                label="🌐 Abrir Google Drive"
                onPress={() => Linking.openURL('https://drive.google.com')}
                variant="secondary" fullWidth
              />
              <Button
                label="Desconectar"
                onPress={handleDisconnect}
                variant="ghost" fullWidth
              />
            </>
          )}
        </View>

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
  statsBar: { height: 10, backgroundColor: Colors.divider, borderRadius: Radius.full, overflow: 'hidden' },
  statsBarFill: { height: '100%', backgroundColor: Colors.primary, borderRadius: Radius.full, minWidth: 4 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  statsUsed: { fontSize: Typography.xs, color: Colors.textSecondary },
  statsTotal: { fontSize: Typography.xs, color: Colors.textMuted },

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
  folderTree: { fontFamily: 'monospace', fontSize: 12, color: '#A8E6A3', lineHeight: 20 },

  actions: { gap: Spacing.sm, marginBottom: Spacing.lg },
  authNote: {
    fontSize: Typography.xs, color: Colors.textMuted,
    textAlign: 'center', lineHeight: 18, paddingHorizontal: Spacing.md,
  },
});
