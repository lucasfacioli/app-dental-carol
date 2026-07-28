// src/services/clinicalService.ts
// Prontuário clínico: evoluções, odontograma, imagens e arquivos do paciente

import { supabase } from './supabase';
import * as ImagePicker from 'expo-image-picker';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

// ========================
// TIPOS
// ========================

export type ToothCondition =
  | 'healthy'       // Hígido (sem alteração)
  | 'caries'        // Cárie
  | 'restoration'   // Restaurado
  | 'crown'         // Coroa
  | 'extraction'    // Extraído / Ausente
  | 'implant'       // Implante
  | 'root_canal'    // Endodontia (canal)
  | 'bridge'        // Ponte
  | 'fracture'      // Fratura
  | 'impacted'      // Dente impactado
  | 'planned';      // Procedimento planejado

export interface ToothData {
  condition: ToothCondition;
  notes?: string;
  faces?: {
    mesial?: ToothCondition;
    distal?: ToothCondition;
    vestibular?: ToothCondition;
    lingual?: ToothCondition;
    oclusal?: ToothCondition;
  };
}

export type Odontogram = Record<number, ToothData>;

export interface ClinicalRecord {
  id: string;
  patient_id: string;
  appointment_id?: string;
  dentist_id: string;
  procedures: {
    procedure_id?: string;
    procedure_name: string;
    tooth_number?: number;
    notes?: string;
  }[];
  odontogram?: Odontogram;
  notes?: string;
  next_steps?: string;
  created_at: string;
  dentist?: { full_name: string };
}

export interface PatientFile {
  id: string;
  patient_id: string;
  file_url?: string;           // URL legada (Supabase Storage) — opcional
  file_name: string;
  file_type: 'xray' | 'panoramic' | 'photo' | 'document' | 'anamnesis' | 'budget' | 'prescription';
  mime_type?: string;
  file_size?: number;
  notes?: string;
  created_at: string;
  uploaded_by?: string;
  // ── Google Drive ──
  drive_file_id?: string;      // ID no Google Drive
  drive_url?: string;          // Link de visualização
  drive_thumbnail?: string;    // Miniatura
  drive_folder?: string;       // Caminho da pasta
  // helper: URL real para exibir (Drive tem prioridade)
  display_url?: string;
}

// ========================
// EVOLUÇÃO CLÍNICA
// ========================

export async function getClinicalRecords(patientId: string): Promise<ClinicalRecord[]> {
  const { data } = await supabase
    .from('clinical_records')
    .select(`*, dentist:profiles(full_name)`)
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false });
  return (data as ClinicalRecord[]) || [];
}

export async function createClinicalRecord(record: {
  patient_id: string;
  appointment_id?: string;
  dentist_id: string;
  procedures?: any[];
  odontogram?: Odontogram;
  notes?: string;
  next_steps?: string;
}): Promise<ClinicalRecord | null> {
  const { data, error } = await supabase
    .from('clinical_records')
    .insert(record)
    .select()
    .single();
  if (error) throw error;
  return data as ClinicalRecord;
}

export async function updateClinicalRecord(
  id: string,
  updates: Partial<ClinicalRecord>
): Promise<void> {
  await supabase.from('clinical_records').update(updates).eq('id', id);
}

// ========================
// ODONTOGRAMA
// ========================

// Dentes permanentes — adulto (FDI notation)
export const ADULT_TEETH = {
  upperRight: [18, 17, 16, 15, 14, 13, 12, 11],
  upperLeft:  [21, 22, 23, 24, 25, 26, 27, 28],
  lowerLeft:  [31, 32, 33, 34, 35, 36, 37, 38],
  lowerRight: [48, 47, 46, 45, 44, 43, 42, 41],
};

// Dentes decíduos — infantil (FDI notation)
export const CHILD_TEETH = {
  upperRight: [55, 54, 53, 52, 51],
  upperLeft:  [61, 62, 63, 64, 65],
  lowerLeft:  [71, 72, 73, 74, 75],
  lowerRight: [85, 84, 83, 82, 81],
};

