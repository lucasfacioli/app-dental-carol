// src/services/prescriptionService.ts
// Receitas médicas/odontológicas: tipos, medicamentos, PDF, impressão

import { supabase } from './supabase';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

// ========================
// TIPOS
// ========================

export type PrescriptionType =
  | 'simple'            // Receita simples (analgésicos, antibióticos comuns)
  | 'controlled_blue'   // Receituário especial azul (benzodiazepínicos)
  | 'controlled_yellow' // Receituário especial amarelo
  | 'certificate'       // Atestado de comparecimento
  | 'declaration'       // Declaração de procedimento realizado
  | 'referral';         // Encaminhamento a especialista

export interface MedicationItem {
  name: string;           // Nome do medicamento
  dosage: string;         // Dose (ex: 500mg)
  form: string;           // Forma (ex: comprimido, cápsula)
  frequency: string;      // Frequência (ex: 8 em 8 horas)
  duration: string;       // Duração (ex: por 5 dias)
  quantity: string;       // Quantidade total
  instructions?: string;  // Instruções especiais
}

export interface Prescription {
  id: string;
  patient_id: string;
  dentist_id: string;
  appointment_id?: string;
  type: PrescriptionType;
  medications: MedicationItem[];
  instructions?: string;
  certificate_text?: string; // Para atestados
  pdf_url?: string;
  created_at: string;
  patient?: { full_name: string; birth_date?: string; cpf?: string };
  dentist?: { full_name: string; cro?: string };
}

// ========================
// BANCO DE MEDICAMENTOS
// ========================

export interface MedicationTemplate {
  id: string;
  name: string;
  generic: string;
  category: string;
  type: PrescriptionType;
  defaultDosage: string;
  defaultForm: string;
  defaultFrequency: string;
  defaultDuration: string;
  defaultQuantity: string;
  defaultInstructions?: string;
  tags: string[];
}

