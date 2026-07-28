// src/services/reportsService.ts
// Relatórios gerenciais: clínico, financeiro, marketing e produção

import { supabase } from './supabase';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { format, startOfMonth, endOfMonth, subMonths } from 'date-fns';
import { ptBR } from 'date-fns/locale';

// ========================
// RELATÓRIO CLÍNICO
// ========================

export async function getClinicalReport(startDate: Date, endDate: Date) {
  const start = startDate.toISOString();
  const end = endDate.toISOString();

  const [appointments, records, patients] = await Promise.all([
    supabase.from('appointments')
      .select('status, dentist_id, procedure_name, dentist:profiles(full_name)')
      .gte('start_time', start).lte('start_time', end),

    supabase.from('clinical_records')
      .select('procedures, dentist_id, dentist:profiles(full_name)')
      .gte('created_at', start).lte('created_at', end),

    supabase.from('patients')
      .select('id, created_at')
      .gte('created_at', start).lte('created_at', end),
  ]);

  const appts = appointments.data || [];
  const recs = records.data || [];

  // Produção por dentista
  const byDentist: Record<string, { name: string; total: number; done: number; missed: number }> = {};
  appts.forEach((a: any) => {
    const id = a.dentist_id;
    if (!byDentist[id]) byDentist[id] = { name: a.dentist?.full_name || '—', total: 0, done: 0, missed: 0 };
    byDentist[id].total++;
    if (a.status === 'done') byDentist[id].done++;
    if (a.status === 'missed') byDentist[id].missed++;
  });

  // Procedimentos mais realizados
  const procCount: Record<string, number> = {};
  recs.forEach((r: any) => {
    (r.procedures || []).forEach((p: any) => {
      procCount[p.procedure_name] = (procCount[p.procedure_name] || 0) + 1;
    });
  });

  const topProcedures = Object.entries(procCount)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);

  return {
    period: `${format(startDate, 'dd/MM/yyyy')} a ${format(endDate, 'dd/MM/yyyy')}`,
    totalAppointments: appts.length,
    doneAppointments: appts.filter((a: any) => a.status === 'done').length,
    missedAppointments: appts.filter((a: any) => a.status === 'missed').length,
    cancelledAppointments: appts.filter((a: any) => a.status === 'cancelled').length,
    attendanceRate: appts.length > 0
      ? ((appts.filter((a: any) => a.status === 'done').length / appts.length) * 100).toFixed(1)
      : '0',
    newPatients: patients.data?.length || 0,
    byDentist,
    topProcedures,
  };
}

// ========================
// RELATÓRIO DE MARKETING
// ========================

export async function getMarketingReport() {
  const [patients, budgets, appointments] = await Promise.all([
    supabase.from('patients').select('how_found_us, created_at').eq('is_active', true),
    supabase.from('budgets').select('status, total'),
    supabase.from('appointments').select('status').not('status', 'is', null),
  ]);

  // Origem dos pacientes
  const bySource: Record<string, number> = {};
  (patients.data || []).forEach((p: any) => {
    const src = p.how_found_us || 'Não informado';
    bySource[src] = (bySource[src] || 0) + 1;
  });

  // Taxa de conversão de orçamentos
  const allBudgets = budgets.data || [];
  const approvedBudgets = allBudgets.filter((b: any) => b.status === 'approved');
  const conversionRate = allBudgets.length > 0
    ? ((approvedBudgets.length / allBudgets.length) * 100).toFixed(1)
    : '0';

  // Pacientes inativos (sem consulta há 6 meses)
  const sixMonthsAgo = subMonths(new Date(), 6);
  const { data: recentPatients } = await supabase
    .from('appointments')
    .select('patient_id')
    .gte('start_time', sixMonthsAgo.toISOString())
    .eq('status', 'done');

  const activePatientIds = new Set((recentPatients || []).map((r: any) => r.patient_id));
  const { data: allPatients } = await supabase.from('patients').select('id').eq('is_active', true);
  const inactiveCount = (allPatients || []).filter((p: any) => !activePatientIds.has(p.id)).length;

  return {
    totalPatients: allPatients?.length || 0,
    newPatientsThisMonth: (patients.data || []).filter((p: any) =>
      new Date(p.created_at) >= startOfMonth(new Date())
    ).length,
    bySource,
    budgetConversionRate: conversionRate,
    totalBudgets: allBudgets.length,
    approvedBudgets: approvedBudgets.length,
    inactivePatients: inactiveCount,
    avgBudgetValue: approvedBudgets.length > 0
      ? approvedBudgets.reduce((s: number, b: any) => s + b.total, 0) / approvedBudgets.length
      : 0,
  };
}

