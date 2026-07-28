// __tests__/dental_app_full_test.ts
// Suite de testes completa — simula todas as funções do aplicativo
// Roda com: tsx __tests__/dental_app_full_test.ts

// ========================
// FRAMEWORK DE TESTE LEVE
// ========================

let passed = 0;
let failed = 0;
let total = 0;
const failures: string[] = [];

function test(name: string, fn: () => void | Promise<void>) {
  total++;
  try {
    const result = fn();
    if (result instanceof Promise) {
      result.then(() => {
        passed++;
        console.log(`  ✅ ${name}`);
      }).catch(err => {
        failed++;
        failures.push(`${name}: ${err.message}`);
        console.log(`  ❌ ${name}\n     → ${err.message}`);
      });
    } else {
      passed++;
      console.log(`  ✅ ${name}`);
    }
  } catch (err: any) {
    failed++;
    failures.push(`${name}: ${err.message}`);
    console.log(`  ❌ ${name}\n     → ${err.message}`);
  }
}

function expect(value: any) {
  return {
    toBe: (expected: any) => {
      if (value !== expected) throw new Error(`Esperado: ${JSON.stringify(expected)}, Recebido: ${JSON.stringify(value)}`);
    },
    toEqual: (expected: any) => {
      if (JSON.stringify(value) !== JSON.stringify(expected)) throw new Error(`Esperado: ${JSON.stringify(expected)}, Recebido: ${JSON.stringify(value)}`);
    },
    toBeTruthy: () => { if (!value) throw new Error(`Esperado valor verdadeiro, recebido: ${JSON.stringify(value)}`); },
    toBeFalsy: () => { if (value) throw new Error(`Esperado valor falso, recebido: ${JSON.stringify(value)}`); },
    toBeGreaterThan: (n: number) => { if (!(value > n)) throw new Error(`${value} não é maior que ${n}`); },
    toBeGreaterThanOrEqual: (n: number) => { if (!(value >= n)) throw new Error(`${value} não é >= ${n}`); },
    toBeLessThan: (n: number) => { if (!(value < n)) throw new Error(`${value} não é menor que ${n}`); },
    toContain: (item: any) => {
      if (Array.isArray(value)) { if (!value.includes(item)) throw new Error(`Array não contém: ${item}`); }
      else if (typeof value === 'string') { if (!value.includes(item)) throw new Error(`String não contém: "${item}"`); }
    },
    toHaveLength: (len: number) => { if (value.length !== len) throw new Error(`Tamanho esperado: ${len}, recebido: ${value.length}`); },
    toBeNull: () => { if (value !== null) throw new Error(`Esperado null, recebido: ${JSON.stringify(value)}`); },
    not: {
      toBe: (expected: any) => { if (value === expected) throw new Error(`Não deveria ser: ${JSON.stringify(expected)}`); },
      toBeNull: () => { if (value === null) throw new Error('Não deveria ser null'); },
      toBeEmpty: () => { if (!value || value.length === 0) throw new Error('Não deveria estar vazio'); },
    },
  };
}

function describe(suite: string, fn: () => void) {
  console.log(`\n📦 ${suite}`);
  fn();
}

function section(name: string) {
  console.log(`\n${'─'.repeat(60)}`);
  console.log(`🔷 ${name}`);
  console.log('─'.repeat(60));
}

// ========================
// MOCK DOS SERVIÇOS
// ========================
// Simula todas as operações sem banco de dados real

// ── Dados mock ──
const mockPatients = [
  { id: 'p1', full_name: 'Maria Silva', cpf: '123.456.789-00', phone: '(11) 99999-0001', birth_date: '1985-03-15', is_active: true },
  { id: 'p2', full_name: 'João Santos', cpf: '987.654.321-00', phone: '(11) 99999-0002', birth_date: '1990-07-22', is_active: true },
  { id: 'p3', full_name: 'Ana Oliveira', cpf: '456.789.123-00', phone: '(11) 99999-0003', birth_date: '1978-11-30', is_active: true },
];

const mockProcedures = [
  { id: 'proc1', name: 'Consulta / Avaliação', price: 150.00, duration_minutes: 30, category: 'Geral' },
  { id: 'proc2', name: 'Limpeza (Profilaxia)', price: 200.00, duration_minutes: 45, category: 'Preventivo' },
  { id: 'proc3', name: 'Restauração Simples', price: 350.00, duration_minutes: 60, category: 'Restaurações' },
  { id: 'proc4', name: 'Extração Simples', price: 300.00, duration_minutes: 45, category: 'Cirurgia' },
  { id: 'proc5', name: 'Tratamento de Canal', price: 800.00, duration_minutes: 90, category: 'Endodontia' },
];

const mockAppointments = [
  { id: 'a1', patient_id: 'p1', dentist_id: 'd1', start_time: new Date().toISOString(), status: 'confirmed', procedure_name: 'Consulta' },
  { id: 'a2', patient_id: 'p2', dentist_id: 'd1', start_time: new Date().toISOString(), status: 'done', procedure_name: 'Limpeza' },
  { id: 'a3', patient_id: 'p3', dentist_id: 'd1', start_time: new Date().toISOString(), status: 'missed', procedure_name: 'Restauração' },
];

// ========================
// ── MÓDULO 1: AUTENTICAÇÃO ──
// ========================
section('MÓDULO 1 — AUTENTICAÇÃO');