export const MEDICATION_DATABASE: MedicationTemplate[] = [
  // ── ANALGÉSICOS ──
  {
    id: 'dipirona-500',
    name: 'Dipirona Sódica', generic: 'Dipirona',
    category: 'Analgésico / Antitérmico', type: 'simple',
    defaultDosage: '500mg', defaultForm: 'comprimido',
    defaultFrequency: '6 em 6 horas', defaultDuration: 'por 3 dias',
    defaultQuantity: '12 comprimidos',
    defaultInstructions: 'Tomar em caso de dor ou febre. Não ultrapassar 4 doses por dia.',
    tags: ['dor', 'febre', 'analgésico'],
  },
  {
    id: 'paracetamol-750',
    name: 'Paracetamol', generic: 'Paracetamol',
    category: 'Analgésico / Antitérmico', type: 'simple',
    defaultDosage: '750mg', defaultForm: 'comprimido',
    defaultFrequency: '6 em 6 horas', defaultDuration: 'por 3 dias',
    defaultQuantity: '12 comprimidos',
    defaultInstructions: 'Tomar com ou sem alimentos. Não exceder 3g/dia.',
    tags: ['dor', 'febre'],
  },
  {
    id: 'ibuprofeno-600',
    name: 'Ibuprofeno', generic: 'Ibuprofeno',
    category: 'Anti-inflamatório / Analgésico', type: 'simple',
    defaultDosage: '600mg', defaultForm: 'comprimido',
    defaultFrequency: '8 em 8 horas', defaultDuration: 'por 5 dias',
    defaultQuantity: '15 comprimidos',
    defaultInstructions: 'Tomar após as refeições para evitar irritação gástrica.',
    tags: ['dor', 'inflamação', 'AINE'],
  },
  {
    id: 'nimesulida-100',
    name: 'Nimesulida', generic: 'Nimesulida',
    category: 'Anti-inflamatório', type: 'simple',
    defaultDosage: '100mg', defaultForm: 'comprimido',
    defaultFrequency: '12 em 12 horas', defaultDuration: 'por 5 dias',
    defaultQuantity: '10 comprimidos',
    defaultInstructions: 'Tomar após as refeições. Evitar uso em pacientes com problemas hepáticos.',
    tags: ['dor', 'inflamação', 'AINE'],
  },
  {
    id: 'diclofenaco-50',
    name: 'Diclofenaco Sódico', generic: 'Diclofenaco',
    category: 'Anti-inflamatório', type: 'simple',
    defaultDosage: '50mg', defaultForm: 'comprimido',
    defaultFrequency: '8 em 8 horas', defaultDuration: 'por 5 dias',
    defaultQuantity: '15 comprimidos',
    defaultInstructions: 'Tomar com alimentos ou leite.',
    tags: ['dor', 'inflamação'],
  },
  // ── ANTIBIÓTICOS ──
  {
    id: 'amoxicilina-500',
    name: 'Amoxicilina', generic: 'Amoxicilina',
    category: 'Antibiótico', type: 'simple',
    defaultDosage: '500mg', defaultForm: 'cápsula',
    defaultFrequency: '8 em 8 horas', defaultDuration: 'por 7 dias',
    defaultQuantity: '21 cápsulas',
    defaultInstructions: 'Tomar nos horários indicados, mesmo que os sintomas melhorem. Manter intervalo de 8 horas.',
    tags: ['antibiótico', 'infecção'],
  },
  {
    id: 'amoxicilina-clavulanato',
    name: 'Amoxicilina + Clavulanato', generic: 'Amoxicilina/Clavulanato',
    category: 'Antibiótico', type: 'simple',
    defaultDosage: '875mg + 125mg', defaultForm: 'comprimido',
    defaultFrequency: '12 em 12 horas', defaultDuration: 'por 7 dias',
    defaultQuantity: '14 comprimidos',
    defaultInstructions: 'Tomar com alimentos para reduzir efeitos gastrointestinais.',
    tags: ['antibiótico', 'infecção severa'],
  },
  {
    id: 'azitromicina-500',
    name: 'Azitromicina', generic: 'Azitromicina',
    category: 'Antibiótico', type: 'simple',
    defaultDosage: '500mg', defaultForm: 'comprimido',
    defaultFrequency: '1 vez ao dia', defaultDuration: 'por 3 dias',
    defaultQuantity: '3 comprimidos',
    defaultInstructions: 'Tomar 1 hora antes ou 2 horas após refeições.',
    tags: ['antibiótico', 'alérgico penicilina'],
  },
  {
    id: 'metronidazol-400',
    name: 'Metronidazol', generic: 'Metronidazol',
    category: 'Antibiótico / Antiparasitário', type: 'simple',
    defaultDosage: '400mg', defaultForm: 'comprimido',
    defaultFrequency: '8 em 8 horas', defaultDuration: 'por 7 dias',
    defaultQuantity: '21 comprimidos',
    defaultInstructions: 'Evitar consumo de álcool durante o tratamento e por 48h após o término.',
    tags: ['antibiótico', 'anaeróbios', 'periodontal'],
  },
  {
    id: 'clindamicina-300',
    name: 'Clindamicina', generic: 'Clindamicina',
    category: 'Antibiótico', type: 'simple',
    defaultDosage: '300mg', defaultForm: 'cápsula',
    defaultFrequency: '8 em 8 horas', defaultDuration: 'por 7 dias',
    defaultQuantity: '21 cápsulas',
    defaultInstructions: 'Tomar com copo cheio de água. Informar em caso de diarreia intensa.',
    tags: ['antibiótico', 'alérgico penicilina', 'infecção severa'],
  },
  // ── ANTI-INFLAMATÓRIOS CORTICOIDES ──
  {
    id: 'dexametasona-4',
    name: 'Dexametasona', generic: 'Dexametasona',
    category: 'Corticoide', type: 'simple',
    defaultDosage: '4mg', defaultForm: 'comprimido',
    defaultFrequency: '12 em 12 horas', defaultDuration: 'por 3 dias',
    defaultQuantity: '6 comprimidos',
    defaultInstructions: 'Tomar com alimentos. Não interromper abruptamente.',
    tags: ['corticoide', 'edema', 'pós-cirúrgico'],
  },
  {
    id: 'prednisolona-20',
    name: 'Prednisolona', generic: 'Prednisolona',
    category: 'Corticoide', type: 'simple',
    defaultDosage: '20mg', defaultForm: 'comprimido',
    defaultFrequency: '1 vez ao dia (manhã)', defaultDuration: 'por 5 dias',
    defaultQuantity: '5 comprimidos',
    defaultInstructions: 'Tomar pela manhã com alimentos.',
    tags: ['corticoide', 'inflamação severa'],
  },
  // ── ANSIOLÍTICOS (CONTROLE ESPECIAL AZUL) ──
  {
    id: 'diazepam-5',
    name: 'Diazepam', generic: 'Diazepam',
    category: 'Ansiolítico', type: 'controlled_blue',
    defaultDosage: '5mg', defaultForm: 'comprimido',
    defaultFrequency: '1 comprimido 1 hora antes do procedimento',
    defaultDuration: 'uso único',
    defaultQuantity: '1 comprimido',
    defaultInstructions: 'NÃO dirigir ou operar máquinas após o uso. Não ingerir álcool.',
    tags: ['ansiolítico', 'sedação', 'fobia dental'],
  },
  {
    id: 'midazolam-7.5',
    name: 'Midazolam', generic: 'Midazolam',
    category: 'Ansiolítico', type: 'controlled_blue',
    defaultDosage: '7,5mg', defaultForm: 'comprimido',
    defaultFrequency: '1 comprimido 30 minutos antes do procedimento',
    defaultDuration: 'uso único',
    defaultQuantity: '1 comprimido',
    defaultInstructions: 'Não dirigir. Vir acompanhado.',
    tags: ['ansiolítico', 'sedação'],
  },
  // ── ANTIFÚNGICOS ──
  {
    id: 'nistatina-suspensao',
    name: 'Nistatina Suspensão Oral', generic: 'Nistatina',
    category: 'Antifúngico', type: 'simple',
    defaultDosage: '100.000 UI/mL', defaultForm: 'solução oral',
    defaultFrequency: '4 vezes ao dia', defaultDuration: 'por 14 dias',
    defaultQuantity: '1 frasco (50mL)',
    defaultInstructions: 'Bochechar e engolir. Não comer ou beber por 30 minutos após o uso.',
    tags: ['antifúngico', 'candidíase', 'boca'],
  },
  {
    id: 'fluconazol-150',
    name: 'Fluconazol', generic: 'Fluconazol',
    category: 'Antifúngico', type: 'simple',
    defaultDosage: '150mg', defaultForm: 'cápsula',
    defaultFrequency: '1 vez por semana', defaultDuration: 'por 2 semanas',
    defaultQuantity: '2 cápsulas',
    defaultInstructions: 'Pode ser tomado com ou sem alimentos.',
    tags: ['antifúngico', 'candidíase'],
  },
  // ── ANALGÉSICO TÓPICO ──
  {
    id: 'benzocaina-gel',
    name: 'Benzocaína Gel Oral', generic: 'Benzocaína',
    category: 'Anestésico Tópico', type: 'simple',
    defaultDosage: '20%', defaultForm: 'gel tópico',
    defaultFrequency: '3 a 4 vezes ao dia',
    defaultDuration: 'até alívio dos sintomas',
    defaultQuantity: '1 bisnaga (10g)',
    defaultInstructions: 'Aplicar pequena quantidade na região afetada com swab.',
    tags: ['anestésico', 'tópico', 'aftas', 'dor gengival'],
  },
  // ── ENXAGUANTE ──
  {
    id: 'clorexidina-012',
    name: 'Clorexidina Gluconato 0,12%', generic: 'Clorexidina',
    category: 'Antisséptico Oral', type: 'simple',
    defaultDosage: '0,12%', defaultForm: 'solução para bochecho',
    defaultFrequency: '2 vezes ao dia (manhã e noite)',
    defaultDuration: 'por 14 dias',
    defaultQuantity: '1 frasco (250mL)',
    defaultInstructions: 'Bochechar por 30 segundos com 15mL. Não enxaguar com água após. Não ingerir.',
    tags: ['antisséptico', 'pós-cirúrgico', 'periodontal', 'bochecho'],
  },
  {
    id: 'clorexidina-020',
    name: 'Clorexidina Gluconato 0,20%', generic: 'Clorexidina',
    category: 'Antisséptico Oral', type: 'simple',
    defaultDosage: '0,20%', defaultForm: 'solução para bochecho',
    defaultFrequency: '2 vezes ao dia', defaultDuration: 'por 7 dias',
    defaultQuantity: '1 frasco (250mL)',
    defaultInstructions: 'Bochechar por 60 segundos com 10mL. Não ingerir.',
    tags: ['antisséptico', 'pós-cirúrgico'],
  },
];

