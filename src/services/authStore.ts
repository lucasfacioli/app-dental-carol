// src/services/authStore.ts
// Estado global de autenticação (quem está logado, permissões etc.)

import { create } from 'zustand';
import { supabase, Profile } from './supabase';

interface AuthState {
  user: Profile | null;
  loading: boolean;
  error: string | null;
  signIn: (email: string, password: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  loadProfile: () => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  loading: false,
  error: null,

  signIn: async (email, password) => {
    set({ loading: true, error: null });
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (error) throw error;
      if (!data.user) throw new Error('Usuário não encontrado');

      // Buscar perfil completo
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .single();

      if (profileError || !profile) {
        throw new Error('Perfil não encontrado. Contate o administrador.');
      }
      if (!profile.is_active) {
        throw new Error('Conta desativada. Contate o administrador.');
      }

      set({ user: profile, loading: false });
      return true;
    } catch (err: any) {
      const msg = err.message || 'Erro ao fazer login';
      set({
        error: msg.includes('Invalid login')
          ? 'E-mail ou senha incorretos'
          : msg,
        loading: false,
      });
      return false;
    }
  },

  signOut: async () => {
    await supabase.auth.signOut();
    set({ user: null, error: null });
  },

  loadProfile: async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();
    if (profile) set({ user: profile });
  },

  clearError: () => set({ error: null }),
}));