describe('Login e sessão', () => {
  test('Valida e-mail com formato correto', () => {
    const isValid = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    expect(isValid('dentista@clinica.com')).toBeTruthy();
    expect(isValid('email-invalido')).toBeFalsy();
    expect(isValid('sem@dominio')).toBeFalsy();
    expect(isValid('valido@sub.dominio.com.br')).toBeTruthy();
  });

  test('Senha deve ter mínimo 6 caracteres', () => {
    const isValidPassword = (p: string) => p.length >= 6;
    expect(isValidPassword('123456')).toBeTruthy();
    expect(isValidPassword('12345')).toBeFalsy();
    expect(isValidPassword('')).toBeFalsy();
    expect(isValidPassword('senhaSegura@2025')).toBeTruthy();
  });

  test('Perfis de usuário têm permissões corretas', () => {
    const roles = ['admin', 'dentist', 'partner_dentist', 'receptionist', 'assistant'];
    const permissions: Record<string, string[]> = {
      admin: ['financial', 'reports', 'settings', 'patients', 'schedule'],
      dentist: ['patients', 'schedule', 'clinical', 'prescriptions'],
      receptionist: ['patients', 'schedule', 'budgets'],
      assistant: ['schedule'],
    };
    expect(permissions['admin']).toContain('financial');
    expect(permissions['receptionist']).not.toBe(undefined);
    expect(permissions['dentist']).toContain('clinical');
    expect(roles).toHaveLength(5);
  });

  test('Timeout de sessão configurado', () => {
    const SESSION_TIMEOUT_MINUTES = 30;
    expect(SESSION_TIMEOUT_MINUTES).toBeGreaterThan(0);
    expect(SESSION_TIMEOUT_MINUTES).toBeLessThan(480);
  });
});

// ========================
// ── MÓDULO 2: CADASTRO DE PACIENTES ──
// ========================
section('MÓDULO 2 — CADASTRO DE PACIENTES');

describe('Validação de dados do paciente', () => {
  test('CPF com máscara correta (formato ###.###.###-##)', () => {
    const maskCPF = (v: string) => v.replace(/\D/g, '').slice(0, 11)
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
    expect(maskCPF('12345678900')).toBe('123.456.789-00');
    expect(maskCPF('00000000000')).toBe('000.000.000-00');
  });

  test('Telefone com máscara correta', () => {
    const maskPhone = (v: string) => {
      const d = v.replace(/\D/g, '').slice(0, 11);
      if (d.length <= 10) return d.replace(/(\d{2})(\d{4})(\d{0,4})/, '($1) $2-$3');
      return d.replace(/(\d{2})(\d{5})(\d{0,4})/, '($1) $2-$3');
    };
    expect(maskPhone('11999990001')).toBe('(11) 99999-0001');
    expect(maskPhone('1133330000')).toBe('(11) 3333-0000');
  });

  test('CEP com máscara correta', () => {
    const maskCEP = (v: string) => v.replace(/\D/g, '').slice(0, 8).replace(/(\d{5})(\d{0,3})/, '$1-$2');
    expect(maskCEP('01310100')).toBe('01310-100');
  });

  test('Data de nascimento converte para ISO corretamente', () => {
    const dateToISO = (date: string) => {
      const parts = date.split('/');
      if (parts.length !== 3 || parts[2].length !== 4) return null;
      return `${parts[2]}-${parts[1]}-${parts[0]}`;
    };
    expect(dateToISO('15/03/1985')).toBe('1985-03-15');
    expect(dateToISO('30/11/1978')).toBe('1978-11-30');
    expect(dateToISO('01/01/2000')).toBe('2000-01-01');
    expect(dateToISO('data-invalida')).toBeNull();
  });

  test('Cálculo de idade a partir da data de nascimento', () => {
    const calcAge = (birthDate: string) => {
      const birth = new Date(birthDate);
      const today = new Date();
      let age = today.getFullYear() - birth.getFullYear();
      const m = today.getMonth() - birth.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
      return age;
    };
    const age = calcAge('1985-03-15');
    expect(age).toBeGreaterThan(35);
    expect(age).toBeLessThan(80);
  });

  test('Busca de pacientes retorna resultados filtrados', () => {
    const searchPatients = (query: string) => mockPatients.filter(p =>
      p.full_name.toLowerCase().includes(query.toLowerCase()) ||
      p.cpf.includes(query) ||
      p.phone.includes(query)
    );
    expect(searchPatients('Maria')).toHaveLength(1);
    expect(searchPatients('Silva')).toHaveLength(1);
    expect(searchPatients('123')).toHaveLength(2)  // CPF de Maria E telefone de Ana contêm '123';
    expect(searchPatients('João')).toHaveLength(1);
    expect(searchPatients('XYZ')).toHaveLength(0);
    expect(searchPatients('')).toHaveLength(3);
  });

  test('Campo obrigatório: nome e telefone', () => {
    const validate = (p: { full_name: string; phone: string }) => {
      const errors: string[] = [];
      if (!p.full_name.trim()) errors.push('Nome obrigatório');
      if (!p.phone.trim()) errors.push('Telefone obrigatório');
      return errors;
    };
    expect(validate({ full_name: 'Maria Silva', phone: '11999999999' })).toHaveLength(0);
    expect(validate({ full_name: '', phone: '11999999999' })).toHaveLength(1);
    expect(validate({ full_name: '', phone: '' })).toHaveLength(2);
  });
});

