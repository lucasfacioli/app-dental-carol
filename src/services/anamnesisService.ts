// src/services/anamnesisService.ts
// Operações de anamnese: salvar, buscar, gerar PDF, upload de assinatura

import { supabase, Anamnesis } from './supabase';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

// ========================
// BUSCAR ANAMNESES
// ========================

export async function getAnamnesisHistory(patientId: string): Promise<Anamnesis[]> {
  const { data } = await supabase
    .from('anamnesis')
    .select(`
      *,
      dentist:profiles(full_name)
    `)
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false });
  return data || [];
}

export async function getCurrentAnamnesis(patientId: string): Promise<Anamnesis | null> {
  const { data } = await supabase
    .from('anamnesis')
    .select('*')
    .eq('patient_id', patientId)
    .eq('is_current', true)
    .single();
  return data;
}

// ========================
// SALVAR ANAMNESE
// ========================

export async function saveAnamnesis(payload: {
  patient_id: string;
  dentist_id: string;
  answers: Record<string, any>;
  signature_base64?: string;
  device_info?: string;
}): Promise<Anamnesis | null> {
  // Marcar anamneses anteriores como não-atuais
  await supabase
    .from('anamnesis')
    .update({ is_current: false })
    .eq('patient_id', payload.patient_id);

  // Fazer upload da assinatura se houver
  let signatureUrl: string | null = null;
  if (payload.signature_base64) {
    signatureUrl = await uploadSignature(
      payload.patient_id,
      payload.signature_base64
    );
  }

  const { data, error } = await supabase
    .from('anamnesis')
    .insert({
      patient_id: payload.patient_id,
      dentist_id: payload.dentist_id,
      answers: payload.answers,
      signature_url: signatureUrl,
      signed_at: payload.signature_base64 ? new Date().toISOString() : null,
      device_info: payload.device_info || null,
      is_current: true,
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

// ========================
// UPLOAD DA ASSINATURA
// ========================

async function uploadSignature(
  patientId: string,
  base64: string
): Promise<string | null> {
  try {
    // Remove o prefixo data:image/png;base64,
    const cleanBase64 = base64.replace(/^data:image\/\w+;base64,/, '');
    const fileName = `${patientId}/${Date.now()}_signature.png`;

    // Converte base64 para Uint8Array
    const byteCharacters = atob(cleanBase64);
    const byteArray = new Uint8Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteArray[i] = byteCharacters.charCodeAt(i);
    }

    const { error } = await supabase.storage
      .from('anamnesis-signed')
      .upload(fileName, byteArray, {
        contentType: 'image/png',
        upsert: true,
      });

    if (error) throw error;

    const { data: urlData } = supabase.storage
      .from('anamnesis-signed')
      .getPublicUrl(fileName);

    return urlData.publicUrl;
  } catch (e) {
    console.error('Erro ao salvar assinatura:', e);
    return null;
  }
}

// ========================
// VERIFICAR VALIDADE
// ========================

export function isAnamnesisExpired(anamnesis: Anamnesis | null): boolean {
  if (!anamnesis) return true;
  const createdAt = new Date(anamnesis.created_at);
  const oneYearAgo = new Date();
  oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
  return createdAt < oneYearAgo;
}

export function anamnesisExpiryDays(anamnesis: Anamnesis | null): number {
  if (!anamnesis) return 0;
  const createdAt = new Date(anamnesis.created_at);
  const expiryDate = new Date(createdAt);
  expiryDate.setFullYear(expiryDate.getFullYear() + 1);
  const diff = expiryDate.getTime() - Date.now();
  return Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24)));
}

// ========================
// GERAR PDF DA ANAMNESE
// ========================