export const TOOTH_CONDITION_CONFIG: Record<ToothCondition, {
  label: string;
  color: string;
  bgColor: string;
  icon: string;
}> = {
  healthy:     { label: 'Hígido',           color: '#27AE60', bgColor: '#E9F7EF', icon: '✓' },
  caries:      { label: 'Cárie',            color: '#E74C3C', bgColor: '#FDEDEC', icon: '●' },
  restoration: { label: 'Restaurado',       color: '#2980B9', bgColor: '#EBF5FB', icon: '■' },
  crown:       { label: 'Coroa',            color: '#8E44AD', bgColor: '#F5EEF8', icon: '♦' },
  extraction:  { label: 'Ausente/Extraído', color: '#7F8C8D', bgColor: '#F4F6F7', icon: '✕' },
  implant:     { label: 'Implante',         color: '#1ABC9C', bgColor: '#E8F8F5', icon: '↑' },
  root_canal:  { label: 'Canal',            color: '#E67E22', bgColor: '#FEF9E7', icon: '⊕' },
  bridge:      { label: 'Ponte',            color: '#3498DB', bgColor: '#EBF5FB', icon: '⌐' },
  fracture:    { label: 'Fratura',          color: '#C0392B', bgColor: '#FDEDEC', icon: '⚡' },
  impacted:    { label: 'Impactado',        color: '#D35400', bgColor: '#FEF5E7', icon: '▼' },
  planned:     { label: 'Planejado',        color: '#F39C12', bgColor: '#FEF9E7', icon: '○' },
};

export async function saveOdontogram(
  patientId: string,
  dentistId: string,
  odontogram: Odontogram
): Promise<void> {
  // Salva como registro clínico especial de tipo odontograma
  const existing = await supabase
    .from('clinical_records')
    .select('id')
    .eq('patient_id', patientId)
    .is('appointment_id', null)
    .order('created_at', { ascending: false })
    .limit(1)
    .single();

  if (existing.data) {
    await supabase
      .from('clinical_records')
      .update({ odontogram })
      .eq('id', existing.data.id);
  } else {
    await supabase
      .from('clinical_records')
      .insert({
        patient_id: patientId,
        dentist_id: dentistId,
        odontogram,
        procedures: [],
        notes: 'Odontograma inicial',
      });
  }
}

export async function getLatestOdontogram(patientId: string): Promise<Odontogram | null> {
  const { data } = await supabase
    .from('clinical_records')
    .select('odontogram')
    .eq('patient_id', patientId)
    .not('odontogram', 'is', null)
    .order('created_at', { ascending: false })
    .limit(1)
    .single();
  return (data?.odontogram as Odontogram) || null;
}

// ========================
// ARQUIVOS DO PACIENTE
// ========================

export async function getPatientFiles(
  patientId: string,
  type?: PatientFile['file_type']
): Promise<PatientFile[]> {
  let query = supabase
    .from('patient_files')
    .select('*')
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false });

  if (type) query = query.eq('file_type', type);

  const { data } = await query;
  // Adiciona display_url: Drive tem prioridade, senão usa file_url legada
  return ((data as PatientFile[]) || []).map(f => ({
    ...f,
    display_url: f.drive_thumbnail || f.drive_url || f.file_url,
  }));
}