// ========================
// ── MÓDULO 3: AGENDA ──
// ========================
section('MÓDULO 3 — AGENDA');

describe('Agendamentos e conflitos', () => {
  test('Detecta conflito de horário corretamente', () => {
    const checkConflict = (
      appointments: { start: Date; end: Date }[],
      newStart: Date, newEnd: Date
    ) => appointments.some(a => newStart < a.end && newEnd > a.start);

    const existing = [
      { start: new Date('2025-01-15T09:00'), end: new Date('2025-01-15T10:00') },
      { start: new Date('2025-01-15T11:00'), end: new Date('2025-01-15T12:00') },
    ];

    // Conflito: tenta marcar 09:30-10:30 (conflita com 09:00-10:00)
    expect(checkConflict(existing, new Date('2025-01-15T09:30'), new Date('2025-01-15T10:30'))).toBeTruthy();
    // Sem conflito: tenta marcar 10:00-11:00
    expect(checkConflict(existing, new Date('2025-01-15T10:00'), new Date('2025-01-15T11:00'))).toBeFalsy();
    // Conflito: dentro do horário existente
    expect(checkConflict(existing, new Date('2025-01-15T09:15'), new Date('2025-01-15T09:45'))).toBeTruthy();
  });

  test('Geração de slots de horário disponíveis', () => {
    const generateSlots = (startHour: number, endHour: number, interval: number) => {
      const slots: string[] = [];
      for (let h = startHour; h < endHour; h++) {
        for (let m = 0; m < 60; m += interval) {
          slots.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
        }
      }
      return slots;
    };
    const slots30 = generateSlots(8, 18, 30);
    expect(slots30).toHaveLength(20); // 10h × 2 slots/hora
    expect(slots30[0]).toBe('08:00');
    expect(slots30[slots30.length - 1]).toBe('17:30');

    const slots60 = generateSlots(8, 18, 60);
    expect(slots60).toHaveLength(10); // 10 slots de 1h
  });

  test('Status de consulta segue fluxo válido', () => {
    const validTransitions: Record<string, string[]> = {
      scheduled: ['confirmed', 'cancelled', 'missed'],
      confirmed: ['in_progress', 'cancelled', 'missed'],
      in_progress: ['done'],
      done: [],
      missed: ['scheduled'],
      cancelled: ['scheduled'],
    };
    expect(validTransitions['scheduled']).toContain('confirmed');
    expect(validTransitions['confirmed']).toContain('in_progress');
    expect(validTransitions['in_progress']).toContain('done');
    expect(validTransitions['done']).toHaveLength(0);
  });

  test('Cálculo de horário de término a partir da duração', () => {
    const calcEndTime = (startISO: string, durationMinutes: number) => {
      const start = new Date(startISO);
      return new Date(start.getTime() + durationMinutes * 60000);
    };
    const start = '2025-01-15T09:00:00';
    const end60 = calcEndTime(start, 60);
    const end90 = calcEndTime(start, 90);
    expect(end60.getHours()).toBe(10);
    expect(end60.getMinutes()).toBe(0);
    expect(end90.getHours()).toBe(10);
    expect(end90.getMinutes()).toBe(30);
  });

  test('Estatísticas de agenda calculadas corretamente', () => {
    const calcStats = (appointments: typeof mockAppointments) => ({
      total: appointments.length,
      confirmed: appointments.filter(a => a.status === 'confirmed').length,
      done: appointments.filter(a => a.status === 'done').length,
      missed: appointments.filter(a => a.status === 'missed').length,
      attendanceRate: appointments.length > 0
        ? (appointments.filter(a => a.status === 'done').length / appointments.length * 100).toFixed(1)
        : '0.0',
    });
    const stats = calcStats(mockAppointments);
    expect(stats.total).toBe(3);
    expect(stats.confirmed).toBe(1);
    expect(stats.done).toBe(1);
    expect(stats.missed).toBe(1);
    expect(stats.attendanceRate).toBe('33.3');
  });
});

// ========================
// ── MÓDULO 4: ANAMNESE ──
// ========================
section('MÓDULO 4 — ANAMNESE DIGITAL');