export async function generateAnamnesisPDF(
  anamnesis: Anamnesis,
  patientName: string,
  dentistName: string,
  clinicName: string = 'Dra. Caroline Mendes Odontologia'
): Promise<string> {
  const date = format(new Date(anamnesis.created_at), "dd 'de' MMMM 'de' yyyy", { locale: ptBR });
  const answers = anamnesis.answers as Record<string, any>;

  // Mapear perguntas para exibição
  const questions = getAnamnesisQuestions();
  const answerRows = questions.map(q => {
    const answer = answers[q.key];
    let displayAnswer = '';

    if (q.type === 'yesno') {
      displayAnswer = answer === true ? '✓ SIM' : answer === false ? '✗ NÃO' : '—';
    } else if (q.type === 'text') {
      displayAnswer = answer || '—';
    } else if (q.type === 'multiselect' && Array.isArray(answer)) {
      displayAnswer = answer.length > 0 ? answer.join(', ') : '—';
    } else {
      displayAnswer = String(answer || '—');
    }

    return `
      <tr style="border-bottom: 1px solid #eee;">
        <td style="padding: 8px 12px; font-size: 13px; color: #333; width: 65%;">${q.label}</td>
        <td style="padding: 8px 12px; font-size: 13px; font-weight: 600;
          color: ${answer === true ? '#E74C3C' : '#1A2B45'}; width: 35%;">${displayAnswer}</td>
      </tr>
    `;
  }).join('');

  const html = `
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
      <meta charset="UTF-8">
      <style>
        body { font-family: Arial, sans-serif; margin: 0; padding: 24px; color: #1A2B45; }
        .header { border-bottom: 3px solid #0B3D6B; padding-bottom: 16px; margin-bottom: 20px; }
        .clinic-name { font-size: 22px; font-weight: 800; color: #0B3D6B; }
        .doc-title { font-size: 16px; color: #5A6D85; margin-top: 4px; }
        .patient-box { background: #F5F7FA; border-radius: 8px; padding: 14px; margin-bottom: 20px; display: flex; gap: 32px; }
        .patient-field label { font-size: 10px; text-transform: uppercase; color: #9BAABB; letter-spacing: 0.5px; }
        .patient-field span { font-size: 15px; font-weight: 700; color: #1A2B45; display: block; margin-top: 2px; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
        thead tr { background: #0B3D6B; }
        thead th { color: white; padding: 10px 12px; font-size: 12px; text-align: left; text-transform: uppercase; letter-spacing: 0.5px; }
        .section-header { background: #E8F1FA; }
        .section-header td { padding: 8px 12px; font-size: 12px; font-weight: 700; color: #0B3D6B; text-transform: uppercase; letter-spacing: 0.5px; }
        .alert-box { background: #FDEDEC; border-left: 4px solid #E74C3C; padding: 12px; border-radius: 4px; margin-bottom: 20px; }
        .alert-text { color: #E74C3C; font-size: 13px; font-weight: 600; }
        .signature-section { border-top: 2px solid #0B3D6B; padding-top: 20px; margin-top: 20px; }
        .signature-title { font-size: 13px; font-weight: 700; color: #0B3D6B; margin-bottom: 12px; text-transform: uppercase; }
        .signature-box { border: 1px solid #DDE3EC; border-radius: 8px; padding: 12px; text-align: center; }
        .signature-img { max-height: 80px; max-width: 280px; }
        .signature-meta { font-size: 11px; color: #9BAABB; margin-top: 8px; }
        .footer { margin-top: 32px; text-align: center; font-size: 10px; color: #9BAABB; border-top: 1px solid #EEF1F6; padding-top: 12px; }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="clinic-name">🦷 ${clinicName}</div>
        <div class="doc-title">Ficha de Anamnese Odontológica</div>
      </div>

      <div class="patient-box">
        <div class="patient-field">
          <label>Paciente</label>
          <span>${patientName}</span>
        </div>
        <div class="patient-field">
          <label>Data de preenchimento</label>
          <span>${date}</span>
        </div>
        <div class="patient-field">
          <label>Dentista responsável</label>
          <span>${dentistName}</span>
        </div>
      </div>

      ${answers.alerts ? `
        <div class="alert-box">
          <div class="alert-text">⚠️ ALERTA: ${answers.alerts}</div>
        </div>
      ` : ''}

      <table>
        <thead>
          <tr>
            <th>Pergunta</th>
            <th>Resposta</th>
          </tr>
        </thead>
        <tbody>
          ${answerRows}
        </tbody>
      </table>

      ${answers.extra_notes ? `
        <div style="margin-bottom: 20px;">
          <strong style="font-size: 13px; color: #0B3D6B;">Observações adicionais:</strong>
          <p style="font-size: 13px; color: #333; margin-top: 6px;">${answers.extra_notes}</p>
        </div>
      ` : ''}

      <div class="signature-section">
        <div class="signature-title">Declaração e Assinatura do Paciente</div>
        <p style="font-size: 12px; color: #5A6D85; margin-bottom: 16px;">
          Declaro que as informações acima são verdadeiras e completas, e autorizo a realização
          dos procedimentos odontológicos necessários, conforme orientação do profissional responsável.
          Fui informado(a) sobre os riscos, benefícios e alternativas de tratamento.
        </p>
        ${anamnesis.signature_url ? `
          <div class="signature-box">
            <img src="${anamnesis.signature_url}" class="signature-img" alt="Assinatura digital" />
            <div class="signature-meta">
              Assinado digitalmente em ${anamnesis.signed_at
                ? format(new Date(anamnesis.signed_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })
                : date}
              ${anamnesis.device_info ? ` • ${anamnesis.device_info}` : ''}
            </div>
          </div>
        ` : `
          <div style="height: 80px; border-bottom: 1px solid #333; margin: 20px 40px 8px;">
          </div>
          <div style="text-align: center; font-size: 12px; color: #9BAABB;">
            Assinatura do paciente ou responsável
          </div>
        `}
      </div>

      <div class="footer">
        Documento gerado pelo sistema Clínica Dental · ${format(new Date(), 'dd/MM/yyyy HH:mm')}
        · Este documento tem validade de 1 ano a partir da data de preenchimento.
      </div>
    </body>
    </html>
  `;

  const { uri } = await Print.printToFileAsync({ html, base64: false });
  return uri;
}

