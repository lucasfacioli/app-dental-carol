// src/services/supabase.ts
// Configuração do banco de dados Supabase

import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ⚠️ IMPORTANTE: Substitua pelos seus valores do Supabase
// Você vai encontrá-los em: supabase.com → seu projeto → Settings → API
const SUPABASE_URL = 'https://bhuvzybmmbikmgciggoe.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_WBDAEJq58F8uxo4v43wyeQ_wXg836t6';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// ========================
// TIPOS DO BANCO DE DADOS
// ========================

export type UserRole = 'admin' | 'dentist' | 'partner_dentist' | 'receptionist' | 'assistant';

export type AppointmentStatus =
  | 'scheduled'
  | 'confirmed'
  | 'in_progress'
  | 'done'
  | 'missed'
  | 'cancelled';

export type PaymentMethod =
  | 'cash'
  | 'pix'
  | 'debit'
  | 'credit'
  | 'installment'
  | 'insurance';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  cro?: string;
  specialty?: string;
  phone?: string;
  avatar_url?: string;
  revenue_split?: number; // % para dentista parceiro (ex: 50)
  is_active: boolean;
  created_at: string;
}

export interface Patient {
  id: string;
  full_name: string;
  cpf?: string;
  rg?: string;
  birth_date?: string;
  gender?: 'M' | 'F' | 'other';
  marital_status?: string;
  occupation?: string;
  phone: string;
  whatsapp?: string;
  email?: string;
  photo_url?: string;
  zip_code?: string;
  street?: string;
  number?: string;
  complement?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
  how_found_us?: string;
  insurance_name?: string;
  insurance_card?: string;
  insurance_expiry?: string;
  guardian_name?: string;
  guardian_cpf?: string;
  guardian_phone?: string;
  guardian_relationship?: string;
  alerts?: string;
  notes?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Anamnesis {
  id: string;
  patient_id: string;
  dentist_id: string;
  answers: Record<string, any>;
  signature_url?: string;
  signed_at?: string;
  is_current: boolean;
  created_at: string;
}

export interface Appointment {
  id: string;
  patient_id: string;
  dentist_id: string;
  procedure_id?: string;
  start_time: string;
  end_time: string;
  status: AppointmentStatus;
  notes?: string;
  google_event_id?: string;
  created_at: string;
  // Joins
  patient?: Patient;
  dentist?: Profile;
}

export interface PriceTableItem {
  id: string;
  code?: string;
  name: string;
  description?: string;
  price: number;
  duration_minutes: number;
  category?: string;
  table_type: 'private' | 'insurance_a' | 'insurance_b';
  is_active: boolean;
}

export interface Budget {
  id: string;
  patient_id: string;
  dentist_id: string;
  items: BudgetItem[];
  subtotal: number;
  discount: number;
  total: number;
  payment_method?: PaymentMethod;
  installments?: number;
  status: 'pending' | 'approved' | 'partial' | 'rejected' | 'expired';
  valid_until: string;
  signature_url?: string;
  signed_at?: string;
  notes?: string;
  created_at: string;
}

export interface BudgetItem {
  procedure_id: string;
  procedure_name: string;
  quantity: number;
  unit_price: number;
  discount: number;
  total: number;
}