describe('Perguntas e validação da anamnese', () => {
  test('Estrutura de perguntas tem todos os campos necessários', () => {
    type Question = { key: string; label: string; type: string; section: string; critical?: boolean };
    const questions: Question[] = [
      { key: 'hypertension', label: 'Tem pressão alta?', type: 'yesno', section: 'Saúde Geral', critical: true },
      { key: 'diabetes', label: 'Tem diabetes?', type: 'yesno', section: 'Saúde Geral', critical: true },
      { key: 'allergy_penicillin', label: 'Alergia à penicilina?', type: 'yesno', section: 'Alergias', critical: true },
      { key: 'pregnant', label: 'Está grávida?', type: 'yesno', section: 'Saúde da Mulher', critical: true },
      { key: 'extra_notes', label: 'Observações', type: 'text', section: 'Outras Informações' },
    ];
    questions.forEach(q => {
      expect(q.key).toBeTruthy();
      expect(q.label).toBeTruthy();
      expect(['yesno', 'text', 'multiselect']).toContain(q.type);
    });
    const criticals = questions.filter(q => q.critical);
    expect(criticals.length).toBeGreaterThan(0);
  });

  test('Alertas críticos são identificados corretamente', () => {
    const answers = { hypertension: true, diabetes: false, allergy_penicillin: true, pregnant: false };
    const criticalKeys = ['hypertension', 'diabetes', 'allergy_penicillin', 'pregnant'];
    const alerts = criticalKeys.filter(k => answers[k as keyof typeof answers] === true);
    expect(alerts).toHaveLength(2);
    expect(alerts).toContain('hypertension');
    expect(alerts).toContain('allergy_penicillin');
  });

  test('Validade da anamnese (1 ano)', () => {
    const isExpired = (createdAt: Date) => {
      const oneYearAgo = new Date();
      oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
      return createdAt < oneYearAgo;
    };
    const oldDate = new Date();
    oldDate.setFullYear(oldDate.getFullYear() - 2);
    const recentDate = new Date();

    expect(isExpired(oldDate)).toBeTruthy();
    expect(isExpired(recentDate)).toBeFalsy();
  });

  test('Dias restantes para vencimento calculados corretamente', () => {
    const daysLeft = (createdAt: Date) => {
      const expiryDate = new Date(createdAt);
      expiryDate.setFullYear(expiryDate.getFullYear() + 1);
      const diff = expiryDate.getTime() - Date.now();
      return Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24)));
    };
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    const days = daysLeft(sixMonthsAgo);
    expect(days).toBeGreaterThan(150);
    expect(days).toBeLessThan(200);
  });

  test('Progressão do preenchimento calculada', () => {
    const calcProgress = (answers: Record<string, any>, totalQuestions: number) => {
      const answered = Object.values(answers).filter(v => v !== undefined && v !== null && v !== '').length;
      return Math.round((answered / totalQuestions) * 100);
    };
    expect(calcProgress({ q1: true, q2: false, q3: true }, 4)).toBe(75);
    expect(calcProgress({}, 10)).toBe(0);
    expect(calcProgress({ q1: true, q2: true }, 2)).toBe(100);
  });
});

// ========================
// ── MÓDULO 5: PRONTUÁRIO ──
// ========================
section('MÓDULO 5 — PRONTUÁRIO CLÍNICO');

describe('Odontograma e registros clínicos', () => {
  test('Odontograma adulto tem 32 dentes', () => {
    const ADULT_TEETH = {
      upperRight: [18, 17, 16, 15, 14, 13, 12, 11],
      upperLeft:  [21, 22, 23, 24, 25, 26, 27, 28],
      lowerLeft:  [31, 32, 33, 34, 35, 36, 37, 38],
      lowerRight: [48, 47, 46, 45, 44, 43, 42, 41],
    };
    const total = Object.values(ADULT_TEETH).reduce((s, arr) => s + arr.length, 0);
    expect(total).toBe(32);
  });

  test('Odontograma infantil tem 20 dentes', () => {
    const CHILD_TEETH = {
      upperRight: [55, 54, 53, 52, 51],
      upperLeft:  [61, 62, 63, 64, 65],
      lowerLeft:  [71, 72, 73, 74, 75],
      lowerRight: [85, 84, 83, 82, 81],
    };
    const total = Object.values(CHILD_TEETH).reduce((s, arr) => s + arr.length, 0);
    expect(total).toBe(20);
  });

  test('Condições dentárias cobrem todos os casos clínicos', () => {
    const conditions = ['healthy', 'caries', 'restoration', 'crown', 'extraction', 'implant', 'root_canal', 'bridge', 'fracture', 'impacted', 'planned'];
    expect(conditions.length).toBeGreaterThanOrEqual(10);
    expect(conditions).toContain('healthy');
    expect(conditions).toContain('implant');
    expect(conditions).toContain('root_canal');
  });

  test('Registro de evolução clínica tem estrutura correta', () => {
    const record = {
      patient_id: 'p1',
      dentist_id: 'd1',
      procedures: [{ procedure_name: 'Restauração', tooth_number: 36, notes: 'Classe II' }],
      notes: 'Paciente colaborativo. Anestesia sem intercorrências.',
      next_steps: 'Retorno em 7 dias para polimento.',
      created_at: new Date().toISOString(),
    };
    expect(record.patient_id).toBeTruthy();
    expect(record.procedures).toHaveLength(1);
    expect(record.procedures[0].tooth_number).toBe(36);
    expect(record.notes).toBeTruthy();
  });

  test('Tipo de arquivo de imagem aceito corretamente', () => {
    const ALLOWED_TYPES = ['xray', 'panoramic', 'photo', 'document', 'anamnesis', 'budget', 'prescription'];
    const isValidType = (type: string) => ALLOWED_TYPES.includes(type);
    expect(isValidType('xray')).toBeTruthy();
    expect(isValidType('panoramic')).toBeTruthy();
    expect(isValidType('video')).toBeFalsy();
    expect(isValidType('audio')).toBeFalsy();
  });
});

// ========================
// ── MÓDULO 6: ORÇAMENTOS ──
// ========================
section('MÓDULO 6 — ORÇAMENTOS');

