// src/screens/more/MoreMenuScreen.tsx
// Menu "Mais" — hub de acesso a todos os módulos secundários e configurações

import React from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  Alert, Linking, Image,
} from 'react-native';
import { useAuthStore } from '../../services/authStore';
import { Colors, Typography, Spacing, Radius, Shadows } from '../../theme';

const logo = require('../../../assets/logo.png');

// ========================
// ITEM DO MENU
// ========================
function MenuItem({
  emoji, label, desc, onPress, badge, color,
}: {
  emoji: string;
  label: string;
  desc?: string;
  onPress: () => void;
  badge?: string;
  color?: string;
}) {
  return (
    <TouchableOpacity style={styles.menuItem} onPress={onPress} activeOpacity={0.8}>
      <View style={[styles.menuIcon, { backgroundColor: (color || Colors.primary) + '15' }]}>
        <Text style={styles.menuEmoji}>{emoji}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.menuLabel}>{label}</Text>
        {desc && <Text style={styles.menuDesc}>{desc}</Text>}
      </View>
      {badge && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      )}
      <Text style={styles.menuArrow}>›</Text>
    </TouchableOpacity>
  );
}

// ========================
// GRUPO DO MENU
// ========================
function MenuGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.group}>
      <Text style={styles.groupTitle}>{title}</Text>
      <View style={styles.groupCard}>{children}</View>
    </View>
  );
}