// ========================
// RELATÓRIO DE PRODUÇÃO POR DENTISTA PARCEIRO
// ========================

export async function getPartnerReport(partnerId: string, month: Date) {
  const start = startOfMonth(month);
  const end = endOfMonth(month);

  const [appointments, receivables, profile] = await Promise.all([
    supabase.from('appointments')
      .select(`*, patient:patients(full_name), procedure_name`)
      .eq('dentist_id', partnerId)
      .gte('start_time', start.toISOString())
      .lte('start_time', end.toISOString())
      .eq('status', 'done'),

    supabase.from('financial_receivables')
      .select('total_amount, paid_amount, status')
      .eq('dentist_id', partnerId)
      .gte('created_at', start.toISOString())
      .lte('created_at', end.toISOString()),

    supabase.from('profiles').select('*').eq('id', partnerId).single(),
  ]);

  const appts = appointments.data || [];
  const recs = receivables.data || [];

  const totalRevenue = recs.reduce((s: number, r: any) => s + r.total_amount, 0);
  const splitPercent = profile.data?.revenue_split || 50;
  const partnerAmount = (totalRevenue * splitPercent) / 100;
  const clinicAmount = totalRevenue - partnerAmount;

  return {
    partner: profile.data,
    period: format(month, "MMMM 'de' yyyy", { locale: ptBR }),
    totalAppointments: appts.length,
    appointments: appts,
    totalRevenue,
    splitPercent,
    partnerAmount,
    clinicAmount,
    paidAmount: recs.filter((r: any) => r.status === 'paid').reduce((s: number, r: any) => s + r.paid_amount, 0),
  };
}

// ========================
// ANIVERSARIANTES
// ========================

export async function getBirthdayPatients(month?: number): Promise<any[]> {
  const targetMonth = month ?? new Date().getMonth() + 1;
  const { data } = await supabase
    .from('patients')
    .select('id, full_name, birth_date, phone, whatsapp')
    .eq('is_active', true)
    .not('birth_date', 'is', null);

  return (data || []).filter((p: any) => {
    if (!p.birth_date) return false;
    return new Date(p.birth_date).getMonth() + 1 === targetMonth;
  }).sort((a: any, b: any) => {
    const dayA = new Date(a.birth_date).getDate();
    const dayB = new Date(b.birth_date).getDate();
    return dayA - dayB;
  });
}

// ========================
// GERAR PDF RELATÓRIO CLÍNICO
// ========================