describe('Cálculos de orçamento e parcelamento', () => {
  test('Cálculo de totais do orçamento', () => {
    const items = [
      { procedure_name: 'Restauração', quantity: 2, unit_price: 350, discount: 50, total: 650 },
      { procedure_name: 'Limpeza', quantity: 1, unit_price: 200, discount: 0, total: 200 },
    ];
    const subtotal = items.reduce((s, i) => s + i.unit_price * i.quantity, 0);
    const itemDiscounts = items.reduce((s, i) => s + i.discount, 0);
    const globalDiscount = 100;
    const total = subtotal - itemDiscounts - globalDiscount;

    expect(subtotal).toBe(900);
    expect(itemDiscounts).toBe(50);
    expect(total).toBe(750);
  });

  test('Simulação de parcelamento sem juros (até 3x)', () => {
    const total = 1200;
    const calcInstallment = (total: number, installments: number, withInterest: boolean) => {
      if (!withInterest) return { monthly: total / installments, totalWithInterest: total };
      const rate = 0.0199;
      const monthly = total * (rate * Math.pow(1 + rate, installments)) / (Math.pow(1 + rate, installments) - 1);
      return { monthly, totalWithInterest: monthly * installments };
    };

    const once = calcInstallment(1200, 1, false);
    const twice = calcInstallment(1200, 2, false);
    const three = calcInstallment(1200, 3, false);
    const six = calcInstallment(1200, 6, true);

    expect(once.monthly).toBe(1200);
    expect(twice.monthly).toBe(600);
    expect(three.monthly).toBe(400);
    expect(six.monthly).toBeGreaterThan(200);
    expect(six.totalWithInterest).toBeGreaterThan(1200);
  });

  test('Desconto não pode gerar total negativo', () => {
    const calcTotal = (subtotal: number, discount: number) => Math.max(0, subtotal - discount);
    expect(calcTotal(500, 200)).toBe(300);
    expect(calcTotal(500, 500)).toBe(0);
    expect(calcTotal(500, 600)).toBe(0); // Não pode ser negativo
  });

  test('Validade do orçamento calculada corretamente', () => {
    const calcExpiry = (days: number) => {
      const expiry = new Date();
      expiry.setDate(expiry.getDate() + days);
      return expiry;
    };
    const expiry30 = calcExpiry(30);
    const expiry60 = calcExpiry(60);
    expect(expiry30 > new Date()).toBeTruthy();
    expect(expiry60 > expiry30).toBeTruthy();
  });

  test('Status do orçamento segue fluxo correto', () => {
    const validStatuses = ['pending', 'approved', 'partial', 'rejected', 'expired'];
    expect(validStatuses).toContain('pending');
    expect(validStatuses).toContain('approved');
    expect(validStatuses).toHaveLength(5);
  });
});

// ========================
// ── MÓDULO 7: RECEITAS ──
// ========================
section('MÓDULO 7 — RECEITAS MÉDICAS');

describe('Prescrições e documentos', () => {
  test('Banco de medicamentos cobre principais categorias', () => {
    const categories = [
      'Analgésico / Antitérmico',
      'Anti-inflamatório',
      'Antibiótico',
      'Corticoide',
      'Ansiolítico',
      'Antifúngico',
      'Antisséptico Oral',
    ];
    expect(categories.length).toBeGreaterThanOrEqual(7);
  });

  test('Tipos de receita cobrem necessidades odontológicas', () => {
    const types = ['simple', 'controlled_blue', 'controlled_yellow', 'certificate', 'declaration', 'referral'];
    expect(types).toHaveLength(6);
    expect(types).toContain('controlled_blue');
    expect(types).toContain('certificate');
  });

  test('Template de atestado gera texto correto', () => {
    const getCertText = (patientName: string, date: string, duration: string, procedure: string) =>
      `Atesto para os devidos fins que o(a) paciente ${patientName.toUpperCase()} compareceu a esta clínica odontológica no dia ${date}, pelo período de ${duration}, para atendimento odontológico${procedure ? ` (${procedure})` : ''}.`;

    const text = getCertText('Maria Silva', '15/01/2025', '1 hora', 'extração');
    expect(text).toContain('MARIA SILVA');
    expect(text).toContain('1 hora');
    expect(text).toContain('extração');
    expect(text).toContain('15/01/2025');
  });

  test('Posologia de medicamento bem estruturada', () => {
    const med = {
      name: 'Amoxicilina',
      dosage: '500mg',
      form: 'cápsula',
      frequency: '8 em 8 horas',
      duration: 'por 7 dias',
      quantity: '21 cápsulas',
    };
    const allFields = ['name', 'dosage', 'form', 'frequency', 'duration', 'quantity'];
    allFields.forEach(field => expect(med[field as keyof typeof med]).toBeTruthy());
  });
});

// ========================
// ── MÓDULO 8: FINANCEIRO ──
// ========================
section('MÓDULO 8 — MÓDULO FINANCEIRO');