// ========================
// TELA PRINCIPAL
// ========================
export default function MoreMenuScreen({ navigation }: any) {
  const { user, signOut } = useAuthStore();

  const handleSignOut = () => {
    Alert.alert('Sair', 'Deseja sair do sistema?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sair', style: 'destructive', onPress: signOut },
    ]);
  };

  const isAdmin = user?.role === 'admin';
  const isDentist = ['admin', 'dentist'].includes(user?.role || '');

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>

      {/* Perfil do usuário */}
      <View style={styles.profileCard}>
        <View style={styles.profileAvatar}>
          <Image source={logo} style={styles.profileLogo} resizeMode="contain" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.profileName}>{user?.full_name}</Text>
          <Text style={styles.profileRole}>
            {user?.role === 'admin' ? '⚙️ Administrador'
              : user?.role === 'dentist' ? '🦷 Dentista'
              : user?.role === 'partner_dentist' ? '🤝 Dentista Parceiro'
              : user?.role === 'receptionist' ? '📋 Recepcionista'
              : '👤 Auxiliar'}
          </Text>
          {user?.cro && <Text style={styles.profileCRO}>CRO: {user.cro}</Text>}
        </View>
        <TouchableOpacity onPress={() => navigation.navigate('UserProfile')}>
          <Text style={{ fontSize: 22, color: Colors.white }}>✏️</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.accentBar} />

      {/* Módulos principais */}
      <MenuGroup title="📋 Clínica">
        <MenuItem emoji="💰" label="Orçamentos" desc="Histórico e aprovações"
          onPress={() => navigation.navigate('BudgetForm')} color={Colors.success} />
        <MenuItem emoji="💊" label="Receitas e Documentos" desc="Histórico de prescrições"
          onPress={() => navigation.navigate('PrescriptionForm')} color={Colors.danger} />
        <MenuItem emoji="🦷" label="Tabela de Preços" desc="Procedimentos e valores"
          onPress={() => navigation.navigate('PriceTable')} color={Colors.primary} />
      </MenuGroup>

      {/* Gestão */}
      <MenuGroup title="📊 Gestão">
        <MenuItem emoji="📦" label="Estoque" desc="Materiais e controle"
          onPress={() => navigation.navigate('Inventory')} color={Colors.accent} />
        <MenuItem emoji="🛒" label="Lista de Compras" desc="Itens abaixo do mínimo"
          onPress={() => navigation.navigate('ShoppingList')} color={Colors.warning} />
        <MenuItem emoji="📊" label="Relatórios" desc="Clínico, financeiro e marketing"
          onPress={() => navigation.navigate('Reports')} color={Colors.primary} />
        <MenuItem emoji="🤝" label="Dentistas Parceiros" desc="Sessões e repasses"
          onPress={() => navigation.navigate('PartnerDentist')} color="#8E44AD" />
      </MenuGroup>

      {/* Integrações */}
      <MenuGroup title="🔗 Integrações">
        <MenuItem emoji="💬" label="WhatsApp" desc="Templates e automação"
          onPress={() => navigation.navigate('WhatsApp')} color="#25D366" />
        <MenuItem emoji="📅" label="Google Calendar" desc="Sincronização da agenda"
          onPress={() => navigation.navigate('GoogleCalendar')} color={Colors.danger} />
        <MenuItem emoji="🗂️" label="Google Drive" desc="Storage de imagens e PDFs"
          onPress={() => navigation.navigate('GoogleDrive')} color="#1A73E8" />
      </MenuGroup>

      {/* Configurações */}
      {isAdmin && (
        <MenuGroup title="⚙️ Configurações">
          <MenuItem emoji="🏥" label="Dados da Clínica" desc="Nome, endereço, logo"
            onPress={() => navigation.navigate('ClinicSettings')} />
          <MenuItem emoji="👥" label="Usuários" desc="Cadastrar e gerenciar acessos"
            onPress={() => navigation.navigate('UserSettings')} />
          <MenuItem emoji="🔔" label="Notificações" desc="Lembretes e alertas automáticos"
            onPress={() => navigation.navigate('NotificationSettings')} />
          <MenuItem emoji="🔒" label="Segurança (LGPD)" desc="Privacidade e dados"
            onPress={() => navigation.navigate('PrivacySettings')} />
        </MenuGroup>
      )}

      {/* Ajuda */}
      <MenuGroup title="❓ Ajuda">
        <MenuItem emoji="📖" label="Manual do Sistema" desc="Como usar cada módulo"
          onPress={() => Alert.alert('Em breve', 'Manual em desenvolvimento')} />
        <MenuItem emoji="🐛" label="Reportar problema" desc="Nos conte o que aconteceu"
          onPress={() => Linking.openURL('mailto:suporte@clinicadental.app')} />
        <MenuItem emoji="ℹ️" label="Sobre o aplicativo"
          desc="Versão 1.0 — Dra. Caroline Mendes"
          onPress={() => Alert.alert(
            '🦷 Dra. Caroline Mendes Odontologia',
            'Versão 1.0\n\nSistema de gestão odontológica desenvolvido para iPad.\n\nTodas as informações são protegidas conforme a LGPD.'
          )} />
      </MenuGroup>

      {/* Sair */}
      <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut}>
        <Text style={styles.signOutText}>🚪 Sair do sistema</Text>
      </TouchableOpacity>

      <Text style={styles.footer}>Dra. Caroline Mendes Odontologia · v1.0 · Protegido pela LGPD</Text>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { paddingBottom: Spacing.xxxl * 2 },

  profileCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.primary,
    padding: Spacing.xl, gap: Spacing.md,
    paddingTop: Spacing.xxl,
  },
  profileAvatar: {
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: Colors.white,
    alignItems: 'center', justifyContent: 'center',
    padding: 8,
    ...Shadows.sm,
  },
  profileLogo: { width: '100%', height: '100%' },
  accentBar: { height: 4, backgroundColor: Colors.accent },
  profileName: { fontSize: Typography.md, fontWeight: Typography.heavy, color: Colors.white },
  profileRole: { fontSize: Typography.sm, color: 'rgba(255,255,255,0.75)', marginTop: 2 },
  profileCRO: { fontSize: Typography.xs, color: 'rgba(255,255,255,0.55)', marginTop: 2 },

  group: { marginTop: Spacing.md, marginHorizontal: Spacing.base },
  groupTitle: {
    fontSize: 11, fontWeight: Typography.heavy,
    color: Colors.textMuted, textTransform: 'uppercase',
    letterSpacing: 0.8, marginBottom: Spacing.xs,
    paddingHorizontal: Spacing.xs,
  },
  groupCard: {
    backgroundColor: Colors.white, borderRadius: Radius.lg,
    overflow: 'hidden', ...Shadows.sm,
  },

  menuItem: {
    flexDirection: 'row', alignItems: 'center',
    padding: Spacing.md, gap: Spacing.md,
    borderBottomWidth: 1, borderBottomColor: Colors.divider,
  },
  menuIcon: {
    width: 44, height: 44, borderRadius: Radius.md,
    alignItems: 'center', justifyContent: 'center',
  },
  menuEmoji: { fontSize: 22 },
  menuLabel: { fontSize: Typography.base, fontWeight: Typography.semibold, color: Colors.textPrimary },
  menuDesc: { fontSize: Typography.xs, color: Colors.textSecondary, marginTop: 2 },
  menuArrow: { fontSize: 22, color: Colors.textMuted },
  badge: {
    backgroundColor: Colors.danger, borderRadius: Radius.full,
    paddingHorizontal: Spacing.sm, paddingVertical: 2,
  },
  badgeText: { color: Colors.white, fontSize: 10, fontWeight: Typography.bold },

  signOutBtn: {
    alignItems: 'center', padding: Spacing.xl,
    marginHorizontal: Spacing.base, marginTop: Spacing.lg,
    backgroundColor: Colors.white, borderRadius: Radius.lg,
    borderWidth: 1, borderColor: Colors.danger + '40',
    ...Shadows.sm,
  },
  signOutText: { color: Colors.danger, fontSize: Typography.base, fontWeight: Typography.semibold },

  footer: {
    textAlign: 'center', color: Colors.textMuted,
    fontSize: Typography.xs, padding: Spacing.xl,
  },
});