export async function generateClinicalReportPDF(
  report: Awaited<ReturnType<typeof getClinicalReport>>,
  clinicName = 'Dra. Caroline Mendes Odontologia'
): Promise<string> {
  const dentistRows = Object.entries(report.byDentist).map(([, d]) => `
    <tr>
      <td style="padding:8px 12px;">${d.name}</td>
      <td style="padding:8px 12px;text-align:center;">${d.total}</td>
      <td style="padding:8px 12px;text-align:center;color:#27AE60;">${d.done}</td>
      <td style="padding:8px 12px;text-align:center;color:#E74C3C;">${d.missed}</td>
      <td style="padding:8px 12px;text-align:center;">
        ${d.total > 0 ? ((d.done / d.total) * 100).toFixed(1) : 0}%
      </td>
    </tr>
  `).join('');

  const procRows = report.topProcedures.map(([name, count]) => `
    <tr>
      <td style="padding:8px 12px;">${name}</td>
      <td style="padding:8px 12px;text-align:center;font-weight:700;color:#0B3D6B;">${count}</td>
    </tr>
  `).join('');

  const html = `
    <!DOCTYPE html><html lang="pt-BR">
    <head><meta charset="UTF-8">
    <style>
      body{font-family:Arial,sans-serif;margin:0;padding:28px;color:#1A2B45;}
      .header{border-bottom:3px solid #0B3D6B;padding-bottom:14px;margin-bottom:20px;display:flex;justify-content:space-between;}
      .clinic{font-size:22px;font-weight:800;color:#0B3D6B;}
      .kpi-grid{display:flex;gap:12px;margin-bottom:20px;}
      .kpi{flex:1;background:#F5F7FA;border-radius:8px;padding:12px;border-top:3px solid #0B3D6B;text-align:center;}
      .kpi-v{font-size:28px;font-weight:800;color:#0B3D6B;}
      .kpi-l{font-size:11px;color:#9BAABB;margin-top:4px;text-transform:uppercase;}
      table{width:100%;border-collapse:collapse;margin-bottom:20px;}
      thead{background:#0B3D6B;}
      th{color:white;padding:10px 12px;font-size:11px;text-align:left;text-transform:uppercase;}
      tbody tr:nth-child(even){background:#F5F7FA;}
      .section-title{font-size:14px;font-weight:700;color:#0B3D6B;margin:20px 0 10px;text-transform:uppercase;}
      .footer{margin-top:24px;text-align:center;font-size:10px;color:#9BAABB;border-top:1px solid #EEF1F6;padding-top:10px;}
    </style>
    </head>
    <body>
      <div class="header">
        <div>
          <div class="clinic">🦷 ${clinicName}</div>
          <div style="font-size:12px;color:#5A6D85;margin-top:4px;">Relatório Clínico — ${report.period}</div>
        </div>
        <div style="text-align:right;font-size:12px;color:#5A6D85;">
          Gerado em ${format(new Date(), "dd/MM/yyyy 'às' HH:mm")}
        </div>
      </div>
      <div class="kpi-grid">
        <div class="kpi"><div class="kpi-v">${report.totalAppointments}</div><div class="kpi-l">Total de Consultas</div></div>
        <div class="kpi"><div class="kpi-v" style="color:#27AE60">${report.doneAppointments}</div><div class="kpi-l">Realizadas</div></div>
        <div class="kpi"><div class="kpi-v" style="color:#E74C3C">${report.missedAppointments}</div><div class="kpi-l">Faltas</div></div>
        <div class="kpi"><div class="kpi-v">${report.attendanceRate}%</div><div class="kpi-l">Comparecimento</div></div>
        <div class="kpi"><div class="kpi-v" style="color:#1ABC9C">${report.newPatients}</div><div class="kpi-l">Novos Pacientes</div></div>
      </div>
      ${dentistRows ? `
        <div class="section-title">👨‍⚕️ Produção por Dentista</div>
        <table>
          <thead><tr><th>Dentista</th><th>Total</th><th>Realizadas</th><th>Faltas</th><th>Taxa</th></tr></thead>
          <tbody>${dentistRows}</tbody>
        </table>
      ` : ''}
      ${procRows ? `
        <div class="section-title">🦷 Procedimentos Mais Realizados</div>
        <table>
          <thead><tr><th>Procedimento</th><th>Quantidade</th></tr></thead>
          <tbody>${procRows}</tbody>
        </table>
      ` : ''}
      <div class="footer">Documento gerado pelo sistema Clínica Dental · ${format(new Date(), 'dd/MM/yyyy HH:mm')}</div>
    </body></html>
  `;

  const { uri } = await Print.printToFileAsync({ html });
  return uri;
}

export async function printReport(uri: string) { await Print.printAsync({ uri }); }
export async function shareReport(uri: string, title: string) {
  const ok = await Sharing.isAvailableAsync();
  if (ok) await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: title });
}