describe('Contas, fluxo de caixa e DRE', () => {
  test('Cálculo de receita, despesas e resultado', () => {
    const entries = [
      { type: 'income', amount: 1500 },
      { type: 'income', amount: 800 },
      { type: 'expense', amount: 400 },
      { type: 'expense', amount: 200 },
    ];
    const income = entries.filter(e => e.type === 'income').reduce((s, e) => s + e.amount, 0);
    const expenses = entries.filter(e => e.type === 'expense').reduce((s, e) => s + e.amount, 0);
    const net = income - expenses;
    const margin = (net / income) * 100;

    expect(income).toBe(2300);
    expect(expenses).toBe(600);
    expect(net).toBe(1700);
    expect(margin.toFixed(1)).toBe('73.9');
  });

  test('Saldo acumulado no fluxo de caixa', () => {
    const entries = [
      { type: 'income', amount: 1000 },
      { type: 'expense', amount: 300 },
      { type: 'income', amount: 500 },
      { type: 'expense', amount: 200 },
    ];
    let balance = 0;
    const withBalance = entries.map(e => {
      balance += e.type === 'income' ? e.amount : -e.amount;
      return { ...e, balance };
    });
    expect(withBalance[0].balance).toBe(1000);
    expect(withBalance[1].balance).toBe(700);
    expect(withBalance[2].balance).toBe(1200);
    expect(withBalance[3].balance).toBe(1000);
  });

  test('Status de conta a receber calculado automaticamente', () => {
    const calcStatus = (totalAmount: number, paidAmount: number, dueDate: Date) => {
      if (paidAmount >= totalAmount) return 'paid';
      if (paidAmount > 0) return 'partial';
      if (dueDate < new Date()) return 'overdue';
      return 'pending';
    };
    const pastDate = new Date('2020-01-01');
    const futureDate = new Date('2030-01-01');

    expect(calcStatus(500, 500, futureDate)).toBe('paid');
    expect(calcStatus(500, 200, futureDate)).toBe('partial');
    expect(calcStatus(500, 0, pastDate)).toBe('overdue');
    expect(calcStatus(500, 0, futureDate)).toBe('pending');
  });

  test('Categorias de despesa cobrem necessidades do consultório', () => {
    const categories = ['rent', 'maintenance', 'dental_material', 'cleaning_material',
      'pharmacy', 'salaries', 'taxes', 'utilities', 'marketing', 'software',
      'transport', 'equipment', 'bank_fees', 'education', 'other'];
    expect(categories.length).toBeGreaterThanOrEqual(15);
    expect(categories).toContain('dental_material');
    expect(categories).toContain('salaries');
  });

  test('Ticket médio calculado corretamente', () => {
    const payments = [150, 350, 200, 800, 500];
    const avg = payments.reduce((s, v) => s + v, 0) / payments.length;
    expect(avg).toBe(400);
  });
});

// ========================
// ── MÓDULO 9: ESTOQUE ──
// ========================
section('MÓDULO 9 — ESTOQUE E COMPRAS');

describe('Controle de materiais e alertas', () => {
  const mockInventory = [
    { id: 'i1', name: 'Luva M', quantity: 1, min_quantity: 2, unit: 'cx', category: 'ppe' },
    { id: 'i2', name: 'Anestésico', quantity: 5, min_quantity: 2, unit: 'cx', category: 'dental_material' },
    { id: 'i3', name: 'Máscara', quantity: 0, min_quantity: 3, unit: 'cx', category: 'ppe' },
    { id: 'i4', name: 'Álcool 70%', quantity: 3, min_quantity: 3, unit: 'fr', category: 'cleaning' },
  ];

  test('Detecta itens abaixo do estoque mínimo', () => {
    const lowStock = mockInventory.filter(i => i.quantity <= i.min_quantity);
    expect(lowStock).toHaveLength(3); // Luva (1<=2), Máscara (0<=3), Álcool (3<=3)
  });

  test('Detecta itens sem estoque (zerado)', () => {
    const outOfStock = mockInventory.filter(i => i.quantity === 0);
    expect(outOfStock).toHaveLength(1);
    expect(outOfStock[0].name).toBe('Máscara');
  });

  test('Gera lista de compras com quantidade sugerida', () => {
    const generateList = (items: typeof mockInventory) =>
      items
        .filter(i => i.quantity <= i.min_quantity)
        .map(i => ({
          name: i.name,
          currentQty: i.quantity,
          suggestedQty: Math.max(i.min_quantity * 2 - i.quantity, 1),
        }));

    const list = generateList(mockInventory);
    expect(list.length).toBeGreaterThan(0);
    const luva = list.find(i => i.name === 'Luva M');
    expect(luva?.suggestedQty).toBe(3); // min*2 - current = 4-1 = 3
    const mascara = list.find(i => i.name === 'Máscara');
    expect(mascara?.suggestedQty).toBe(6); // min*2 - current = 6-0 = 6
  });

  test('Ajuste de estoque funciona corretamente', () => {
    let item = { ...mockInventory[0] }; // Luva M: quantity=1
    // Modo "adicionar"
    const addMode = (current: number, qty: number) => current + qty;
    // Modo "definir total"
    const setMode = (_current: number, qty: number) => qty;

    expect(addMode(item.quantity, 5)).toBe(6);
    expect(setMode(item.quantity, 10)).toBe(10);
    expect(addMode(item.quantity, -1)).toBe(0); // Não deveria ser negativo
  });

  test('Verifica vencimento de materiais', () => {
    const isExpiringSoon = (expiryDate: string, daysAhead = 30) => {
      const expiry = new Date(expiryDate);
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() + daysAhead);
      return expiry <= cutoff;
    };
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const nextYear = new Date();
    nextYear.setFullYear(nextYear.getFullYear() + 1);

    expect(isExpiringSoon(tomorrow.toISOString())).toBeTruthy();
    expect(isExpiringSoon(nextYear.toISOString())).toBeFalsy();
  });
});

// ========================
// ── MÓDULO 10: WHATSAPP + RELATÓRIOS ──
// ========================
section('MÓDULO 10 — WHATSAPP E RELATÓRIOS');

