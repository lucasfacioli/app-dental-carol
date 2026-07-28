// src/services/patientService.ts
// Todas as operações de banco de dados relacionadas a pacientes

import { supabase, Patient } from './supabase';

// ========================
// BUSCAR PACIENTES
// ========================

export async function searchPatients(query: string): Promise<Patient[]> {
  const q = query.trim();
  if (!q) {
    const { data } = await supabase
      .from('patients')
      .select('*')
      .eq('is_active', true)
      .order('full_name')
      .limit(50);
    return data || [];
  }

  const { data } = await supabase
    .from('patients')
    .select('*')
    .eq('is_active', true)
    .or(`full_name.ilike.%${q}%,cpf.ilike.%${q}%,phone.ilike.%${q}%,email.ilike.%${q}%`)
    .order('full_name')
    .limit(30);

  return data || [];
}

export async function getPatientById(id: string): Promise<Patient | null> {
  const { data } = await supabase
    .from('patients')
    .select('*')
    .eq('id', id)
    .single();
  return data;
}

// ========================
// CRIAR / EDITAR PACIENTE
// ========================

export async function createPatient(patient: Omit<Patient, 'id' | 'created_at' | 'updated_at'>): Promise<Patient | null> {
  const { data, error } = await supabase
    .from('patients')
    .insert(patient)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updatePatient(id: string, updates: Partial<Patient>): Promise<Patient | null> {
  const { data, error } = await supabase
    .from('patients')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deactivatePatient(id: string): Promise<void> {
  await supabase
    .from('patients')
    .update({ is_active: false, updated_at: new Date().toISOString() })
    .eq('id', id);
}

// ========================
// FOTO DO PACIENTE
// ========================

export async function uploadPatientPhoto(patientId: string, uri: string): Promise<string | null> {
  try {
    const ext = uri.split('.').pop() || 'jpg';
    const fileName = `${patientId}/photo.${ext}`;

    const response = await fetch(uri);
    const blob = await response.blob();

    const { error } = await supabase.storage
      .from('patient-photos')
      .upload(fileName, blob, { upsert: true, contentType: `image/${ext}` });

    if (error) throw error;

    const { data: urlData } = supabase.storage
      .from('patient-photos')
      .getPublicUrl(fileName);

    return urlData.publicUrl;
  } catch (e) {
    console.error('Erro ao fazer upload da foto:', e);
    return null;
  }
}

// ========================
// CEP — busca automática
// ========================

export interface AddressFromCep {
  street: string;
  neighborhood: string;
  city: string;
  state: string;
}

export async function fetchAddressByCep(cep: string): Promise<AddressFromCep | null> {
  try {
    const cleanCep = cep.replace(/\D/g, '');
    if (cleanCep.length !== 8) return null;

    const response = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`);
    const data = await response.json();

    if (data.erro) return null;

    return {
      street: data.logradouro || '',
      neighborhood: data.bairro || '',
      city: data.localidade || '',
      state: data.uf || '',
    };
  } catch {
    return null;
  }
}

// ========================
// ESTATÍSTICAS DO PACIENTE
// ========================

export async function getPatientStats(patientId: string) {
  const [appointments, budgets, receivables] = await Promise.all([
    supabase
      .from('appointments')
      .select('id, status, start_time')
      .eq('patient_id', patientId)
      .order('start_time', { ascending: false }),

    supabase
      .from('budgets')
      .select('id, total, status, created_at')
      .eq('patient_id', patientId)
      .order('created_at', { ascending: false }),

    supabase
      .from('financial_receivables')
      .select('total_amount, paid_amount, status')
      .eq('patient_id', patientId),
  ]);

  const appts = appointments.data || [];
  const totalSpent = (receivables.data || [])
    .reduce((sum, r) => sum + (r.paid_amount || 0), 0);
  const pendingAmount = (receivables.data || [])
    .filter(r => r.status !== 'paid' && r.status !== 'cancelled')
    .reduce((sum, r) => sum + ((r.total_amount || 0) - (r.paid_amount || 0)), 0);

  return {
    totalAppointments: appts.length,
    attendedAppointments: appts.filter(a => a.status === 'done').length,
    missedAppointments: appts.filter(a => a.status === 'missed').length,
    lastAppointment: appts[0]?.start_time || null,
    totalBudgets: (budgets.data || []).length,
    approvedBudgets: (budgets.data || []).filter(b => b.status === 'approved').length,
    totalSpent,
    pendingAmount,
  };
}