export async function uploadPatientFile(payload: {
  patient_id: string;
  uri: string;
  file_name: string;
  file_type: PatientFile['file_type'];
  notes?: string;
  uploaded_by?: string;
  // Campos do Drive (preenchidos quando veio do Google Drive)
  drive_file_id?: string;
  drive_url?: string;
  drive_thumbnail?: string;
  drive_folder?: string;
}): Promise<PatientFile | null> {
  try {
    // Se veio do Drive, só salva os metadados/links no Supabase
    if (payload.drive_file_id) {
      const { data, error } = await supabase
        .from('patient_files')
        .insert({
          patient_id: payload.patient_id,
          file_name: payload.file_name,
          file_type: payload.file_type,
          notes: payload.notes || null,
          uploaded_by: payload.uploaded_by || null,
          drive_file_id: payload.drive_file_id,
          drive_url: payload.drive_url,
          drive_thumbnail: payload.drive_thumbnail,
          drive_folder: payload.drive_folder,
        })
        .select()
        .single();

      if (error) throw error;
      return { ...(data as PatientFile), display_url: payload.drive_thumbnail || payload.drive_url };
    }

    // Fallback: upload direto no Supabase Storage (quando Drive não configurado)
    const bucket = payload.file_type === 'xray' || payload.file_type === 'panoramic'
      ? 'xrays'
      : 'patient-photos';

    const ext = payload.uri.split('.').pop() || 'jpg';
    const fileName = `${payload.patient_id}/${Date.now()}_${payload.file_name}.${ext}`;
    const response = await fetch(payload.uri);
    const blob = await response.blob();

    const { error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(fileName, blob, { upsert: false });

    if (uploadError) throw uploadError;

    const { data: urlData } = supabase.storage.from(bucket).getPublicUrl(fileName);

    const { data, error } = await supabase
      .from('patient_files')
      .insert({
        patient_id: payload.patient_id,
        file_url: urlData.publicUrl,
        file_name: payload.file_name,
        file_type: payload.file_type,
        notes: payload.notes || null,
        uploaded_by: payload.uploaded_by || null,
      })
      .select()
      .single();

    if (error) throw error;
    return { ...(data as PatientFile), display_url: urlData.publicUrl };
  } catch (e) {
    console.error('Erro ao fazer upload:', e);
    return null;
  }
}

export async function deletePatientFile(id: string): Promise<void> {
  await supabase.from('patient_files').delete().eq('id', id);
}

// ========================
// IMPRESSÃO DO PRONTUÁRIO
// ========================

export async function generateClinicalReportPDF(
  patientName: string,
  records: ClinicalRecord[],
  clinicName = 'Dra. Caroline Mendes Odontologia'
): Promise<string> {
  const recordsHTML = records.map(rec => {
    const date = format(new Date(rec.created_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR });
    const procs = (rec.procedures || []).map(p =>
      `<li>${p.procedure_name}${p.tooth_number ? ` — Dente ${p.tooth_number}` : ''}${p.notes ? ` (${p.notes})` : ''}</li>`
    ).join('');

    return `
      <div style="border:1px solid #DDE3EC;border-radius:8px;padding:14px;margin-bottom:14px;">
        <div style="display:flex;justify-content:space-between;margin-bottom:8px;">
          <span style="font-size:13px;font-weight:700;color:#0B3D6B;">${date}</span>
          <span style="font-size:12px;color:#5A6D85;">Dr(a). ${rec.dentist?.full_name || '—'}</span>
        </div>
        ${procs ? `<ul style="margin:0 0 8px 16px;padding:0;font-size:13px;color:#333;">${procs}</ul>` : ''}
        ${rec.notes ? `<p style="font-size:13px;color:#444;margin:6px 0;"><strong>Evolução:</strong> ${rec.notes}</p>` : ''}
        ${rec.next_steps ? `<p style="font-size:12px;color:#2980B9;margin:4px 0;"><strong>Próximos passos:</strong> ${rec.next_steps}</p>` : ''}
      </div>
    `;
  }).join('');

  const html = `
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head><meta charset="UTF-8">
    <style>
      body{font-family:Arial,sans-serif;margin:0;padding:24px;color:#1A2B45;}
      .header{border-bottom:3px solid #0B3D6B;padding-bottom:14px;margin-bottom:20px;}
      .clinic{font-size:22px;font-weight:800;color:#0B3D6B;}
      .subtitle{font-size:14px;color:#5A6D85;margin-top:4px;}
      .patient-box{background:#F5F7FA;border-radius:8px;padding:12px;margin-bottom:20px;}
      .footer{margin-top:24px;text-align:center;font-size:10px;color:#9BAABB;border-top:1px solid #EEF1F6;padding-top:10px;}
    </style>
    </head>
    <body>
      <div class="header">
        <div class="clinic">🦷 ${clinicName}</div>
        <div class="subtitle">Prontuário Clínico — Histórico de Atendimentos</div>
      </div>
      <div class="patient-box">
        <strong>Paciente:</strong> ${patientName}<br/>
        <strong>Data de emissão:</strong> ${format(new Date(), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}
      </div>
      ${recordsHTML || '<p style="color:#9BAABB;text-align:center;">Nenhum registro clínico encontrado.</p>'}
      <div class="footer">Documento gerado pelo sistema Clínica Dental · ${format(new Date(), 'dd/MM/yyyy HH:mm')}</div>
    </body>
    </html>
  `;

  const { uri } = await Print.printToFileAsync({ html });
  return uri;
}

export async function printClinicalReport(uri: string): Promise<void> {
  await Print.printAsync({ uri });
}

export async function shareClinicalReport(uri: string, patientName: string): Promise<void> {
  const available = await Sharing.isAvailableAsync();
  if (available) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: `Prontuário — ${patientName}`,
    });
  }
}
