// src/services/scheduleService.ts
// Operações de agenda + integração com Google Calendar

import { supabase, Appointment, AppointmentStatus } from './supabase';

// ========================
// BUSCAR CONSULTAS
// ========================

export async function getAppointmentsByDate(date: Date): Promise<Appointment[]> {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const end = new Date(date);
  end.setHours(23, 59, 59, 999);

  const { data } = await supabase
    .from('appointments')
    .select(`
      *,
      patient:patients(id, full_name, phone, whatsapp, photo_url, alerts),
      dentist:profiles(id, full_name, role)
    `)
    .gte('start_time', start.toISOString())
    .lte('start_time', end.toISOString())
    .order('start_time');

  return data || [];
}

export async function getAppointmentsByRange(
  start: Date,
  end: Date,
  dentistId?: string
): Promise<Appointment[]> {
  let query = supabase
    .from('appointments')
    .select(`
      *,
      patient:patients(id, full_name, photo_url, alerts),
      dentist:profiles(id, full_name)
    `)
    .gte('start_time', start.toISOString())
    .lte('start_time', end.toISOString())
    .order('start_time');

  if (dentistId) query = query.eq('dentist_id', dentistId);

  const { data } = await query;
  return data || [];
}

export async function getAppointmentById(id: string): Promise<Appointment | null> {
  const { data } = await supabase
    .from('appointments')
    .select(`
      *,
      patient:patients(*),
      dentist:profiles(*)
    `)
    .eq('id', id)
    .single();
  return data;
}

// ========================
// CRIAR / EDITAR
// ========================

export interface CreateAppointmentData {
  patient_id?: string;
  dentist_id: string;
  procedure_id?: string;
  procedure_name?: string;
  start_time: string;
  end_time: string;
  notes?: string;
}

export async function createAppointment(data: CreateAppointmentData): Promise<Appointment | null> {
  const { data: appt, error } = await supabase
    .from('appointments')
    .insert({ ...data, status: 'scheduled' })
    .select()
    .single();
  if (error) throw error;
  return appt;
}

export async function updateAppointment(
  id: string,
  updates: Partial<Appointment>
): Promise<Appointment | null> {
  const { data, error } = await supabase
    .from('appointments')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateAppointmentStatus(
  id: string,
  status: AppointmentStatus
): Promise<void> {
  await supabase
    .from('appointments')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', id);
}

export async function deleteAppointment(id: string): Promise<void> {
  await supabase.from('appointments').delete().eq('id', id);
}

// ========================
// VERIFICAR CONFLITOS
// ========================

export async function checkConflict(
  dentistId: string,
  startTime: string,
  endTime: string,
  excludeId?: string
): Promise<boolean> {
  let query = supabase
    .from('appointments')
    .select('id')
    .eq('dentist_id', dentistId)
    .not('status', 'in', '("cancelled","missed")')
    .or(`and(start_time.lt.${endTime},end_time.gt.${startTime})`);

  if (excludeId) query = query.neq('id', excludeId);

  const { data } = await query;
  return (data?.length || 0) > 0;
}

// ========================
// HORÁRIOS DISPONÍVEIS
// ========================

export function generateTimeSlots(
  date: Date,
  startHour = 8,
  endHour = 18,
  intervalMinutes = 30
): string[] {
  const slots: string[] = [];
  const d = new Date(date);
  d.setSeconds(0, 0);

  for (let h = startHour; h < endHour; h++) {
    for (let m = 0; m < 60; m += intervalMinutes) {
      d.setHours(h, m);
      slots.push(d.toISOString());
    }
  }
  return slots;
}

export async function getAvailableSlots(
  dentistId: string,
  date: Date,
  durationMinutes: number
): Promise<string[]> {
  const appts = await getAppointmentsByDate(date);
  const dentistAppts = appts.filter(
    a => a.dentist_id === dentistId && !['cancelled', 'missed'].includes(a.status)
  );

  const allSlots = generateTimeSlots(date);

  return allSlots.filter(slot => {
    const slotStart = new Date(slot);
    const slotEnd = new Date(slotStart.getTime() + durationMinutes * 60000);

    // Não mostrar horários no passado
    if (slotStart < new Date()) return false;

    // Verificar conflito com consultas existentes
    return !dentistAppts.some(appt => {
      const apptStart = new Date(appt.start_time);
      const apptEnd = new Date(appt.end_time);
      return slotStart < apptEnd && slotEnd > apptStart;
    });
  });
}

// ========================
// LISTA DE ESPERA
// ========================

export async function addToWaitlist(data: {
  patient_id: string;
  dentist_id?: string;
  procedure_id?: string;
  notes?: string;
}): Promise<void> {
  // Usar a tabela de appointments com status especial
  // ou criar tabela separada no futuro
  await supabase.from('appointments').insert({
    ...data,
    status: 'scheduled',
    start_time: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
    end_time: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000 + 3600000).toISOString(),
    notes: `[LISTA DE ESPERA] ${data.notes || ''}`,
    dentist_id: data.dentist_id || '',
  });
}