// ========================
// IMPRIMIR / COMPARTILHAR
// ========================

export async function printAnamnesis(pdfUri: string): Promise<void> {
  await Print.printAsync({ uri: pdfUri });
}

export async function shareAnamnesis(pdfUri: string, patientName: string): Promise<void> {
  const available = await Sharing.isAvailableAsync();
  if (available) {
    await Sharing.shareAsync(pdfUri, {
      mimeType: 'application/pdf',
      dialogTitle: `Anamnese — ${patientName}`,
    });
  }
}

// ========================
// DEFINIÇÃO DAS PERGUNTAS
// ========================

export interface AnamnesisQuestion {
  key: string;
  label: string;
  type: 'yesno' | 'text' | 'multiselect';
  section: string;
  critical?: boolean; // Se true = fica destacado no prontuário quando positivo
  followUp?: { key: string; label: string; type: 'text' }; // Campo extra se resposta for SIM
  options?: string[]; // Para multiselect
}

export function getAnamnesisQuestions(): AnamnesisQuestion[] {
  return [
    // SEÇÃO 1: Saúde Geral
    { section: 'Saúde Geral', key: 'hypertension',     label: 'Tem pressão alta (hipertensão)?',                        type: 'yesno', critical: true },
    { section: 'Saúde Geral', key: 'diabetes',          label: 'Tem diabetes?',                                          type: 'yesno', critical: true },
    { section: 'Saúde Geral', key: 'heart_disease',     label: 'Tem problema cardíaco (arritmia, infarto, marca-passo)?', type: 'yesno', critical: true },
    { section: 'Saúde Geral', key: 'stroke',            label: 'Já teve AVC ou derrame?',                                type: 'yesno', critical: true },
    { section: 'Saúde Geral', key: 'kidney_disease',    label: 'Tem doença renal ou faz diálise?',                       type: 'yesno', critical: true },
    { section: 'Saúde Geral', key: 'liver_disease',     label: 'Tem doença hepática (fígado)?',                          type: 'yesno' },
    { section: 'Saúde Geral', key: 'respiratory',       label: 'Tem asma, bronquite ou doença respiratória?',            type: 'yesno' },
    { section: 'Saúde Geral', key: 'epilepsy',          label: 'Tem epilepsia ou convulsões?',                           type: 'yesno', critical: true },
    { section: 'Saúde Geral', key: 'thyroid',           label: 'Tem problema na tireoide?',                              type: 'yesno' },
    { section: 'Saúde Geral', key: 'osteoporosis',      label: 'Tem osteoporose?',                                       type: 'yesno' },

    // SEÇÃO 2: Doenças Infecciosas
    { section: 'Doenças Infecciosas', key: 'hepatitis',  label: 'Já teve ou tem hepatite (A, B ou C)?',                  type: 'yesno', critical: true },
    { section: 'Doenças Infecciosas', key: 'hiv',        label: 'É portador(a) de HIV/AIDS?',                            type: 'yesno', critical: true },
    { section: 'Doenças Infecciosas', key: 'tuberculosis',label: 'Já teve tuberculose?',                                  type: 'yesno', critical: true },
    { section: 'Doenças Infecciosas', key: 'syphilis',   label: 'Já teve sífilis ou outras DSTs?',                       type: 'yesno' },

    // SEÇÃO 3: Medicamentos
    { section: 'Medicamentos', key: 'uses_medication',   label: 'Faz uso de algum medicamento contínuo?',                type: 'yesno', critical: true,
      followUp: { key: 'medication_list', label: 'Quais medicamentos?', type: 'text' } },
    { section: 'Medicamentos', key: 'anticoagulant',     label: 'Usa anticoagulante (Warfarina, Xarelto, AAS diário)?',  type: 'yesno', critical: true },
    { section: 'Medicamentos', key: 'bisphosphonate',    label: 'Usa ou já usou bisfosfonatos (Fosamax, Actonel)?',      type: 'yesno', critical: true },
    { section: 'Medicamentos', key: 'corticosteroid',    label: 'Usa corticosteroide (Prednisona, Dexametasona)?',       type: 'yesno', critical: true },
    { section: 'Medicamentos', key: 'immunosuppressant', label: 'Usa imunossupressor (pós-transplante)?',                type: 'yesno', critical: true },

    // SEÇÃO 4: Alergias
    { section: 'Alergias', key: 'allergy_anesthesia',   label: 'Tem ou suspeita de alergia à anestesia local?',         type: 'yesno', critical: true,
      followUp: { key: 'allergy_anesthesia_detail', label: 'Qual anestésico e qual reação?', type: 'text' } },
    { section: 'Alergias', key: 'allergy_penicillin',   label: 'Tem alergia à penicilina ou amoxicilina?',              type: 'yesno', critical: true },
    { section: 'Alergias', key: 'allergy_aspirin',      label: 'Tem alergia ao AAS (aspirina) ou anti-inflamatórios?',  type: 'yesno', critical: true },
    { section: 'Alergias', key: 'allergy_latex',        label: 'Tem alergia ao látex?',                                  type: 'yesno', critical: true },
    { section: 'Alergias', key: 'allergy_other',        label: 'Tem outra alergia medicamentosa?',                       type: 'yesno',
      followUp: { key: 'allergy_other_detail', label: 'Qual alergia?', type: 'text' } },

    // SEÇÃO 5: Cirurgias e Tratamentos
    { section: 'Cirurgias e Tratamentos', key: 'prev_surgery',    label: 'Já realizou alguma cirurgia?',                 type: 'yesno',
      followUp: { key: 'prev_surgery_detail', label: 'Qual cirurgia e quando?', type: 'text' } },
    { section: 'Cirurgias e Tratamentos', key: 'radiotherapy',    label: 'Realizou radioterapia na região de cabeça e pescoço?', type: 'yesno', critical: true },
    { section: 'Cirurgias e Tratamentos', key: 'chemotherapy',    label: 'Está em quimioterapia ou realizou recentemente?', type: 'yesno', critical: true },
    { section: 'Cirurgias e Tratamentos', key: 'bleeding_problem',label: 'Tem dificuldade de estancar sangramento (hemofilia)?', type: 'yesno', critical: true },
    { section: 'Cirurgias e Tratamentos', key: 'healing_problem', label: 'Tem dificuldade de cicatrização?',              type: 'yesno', critical: true },
    { section: 'Cirurgias e Tratamentos', key: 'anesthesia_reaction', label: 'Já teve reação adversa à anestesia geral?', type: 'yesno', critical: true },

    // SEÇÃO 6: Saúde da Mulher
    { section: 'Saúde da Mulher', key: 'pregnant',      label: 'Está grávida ou suspeita de gravidez?',                 type: 'yesno', critical: true },
    { section: 'Saúde da Mulher', key: 'breastfeeding', label: 'Está amamentando?',                                     type: 'yesno', critical: true },
    { section: 'Saúde da Mulher', key: 'contraceptive', label: 'Usa anticoncepcional hormonal?',                        type: 'yesno' },

    // SEÇÃO 7: Hábitos
    { section: 'Hábitos', key: 'smoker',                label: 'Fuma ou fumou nos últimos 5 anos?',                     type: 'yesno', critical: true },
    { section: 'Hábitos', key: 'alcohol',               label: 'Consome bebida alcoólica com frequência?',              type: 'yesno' },
    { section: 'Hábitos', key: 'drugs',                 label: 'Faz uso de drogas ilícitas?',                           type: 'yesno', critical: true },
    { section: 'Hábitos', key: 'bruxism',               label: 'Range ou aperta os dentes (bruxismo)?',                 type: 'yesno' },

    // SEÇÃO 8: Saúde Bucal e Mental
    { section: 'Saúde Bucal e Mental', key: 'dental_anxiety',    label: 'Tem ansiedade, medo ou fobia de dentista?',    type: 'yesno' },
    { section: 'Saúde Bucal e Mental', key: 'prev_dental_problem', label: 'Teve algum problema em tratamento dentário anterior?', type: 'yesno',
      followUp: { key: 'prev_dental_problem_detail', label: 'Descreva o problema', type: 'text' } },
    { section: 'Saúde Bucal e Mental', key: 'jaw_pain',          label: 'Sente dores na mandíbula ou articulação (ATM)?', type: 'yesno' },
    { section: 'Saúde Bucal e Mental', key: 'dry_mouth',         label: 'Sente boca seca com frequência?',               type: 'yesno' },

    // SEÇÃO 9: Outras informações
    { section: 'Outras Informações', key: 'extra_notes', label: 'Observações adicionais (algo mais que o dentista deva saber)', type: 'text' },
  ];
}
