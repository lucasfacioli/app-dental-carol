// src/theme/index.ts
// Sistema de design do aplicativo — paleta extraída da identidade visual
// Dra. Caroline Mendes Odontologia (verde sage + dourado + creme)

export const Colors = {
  // ── Paleta principal — Verde Sage (identidade da marca) ──
  primary: '#3B5E3F',        // Verde escuro — logo "CM", textos de destaque
  primaryLight: '#5C7A5E',   // Verde médio — botões, ícones ativos
  primaryFade: '#EEF3EC',    // Verde muito claro — fundos de cards
  sage: '#A9C1A0',           // Verde sage claro — elemento do dente no logo
  sageLight: '#DCE8D8',      // Verde sage suave — badges, tags

  // ── Acento — Dourado/Champagne (detalhes premium) ──
  accent: '#B8963E',         // Dourado — barras de destaque, títulos de seção
  accentLight: '#F0E8D8',    // Bege dourado claro — fundo de campos
  accentFade: '#FAF6EF',     // Creme muito suave — fundo de inputs

  // Cores de status
  success: '#3B5E3F',
  successLight: '#EEF3EC',
  warning: '#B8963E',
  warningLight: '#F8F1E0',
  danger: '#A8453E',
  dangerLight: '#F8E9E7',
  info: '#5C7A5E',
  infoLight: '#EEF3EC',

  // Neutros
  white: '#FFFFFF',
  background: '#FAF8F4',     // Fundo geral do app — creme suave
  surface: '#FFFFFF',        // Cards e painéis
  border: '#E5DFD2',         // Bordas sutis (tom areia)
  divider: '#F0ECE2',        // Separadores internos

  // Texto
  textPrimary: '#2A2A2A',    // Texto principal
  textSecondary: '#555555',  // Texto secundário / labels
  textMuted: '#888888',      // Placeholder, texto desabilitado
  textOnDark: '#FFFFFF',     // Texto sobre fundo escuro
  textGold: '#B8963E',       // Texto dourado (CRO, subtítulos)

  // Especialidades (para colorir agenda por dentista)
  dentist1: '#3B5E3F',
  dentist2: '#B8963E',
  dentist3: '#5C7A5E',
  dentist4: '#8A6D3A',
  dentist5: '#A8453E',

  // Status de agendamentos
  statusScheduled: '#5C7A5E',
  statusConfirmed: '#3B5E3F',
  statusInProgress: '#B8963E',
  statusDone: '#888888',
  statusMissed: '#A8453E',
  statusCancelled: '#AFAFAF',
};

export const Typography = {
  // Tamanhos
  xs: 11,
  sm: 13,
  base: 15,
  md: 17,
  lg: 20,
  xl: 24,
  xxl: 30,
  xxxl: 38,

  // Pesos
  regular: '400' as const,
  medium: '500' as const,
  semibold: '600' as const,
  bold: '700' as const,
  heavy: '800' as const,

  // Família
  fontFamily: 'System',
  letterSpacingWide: 0.8, // Para títulos em maiúsculas (estilo da marca)
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 48,
};

export const Radius = {
  sm: 6,
  md: 10,
  lg: 14,
  xl: 20,
  full: 999,
};

export const Shadows = {
  sm: {
    shadowColor: '#2A2A2A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  md: {
    shadowColor: '#2A2A2A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.10,
    shadowRadius: 8,
    elevation: 4,
  },
  lg: {
    shadowColor: '#2A2A2A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 8,
  },
};

export default { Colors, Typography, Spacing, Radius, Shadows };