// ========================
// GOOGLE CALENDAR
// ========================

// IMPORTANTE: Para usar o Google Calendar é necessário:
// 1. Criar projeto no Google Cloud Console (console.cloud.google.com)
// 2. Ativar Google Calendar API
// 3. Criar credenciais OAuth2
// 4. Instalar: expo install expo-auth-session expo-web-browser
//
// As funções abaixo são o esqueleto da integração.
// Quando o usuário configurar as credenciais, elas funcionam automaticamente.

const GOOGLE_CLIENT_ID = 'SEU_GOOGLE_CLIENT_ID.apps.googleusercontent.com';
const CALENDAR_API = 'https://www.googleapis.com/calendar/v3';

export async function createGoogleCalendarEvent(
  accessToken: string,
  appointment: Appointment
): Promise<string | null> {
  try {
    const event = {
      summary: `🦷 ${appointment.patient?.full_name || 'Paciente'} — ${appointment.procedure_name || 'Consulta'}`,
      description: `Dentista: ${appointment.dentist?.full_name || ''}\nProcedimento: ${appointment.procedure_name || ''}\n${appointment.notes || ''}`,
      start: { dateTime: appointment.start_time, timeZone: 'America/Sao_Paulo' },
      end: { dateTime: appointment.end_time, timeZone: 'America/Sao_Paulo' },
      reminders: {
        useDefault: false,
        overrides: [
          { method: 'popup', minutes: 60 },
          { method: 'email', minutes: 1440 }, // 24h antes
        ],
      },
    };

    const response = await fetch(
      `${CALENDAR_API}/calendars/primary/events`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(event),
      }
    );

    const data = await response.json();
    return data.id || null;
  } catch (e) {
    console.error('Erro ao criar evento no Google Calendar:', e);
    return null;
  }
}

export async function updateGoogleCalendarEvent(
  accessToken: string,
  googleEventId: string,
  appointment: Appointment
): Promise<void> {
  try {
    const event = {
      summary: `🦷 ${appointment.patient?.full_name || 'Paciente'} — ${appointment.procedure_name || 'Consulta'}`,
      start: { dateTime: appointment.start_time, timeZone: 'America/Sao_Paulo' },
      end: { dateTime: appointment.end_time, timeZone: 'America/Sao_Paulo' },
    };

    await fetch(
      `${CALENDAR_API}/calendars/primary/events/${googleEventId}`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(event),
      }
    );
  } catch (e) {
    console.error('Erro ao atualizar evento no Google Calendar:', e);
  }
}

export async function deleteGoogleCalendarEvent(
  accessToken: string,
  googleEventId: string
): Promise<void> {
  try {
    await fetch(
      `${CALENDAR_API}/calendars/primary/events/${googleEventId}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
  } catch (e) {
    console.error('Erro ao excluir evento no Google Calendar:', e);
  }
}