export const MEDICATION_CATEGORIES = [
  ...new Set(MEDICATION_DATABASE.map(m => m.category))
].sort();

// ========================
// BUSCAR RECEITAS
// ========================

export async function getPrescriptionsByPatient(patientId: string): Promise<Prescription[]> {
  const { data } = await supabase
    .from('prescriptions')
    .select(`*, patient:patients(full_name, birth_date, cpf), dentist:profiles(full_name, cro)`)
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false });
  return (data as Prescription[]) || [];
}

// ========================
// CRIAR RECEITA
// ========================

export async function createPrescription(payload: {
  patient_id: string;
  dentist_id: string;
  appointment_id?: string;
  type: PrescriptionType;
  medications: MedicationItem[];
  instructions?: string;
  certificate_text?: string;
}): Promise<Prescription | null> {
  const { data, error } = await supabase
    .from('prescriptions')
    .insert(payload)
    .select()
    .single();
  if (error) throw error;
  return data as Prescription;
}

// ========================
// CONFIGURAÇÃO DOS TIPOS
// ========================

export const PRESCRIPTION_TYPE_CONFIG: Record<PrescriptionType, {
  label: string;
  color: string;
  bgColor: string;
  emoji: string;
  description: string;
  paperColor: string;
}> = {
  simple: {
    label: 'Receita Simples',
    color: '#1A2B45', bgColor: '#F5F7FA',
    emoji: '💊', description: 'Para medicamentos comuns sem controle especial',
    paperColor: '#FFFFFF',
  },
  controlled_blue: {
    label: 'Receituário Especial (Azul)',
    color: '#1565A8', bgColor: '#E8F1FA',
    emoji: '📋', description: 'Para benzodiazepínicos e outros psicotrópicos',
    paperColor: '#E8F4FF',
  },
  controlled_yellow: {
    label: 'Receituário Especial (Amarelo)',
    color: '#B7950B', bgColor: '#FEF9E7',
    emoji: '📄', description: 'Para substâncias de alto controle',
    paperColor: '#FFFDE7',
  },
  certificate: {
    label: 'Atestado de Comparecimento',
    color: '#1E8449', bgColor: '#E9F7EF',
    emoji: '🏥', description: 'Comprova comparecimento à consulta',
    paperColor: '#F0FFF4',
  },
  declaration: {
    label: 'Declaração de Procedimento',
    color: '#6C3483', bgColor: '#F5EEF8',
    emoji: '📃', description: 'Declara o procedimento realizado',
    paperColor: '#FAF0FF',
  },
  referral: {
    label: 'Encaminhamento',
    color: '#C0392B', bgColor: '#FDEDEC',
    emoji: '➡️', description: 'Encaminhamento a especialista',
    paperColor: '#FFF5F5',
  },
};