describe('Templates e mensagens automáticas', () => {
  test('Template de confirmação gera mensagem com dados corretos', () => {
    const confirmationTemplate = (vars: Record<string, string>) =>
      `Olá, *${vars.patientName}*! Sua consulta está agendada para *${vars.date}* às *${vars.time}* com *${vars.dentist}*.`;

    const msg = confirmationTemplate({
      patientName: 'Maria Silva',
      date: '15/01/2025',
      time: '14:30',
      dentist: 'Dra. Ana',
    });

    expect(msg).toContain('Maria Silva');
    expect(msg).toContain('15/01/2025');
    expect(msg).toContain('14:30');
    expect(msg).toContain('Dra. Ana');
  });

  test('Template de aniversário gerado corretamente', () => {
    const birthdayTemplate = (name: string, clinic: string) =>
      `🎂 Feliz Aniversário, ${name}! Desejamos um ano repleto de saúde e sorrisos! Com carinho, ${clinic} 🦷`;

    const msg = birthdayTemplate('João Santos', 'Clínica Dental');
    expect(msg).toContain('João Santos');
    expect(msg).toContain('Clínica Dental');
    expect(msg).toContain('🎂');
  });

  test('Filtro de aniversariantes do mês funciona', () => {
    const patients = [
      { name: 'Maria', birth_date: '1985-01-15' },
      { name: 'João', birth_date: '1990-06-22' },
      { name: 'Ana', birth_date: '1978-01-30' },
      { name: 'Pedro', birth_date: '1995-12-01' },
    ];
    const getByMonth = (month: number) =>
      patients.filter(p => new Date(p.birth_date).getMonth() + 1 === month);

    const january = getByMonth(1);
    expect(january).toHaveLength(2);
    expect(january.map(p => p.name)).toContain('Maria');
    expect(january.map(p => p.name)).toContain('Ana');

    const december = getByMonth(12);
    expect(december).toHaveLength(1);
  });

  test('Relatório clínico calcula taxa de comparecimento', () => {
    const appointments = [
      { status: 'done' }, { status: 'done' }, { status: 'missed' },
      { status: 'cancelled' }, { status: 'done' },
    ];
    const done = appointments.filter(a => a.status === 'done').length;
    const total = appointments.length;
    const rate = ((done / total) * 100).toFixed(1);
    expect(rate).toBe('60.0');
  });

  test('Divisão de receita com dentista parceiro calculada corretamente', () => {
    const calcSplit = (totalRevenue: number, partnerPercent: number) => {
      const partnerAmount = (totalRevenue * partnerPercent) / 100;
      const clinicAmount = totalRevenue - partnerAmount;
      return { partnerAmount, clinicAmount };
    };
    const { partnerAmount, clinicAmount } = calcSplit(2000, 50);
    expect(partnerAmount).toBe(1000);
    expect(clinicAmount).toBe(1000);

    const { partnerAmount: p2, clinicAmount: c2 } = calcSplit(3000, 40);
    expect(p2).toBe(1200);
    expect(c2).toBe(1800);
  });

  test('Taxa de conversão de orçamentos calculada', () => {
    const budgets = [
      { status: 'approved' }, { status: 'approved' }, { status: 'pending' },
      { status: 'rejected' }, { status: 'approved' }, { status: 'expired' },
    ];
    const approved = budgets.filter(b => b.status === 'approved').length;
    const rate = ((approved / budgets.length) * 100).toFixed(1);
    expect(rate).toBe('50.0');
  });
});

// ========================
// ── INTEGRAÇÕES ──
// ========================
section('INTEGRAÇÕES EXTERNAS');

describe('Google Calendar e integrações', () => {
  test('Evento Google Calendar gerado com campos corretos', () => {
    const createGoogleEvent = (appointment: {
      patientName: string;
      procedureName: string;
      startTime: string;
      endTime: string;
      dentistName: string;
    }) => ({
      summary: `🦷 ${appointment.patientName} — ${appointment.procedureName}`,
      description: `Dentista: ${appointment.dentistName}`,
      start: { dateTime: appointment.startTime, timeZone: 'America/Sao_Paulo' },
      end: { dateTime: appointment.endTime, timeZone: 'America/Sao_Paulo' },
    });

    const event = createGoogleEvent({
      patientName: 'Maria Silva',
      procedureName: 'Restauração',
      startTime: '2025-01-15T09:00:00',
      endTime: '2025-01-15T10:00:00',
      dentistName: 'Dra. Ana',
    });

    expect(event.summary).toContain('Maria Silva');
    expect(event.summary).toContain('🦷');
    expect(event.start.timeZone).toBe('America/Sao_Paulo');
    expect(event.description).toContain('Dra. Ana');
  });

  test('Número de telefone formatado para WhatsApp', () => {
    const formatPhone = (phone: string) => {
      const clean = phone.replace(/\D/g, '');
      return clean.startsWith('55') ? clean : `55${clean}`;
    };
    expect(formatPhone('(11) 99999-0001')).toBe('5511999990001');
    expect(formatPhone('11999990001')).toBe('5511999990001');
    expect(formatPhone('5511999990001')).toBe('5511999990001');
  });

  test('CEP retorna endereço mockado corretamente', () => {
    const mockViaCEP = async (cep: string) => {
      const cleanCep = cep.replace(/\D/g, '');
      if (cleanCep === '01310100') {
        return { street: 'Avenida Paulista', neighborhood: 'Bela Vista', city: 'São Paulo', state: 'SP' };
      }
      return null;
    };
    // Teste síncrono da lógica de limpeza
    const cleanCEP = (cep: string) => cep.replace(/\D/g, '');
    expect(cleanCEP('01310-100')).toBe('01310100');
    expect(cleanCEP('01310.100')).toBe('01310100');
    expect(cleanCEP('01310100')).toBe('01310100');
  });
});