// ========================
// GERAR PDF DA RECEITA
// ========================

export async function generatePrescriptionPDF(
  prescription: Prescription,
  clinicName = 'Dra. Caroline Mendes Odontologia',
  clinicAddress = '',
  clinicPhone = '',
  clinicCNPJ = ''
): Promise<string> {
  const cfg = PRESCRIPTION_TYPE_CONFIG[prescription.type];
  const date = format(new Date(prescription.created_at), "dd 'de' MMMM 'de' yyyy", { locale: ptBR });
  const patient = prescription.patient;
  const dentist = prescription.dentist;

  const isCertificate = ['certificate', 'declaration', 'referral'].includes(prescription.type);
  const isControlled = ['controlled_blue', 'controlled_yellow'].includes(prescription.type);

  // HTML de medicamentos
  const medsHTML = (prescription.medications || []).map((med, i) => `
    <div style="margin-bottom:18px;padding-bottom:14px;border-bottom:1px dashed #DDE3EC;">
      <div style="font-size:15px;font-weight:700;color:#1A2B45;margin-bottom:4px;">
        ${i + 1}. ${med.name} ${med.dosage} — ${med.form}
      </div>
      <div style="font-size:13px;color:#333;margin-bottom:4px;">
        <strong>Posologia:</strong> Tomar ${med.dosage}, ${med.frequency}, ${med.duration}
      </div>
      <div style="font-size:13px;color:#333;margin-bottom:4px;">
        <strong>Quantidade:</strong> ${med.quantity}
      </div>
      ${med.instructions ? `
        <div style="font-size:12px;color:#5A6D85;background:#F5F7FA;padding:8px;border-radius:4px;margin-top:6px;">
          ℹ️ ${med.instructions}
        </div>
      ` : ''}
    </div>
  `).join('');

  // HTML de atestado/declaração
  const certHTML = prescription.certificate_text
    ? `<div style="font-size:14px;color:#333;line-height:1.8;margin-bottom:24px;white-space:pre-line;">
        ${prescription.certificate_text}
       </div>`
    : '';

  const html = `
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
      <meta charset="UTF-8">
      <style>
        * { margin:0; padding:0; box-sizing:border-box; }
        body { font-family:Arial,sans-serif; padding:32px; background:${cfg.paperColor}; color:#1A2B45; }
        .wrapper { max-width:680px; margin:0 auto; }

        /* Cabeçalho */
        .header { display:flex; justify-content:space-between; align-items:flex-start;
          border-bottom:3px solid ${cfg.color}; padding-bottom:16px; margin-bottom:20px; }
        .clinic-name { font-size:22px; font-weight:800; color:${cfg.color}; }
        .clinic-info { font-size:11px; color:#5A6D85; margin-top:4px; line-height:1.6; }
        .doc-type { text-align:right; }
        .doc-type-badge { display:inline-block; padding:6px 14px; border-radius:20px;
          background:${cfg.color}; color:white; font-size:12px; font-weight:700; }
        .doc-date { font-size:11px; color:#5A6D85; margin-top:6px; }

        /* Aviso de controle */
        ${isControlled ? `
          .control-banner { background:${cfg.bgColor}; border:2px solid ${cfg.color};
            border-radius:8px; padding:10px 14px; margin-bottom:16px; text-align:center; }
          .control-banner-text { font-size:12px; font-weight:700; color:${cfg.color}; }
        ` : ''}

        /* Paciente */
        .patient-box { background:#F5F7FA; border-radius:8px; padding:14px; margin-bottom:20px; }
        .patient-label { font-size:10px; text-transform:uppercase; color:#9BAABB; letter-spacing:0.5px; }
        .patient-name { font-size:16px; font-weight:700; color:#1A2B45; margin-top:2px; }
        .patient-meta { font-size:12px; color:#5A6D85; margin-top:4px; }

        /* Medicamentos */
        .section-title { font-size:13px; font-weight:700; color:${cfg.color};
          text-transform:uppercase; letter-spacing:0.5px; margin-bottom:14px; }

        /* Instruções gerais */
        .general-instructions { background:${cfg.bgColor}; border-left:4px solid ${cfg.color};
          border-radius:4px; padding:12px; margin-top:16px; margin-bottom:20px; }
        .general-inst-title { font-size:12px; font-weight:700; color:${cfg.color}; margin-bottom:6px; }
        .general-inst-text { font-size:12px; color:#444; line-height:1.6; }

        /* Assinatura */
        .signature-area { border-top:2px solid ${cfg.color}; padding-top:24px; margin-top:24px; }
        .signature-grid { display:flex; gap:32px; }
        .sig-block { flex:1; text-align:center; }
        .sig-line { border-bottom:1px solid #1A2B45; margin-bottom:6px; height:50px; }
        .sig-label { font-size:11px; color:#5A6D85; }
        .sig-name { font-size:13px; font-weight:700; color:#1A2B45; margin-top:2px; }
        .sig-cro { font-size:11px; color:#5A6D85; }

        /* Aviso legal */
        .legal-notice { margin-top:20px; font-size:10px; color:#9BAABB;
          text-align:center; border-top:1px solid #EEF1F6; padding-top:10px; }

        /* Cópia */
        ${isControlled ? `
          .copy-separator { border-top:2px dashed ${cfg.color}; margin:30px 0;
            text-align:center; position:relative; }
          .copy-label { position:absolute; top:-10px; left:50%; transform:translateX(-50%);
            background:${cfg.paperColor}; padding:0 12px;
            font-size:11px; color:${cfg.color}; font-weight:700; }
        ` : ''}
      </style>
    </head>
    <body>
      <div class="wrapper">

        ${isControlled ? `
          <div class="control-banner">
            <div class="control-banner-text">
              ${cfg.label.toUpperCase()} — RECEITUÁRIO DE CONTROLE ESPECIAL
            </div>
            <div style="font-size:11px;color:${cfg.color};margin-top:2px;">
              Este receituário deve ser retido na farmácia (1ª via) e o paciente deve guardar 1 via.
            </div>
          </div>
        ` : ''}

        <!-- Cabeçalho -->
        <div class="header">
          <div>
            <div class="clinic-name">🦷 ${clinicName}</div>
            <div class="clinic-info">
              ${clinicAddress ? clinicAddress + '<br/>' : ''}
              ${clinicPhone ? 'Tel: ' + clinicPhone : ''}
              ${clinicCNPJ ? ' · CNPJ: ' + clinicCNPJ : ''}
            </div>
          </div>
          <div class="doc-type">
            <div class="doc-type-badge">${cfg.emoji} ${cfg.label}</div>
            <div class="doc-date">${date}</div>
          </div>
        </div>

        <!-- Paciente -->
        <div class="patient-box">
          <div class="patient-label">Paciente</div>
          <div class="patient-name">${patient?.full_name || '—'}</div>
          <div class="patient-meta">
            ${patient?.birth_date ? `Data de Nasc.: ${format(new Date(patient.birth_date), 'dd/MM/yyyy')}` : ''}
            ${patient?.cpf ? ` · CPF: ${patient.cpf}` : ''}
          </div>
        </div>

        ${!isCertificate ? `
          <!-- Medicamentos -->
          <div class="section-title">💊 Prescrição</div>
          ${medsHTML || '<p style="color:#9BAABB;">Nenhum medicamento prescrito.</p>'}
        ` : ''}

        ${isCertificate ? certHTML : ''}

        ${prescription.instructions ? `
          <div class="general-instructions">
            <div class="general-inst-title">📋 Orientações Gerais</div>
            <div class="general-inst-text">${prescription.instructions}</div>
          </div>
        ` : ''}

        <!-- Assinatura -->
        <div class="signature-area">
          <div class="signature-grid">
            <div class="sig-block">
              <div class="sig-line"></div>
              <div class="sig-name">${dentist?.full_name ? 'Dr(a). ' + dentist.full_name : '—'}</div>
              ${dentist?.cro ? `<div class="sig-cro">CRO-${dentist.cro}</div>` : ''}
              <div class="sig-label">Cirurgião(ã)-Dentista</div>
            </div>
            ${isCertificate ? `
              <div class="sig-block">
                <div class="sig-line"></div>
                <div class="sig-name">${patient?.full_name || '—'}</div>
                <div class="sig-label">Paciente ou Responsável</div>
              </div>
            ` : ''}
          </div>
        </div>

        ${isControlled ? `
          <div class="copy-separator">
            <span class="copy-label">✂ DESTAQUE AQUI — 2ª VIA DO PACIENTE</span>
          </div>
          <!-- Segunda via repetida resumida -->
          <div class="header">
            <div>
              <div class="clinic-name">🦷 ${clinicName}</div>
            </div>
            <div class="doc-type">
              <div class="doc-type-badge">${cfg.emoji} ${cfg.label} — 2ª VIA</div>
              <div class="doc-date">${date}</div>
            </div>
          </div>
          <div class="patient-box">
            <div class="patient-label">Paciente</div>
            <div class="patient-name">${patient?.full_name || '—'}</div>
          </div>
          <div class="section-title">💊 Prescrição (2ª via)</div>
          ${medsHTML}
          <div class="signature-area">
            <div class="sig-block" style="max-width:280px;">
              <div class="sig-line"></div>
              <div class="sig-name">${dentist?.full_name ? 'Dr(a). ' + dentist.full_name : '—'}</div>
              ${dentist?.cro ? `<div class="sig-cro">CRO-${dentist.cro}</div>` : ''}
            </div>
          </div>
        ` : ''}

        <div class="legal-notice">
          Documento gerado pelo sistema Clínica Dental · ${format(new Date(), 'dd/MM/yyyy HH:mm')} ·
          Válido mediante assinatura e carimbo do profissional
        </div>

      </div>
    </body>
    </html>
  `;

  const { uri } = await Print.printToFileAsync({ html });
  return uri;
}

export async function printPrescription(uri: string): Promise<void> {
  await Print.printAsync({ uri });
}

export async function sharePrescription(uri: string, patientName: string, type: PrescriptionType): Promise<void> {
  const cfg = PRESCRIPTION_TYPE_CONFIG[type];
  const available = await Sharing.isAvailableAsync();
  if (available) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: `${cfg.label} — ${patientName}`,
    });
  }
}

// ========================
// TEXTOS PADRÃO (ATESTADOS)
// ========================

export function getCertificateTemplate(
  patientName: string,
  date: Date,
  duration: string,
  procedure: string
): string {
  const dateStr = format(date, "dd 'de' MMMM 'de' yyyy", { locale: ptBR });
  const timeStr = format(date, 'HH:mm', { locale: ptBR });
  return `Atesto para os devidos fins que o(a) paciente ${patientName.toUpperCase()} compareceu a esta clínica odontológica no dia ${dateStr}, às ${timeStr}, pelo período de ${duration}, para atendimento odontológico${procedure ? ` (${procedure})` : ''}.`;
}

export function getDeclarationTemplate(
  patientName: string,
  date: Date,
  procedure: string,
  dentistName: string,
  cro: string
): string {
  const dateStr = format(date, "dd 'de' MMMM 'de' yyyy", { locale: ptBR });
  return `Declaro que o(a) paciente ${patientName.toUpperCase()} foi submetido(a) ao procedimento odontológico de ${procedure}, realizado no dia ${dateStr} por ${dentistName}, CRO ${cro}.\n\nO paciente foi orientado sobre os cuidados pós-operatórios e deverá retornar em caso de intercorrências.`;
}

export function getReferralTemplate(
  patientName: string,
  specialty: string,
  reason: string
): string {
  return `Encaminho o(a) paciente ${patientName.toUpperCase()} para avaliação e tratamento com especialista em ${specialty}.\n\nMotivo do encaminhamento: ${reason}\n\nSolicito avaliação e parecer especializado para continuidade do tratamento.`;
}