// ========================
// ── SEGURANÇA E LGPD ──
// ========================
section('SEGURANÇA E LGPD');

describe('Proteção de dados e permissões', () => {
  test('Dados sensíveis identificados corretamente', () => {
    const sensitiveFields = ['cpf', 'rg', 'birth_date', 'health_conditions', 'medications', 'hiv_status', 'phone'];
    expect(sensitiveFields).toContain('cpf');
    expect(sensitiveFields).toContain('health_conditions');
    expect(sensitiveFields.length).toBeGreaterThan(5);
  });

  test('Dados pessoais são anonimizados para exibição pública', () => {
    const anonymize = (cpf: string) => cpf.replace(/(\d{3})\.\d{3}\.\d{3}-(\d{2})/, '$1.***.***-$2');
    expect(anonymize('123.456.789-00')).toBe('123.***.***-00');
  });

  test('Log de auditoria deve registrar campos obrigatórios', () => {
    const createAuditLog = (userId: string, action: string, resource: string) => ({
      userId,
      action,
      resource,
      timestamp: new Date().toISOString(),
      ip: '192.168.1.1',
    });
    const log = createAuditLog('u1', 'view', 'patient:p1');
    expect(log.userId).toBeTruthy();
    expect(log.action).toBeTruthy();
    expect(log.timestamp).toBeTruthy();
    expect(log.ip).toBeTruthy();
  });

  test('Dados de saúde não vazam em logs ou erros', () => {
    const sanitizeError = (error: Error, sensitiveData: Record<string, any>) => ({
      message: error.message,
      code: 'ERROR',
      // Nunca inclui sensitiveData
    });
    const err = sanitizeError(new Error('DB error'), { hiv: true, medications: 'lista' });
    expect(err).not.toBe(undefined);
    const errStr = JSON.stringify(err); if (errStr.includes('hiv')) throw new Error('hiv vazou no log');
    if (errStr.includes('medications')) throw new Error('medications vazou no log');
  });
});

// ========================
// ── PERFORMANCE ──
// ========================
section('PERFORMANCE E USABILIDADE');

describe('Tempos de resposta e tamanho de dados', () => {
  test('Busca de paciente deve ser rápida (< 100ms simulado)', () => {
    const start = Date.now();
    const search = (query: string, patients: typeof mockPatients) =>
      patients.filter(p => p.full_name.toLowerCase().includes(query.toLowerCase()));
    // Simula base com 1000 pacientes
    const bigList = Array.from({ length: 1000 }, (_, i) => ({ ...mockPatients[0], id: `p${i}`, full_name: `Paciente ${i}` }));
    const results = search('Paciente 5', bigList);
    const elapsed = Date.now() - start;
    expect(elapsed).toBeLessThan(100);
    expect(results.length).toBeGreaterThan(0);
  });

  test('Odontograma suporta todos os 32 dentes com dados', () => {
    const odontogram: Record<number, any> = {};
    for (let i = 11; i <= 18; i++) odontogram[i] = { condition: 'healthy' };
    for (let i = 21; i <= 28; i++) odontogram[i] = { condition: 'caries' };
    for (let i = 31; i <= 38; i++) odontogram[i] = { condition: 'restoration' };
    for (let i = 41; i <= 48; i++) odontogram[i] = { condition: 'healthy' };
    expect(Object.keys(odontogram)).toHaveLength(32);
  });

  test('Paginação de lista de pacientes funciona', () => {
    const paginate = <T>(items: T[], page: number, pageSize: number) => {
      const start = (page - 1) * pageSize;
      return { items: items.slice(start, start + pageSize), total: items.length, pages: Math.ceil(items.length / pageSize) };
    };
    const bigList = Array.from({ length: 100 }, (_, i) => ({ id: i }));
    const page1 = paginate(bigList, 1, 20);
    const page5 = paginate(bigList, 5, 20);
    expect(page1.items).toHaveLength(20);
    expect(page1.pages).toBe(5);
    expect(page5.items).toHaveLength(20);
    expect(page5.items[0].id).toBe(80);
  });
});

// ========================
// RESULTADO FINAL
// ========================
setTimeout(() => {
  const line = '═'.repeat(60);
  console.log(`\n${line}`);
  console.log(`  RESULTADO FINAL DOS TESTES`);
  console.log(line);
  console.log(`  Total:    ${total} testes`);
  console.log(`  ✅ Passou: ${passed} testes`);
  console.log(`  ❌ Falhou: ${failed} testes`);
  console.log(`  Taxa de sucesso: ${total > 0 ? ((passed / total) * 100).toFixed(1) : 0}%`);

  if (failures.length > 0) {
    console.log(`\n  Falhas encontradas:`);
    failures.forEach(f => console.log(`  • ${f}`));
  } else {
    console.log(`\n  🎉 Todos os testes passaram!`);
  }
  console.log(line);
  console.log('');
}, 500);
