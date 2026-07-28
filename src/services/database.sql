-- ============================================================
-- SCRIPT SQL — DENTAL APP
-- Cole este script no Supabase SQL Editor para criar as tabelas
-- Supabase → seu projeto → SQL Editor → New Query → Cole e Execute
-- ============================================================

-- Habilitar extensão de UUID
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- TABELA: profiles (usuários do sistema)
-- ============================================================
CREATE TABLE IF NOT EXISTS profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'receptionist'
    CHECK (role IN ('admin','dentist','partner_dentist','receptionist','assistant')),
  cro TEXT,
  specialty TEXT,
  phone TEXT,
  avatar_url TEXT,
  revenue_split DECIMAL(5,2) DEFAULT 50.00,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- TABELA: patients (pacientes)
-- ============================================================
CREATE TABLE IF NOT EXISTS patients (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  full_name TEXT NOT NULL,
  cpf TEXT UNIQUE,
  rg TEXT,
  birth_date DATE,
  gender TEXT CHECK (gender IN ('M','F','other')),
  marital_status TEXT,
  occupation TEXT,
  phone TEXT NOT NULL,
  whatsapp TEXT,
  email TEXT,
  photo_url TEXT,
  zip_code TEXT,
  street TEXT,
  number TEXT,
  complement TEXT,
  neighborhood TEXT,
  city TEXT,
  state TEXT,
  how_found_us TEXT,
  insurance_name TEXT,
  insurance_card TEXT,
  insurance_expiry DATE,
  guardian_name TEXT,
  guardian_cpf TEXT,
  guardian_phone TEXT,
  guardian_relationship TEXT,
  alerts TEXT,
  notes TEXT,
  is_active BOOLEAN DEFAULT true,
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- TABELA: anamnesis (fichas de anamnese)
-- ============================================================
CREATE TABLE IF NOT EXISTS anamnesis (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  patient_id UUID REFERENCES patients(id) ON DELETE CASCADE NOT NULL,
  dentist_id UUID REFERENCES profiles(id) NOT NULL,
  answers JSONB NOT NULL DEFAULT '{}',
  signature_url TEXT,
  signed_at TIMESTAMPTZ,
  patient_ip TEXT,
  device_info TEXT,
  is_current BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- TABELA: price_table (tabela de preços / procedimentos)
-- ============================================================
CREATE TABLE IF NOT EXISTS price_table (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  code TEXT,
  name TEXT NOT NULL,
  description TEXT,
  price DECIMAL(10,2) NOT NULL DEFAULT 0,
  duration_minutes INTEGER NOT NULL DEFAULT 60,
  category TEXT,
  table_type TEXT NOT NULL DEFAULT 'private'
    CHECK (table_type IN ('private','insurance_a','insurance_b')),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Procedimentos padrão iniciais
INSERT INTO price_table (name, category, price, duration_minutes) VALUES
  ('Consulta / Avaliação', 'Geral', 150.00, 30),
  ('Limpeza (Profilaxia)', 'Preventivo', 200.00, 45),
  ('Restauração Simples (Resina)', 'Restaurações', 350.00, 60),
  ('Restauração Composta (2+ faces)', 'Restaurações', 450.00, 90),
  ('Extração Simples', 'Cirurgia', 300.00, 45),
  ('Extração de Siso', 'Cirurgia', 650.00, 90),
  ('Tratamento de Canal (1 raiz)', 'Endodontia', 800.00, 90),
  ('Tratamento de Canal (2 raízes)', 'Endodontia', 1000.00, 120),
  ('Clareamento (Laser)', 'Estética', 1200.00, 90),
  ('Clareamento Caseiro (kit)', 'Estética', 600.00, 30),
  ('Faceta de Porcelana', 'Estética', 1800.00, 120),
  ('Implante (cirurgia)', 'Implantodontia', 3500.00, 120),
  ('Coroa sobre Implante', 'Implantodontia', 2000.00, 60),
  ('Prótese Total (superior ou inferior)', 'Prótese', 1800.00, 60),
  ('Placa de Bruxismo', 'Outros', 800.00, 60),
  ('Radiografia Periapical', 'Radiologia', 60.00, 10),
  ('Radiografia Panorâmica', 'Radiologia', 200.00, 15);

-- ============================================================
-- TABELA: appointments (agenda / consultas)
-- ============================================================
CREATE TABLE IF NOT EXISTS appointments (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  patient_id UUID REFERENCES patients(id) ON DELETE SET NULL,
  dentist_id UUID REFERENCES profiles(id) NOT NULL,
  procedure_id UUID REFERENCES price_table(id),
  procedure_name TEXT,
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled'
    CHECK (status IN ('scheduled','confirmed','in_progress','done','missed','cancelled')),
  notes TEXT,
  google_event_id TEXT,
  reminder_sent_48h BOOLEAN DEFAULT false,
  reminder_sent_24h BOOLEAN DEFAULT false,
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- TABELA: budgets (orçamentos)
-- ============================================================
CREATE TABLE IF NOT EXISTS budgets (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  patient_id UUID REFERENCES patients(id) ON DELETE CASCADE NOT NULL,
  dentist_id UUID REFERENCES profiles(id) NOT NULL,
  items JSONB NOT NULL DEFAULT '[]',
  subtotal DECIMAL(10,2) NOT NULL DEFAULT 0,
  discount DECIMAL(10,2) NOT NULL DEFAULT 0,
  total DECIMAL(10,2) NOT NULL DEFAULT 0,
  payment_method TEXT,
  installments INTEGER DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','approved','partial','rejected','expired')),
  valid_until DATE NOT NULL,
  signature_url TEXT,
  signed_at TIMESTAMPTZ,
  notes TEXT,
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- TABELA: clinical_records (prontuário / evolução clínica)
-- ============================================================
CREATE TABLE IF NOT EXISTS clinical_records (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  patient_id UUID REFERENCES patients(id) ON DELETE CASCADE NOT NULL,
  appointment_id UUID REFERENCES appointments(id),
  dentist_id UUID REFERENCES profiles(id) NOT NULL,
  procedures JSONB DEFAULT '[]',
  odontogram JSONB DEFAULT '{}',
  notes TEXT,
  next_steps TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- TABELA: patient_files (imagens e arquivos do paciente)
-- Armazenamento: Google Drive (imagens/PDFs) + Supabase (metadados/links)
-- ============================================================
CREATE TABLE IF NOT EXISTS patient_files (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  patient_id UUID REFERENCES patients(id) ON DELETE CASCADE NOT NULL,
  file_url TEXT,                -- URL local ou legada (Supabase Storage)
  file_name TEXT NOT NULL,
  file_type TEXT NOT NULL CHECK (file_type IN ('xray','panoramic','photo','document','anamnesis','budget','prescription')),
  mime_type TEXT,
  file_size INTEGER,
  notes TEXT,
  uploaded_by UUID REFERENCES profiles(id),
  -- ── Colunas Google Drive ──
  drive_file_id TEXT,           -- ID único do arquivo no Google Drive
  drive_url TEXT,               -- Link de visualização (webViewLink)
  drive_thumbnail TEXT,         -- URL da miniatura (para imagens)
  drive_folder TEXT,            -- Caminho da pasta (para exibição)
  -- ────────────────────────
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Índices para busca rápida
CREATE INDEX IF NOT EXISTS idx_patient_files_patient ON patient_files(patient_id);
CREATE INDEX IF NOT EXISTS idx_patient_files_type ON patient_files(file_type);
CREATE INDEX IF NOT EXISTS idx_patient_files_drive ON patient_files(drive_file_id) WHERE drive_file_id IS NOT NULL;

-- ============================================================
-- MIGRAÇÃO: se já tem a tabela sem as colunas do Drive, rode:
-- ALTER TABLE patient_files ADD COLUMN IF NOT EXISTS drive_file_id TEXT;
-- ALTER TABLE patient_files ADD COLUMN IF NOT EXISTS drive_url TEXT;
-- ALTER TABLE patient_files ADD COLUMN IF NOT EXISTS drive_thumbnail TEXT;
-- ALTER TABLE patient_files ADD COLUMN IF NOT EXISTS drive_folder TEXT;
-- ============================================================

-- ============================================================
-- TABELA: prescriptions (receitas médicas)
-- ============================================================
CREATE TABLE IF NOT EXISTS prescriptions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  patient_id UUID REFERENCES patients(id) ON DELETE CASCADE NOT NULL,
  dentist_id UUID REFERENCES profiles(id) NOT NULL,
  appointment_id UUID REFERENCES appointments(id),
  type TEXT NOT NULL DEFAULT 'simple'
    CHECK (type IN ('simple','controlled_blue','controlled_yellow','certificate','declaration')),
  medications JSONB DEFAULT '[]',
  instructions TEXT,
  pdf_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- TABELA: financial_receivables (contas a receber)
-- ============================================================
CREATE TABLE IF NOT EXISTS financial_receivables (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  patient_id UUID REFERENCES patients(id) ON DELETE SET NULL,
  budget_id UUID REFERENCES budgets(id),
  dentist_id UUID REFERENCES profiles(id),
  description TEXT NOT NULL,
  total_amount DECIMAL(10,2) NOT NULL,
  paid_amount DECIMAL(10,2) DEFAULT 0,
  payment_method TEXT,
  installments INTEGER DEFAULT 1,
  due_date DATE,
  paid_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','partial','paid','overdue','cancelled')),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- TABELA: financial_payables (contas a pagar)
-- ============================================================
CREATE TABLE IF NOT EXISTS financial_payables (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  supplier TEXT,
  amount DECIMAL(10,2) NOT NULL,
  due_date DATE NOT NULL,
  paid_at TIMESTAMPTZ,
  is_recurring BOOLEAN DEFAULT false,
  recurrence_day INTEGER,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','paid','overdue','cancelled')),
  notes TEXT,
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- TABELA: inventory (estoque)
-- ============================================================
CREATE TABLE IF NOT EXISTS inventory (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name TEXT NOT NULL,
  brand TEXT,
  reference TEXT,
  category TEXT,
  unit TEXT DEFAULT 'un',
  quantity DECIMAL(10,2) NOT NULL DEFAULT 0,
  min_quantity DECIMAL(10,2) NOT NULL DEFAULT 1,
  location TEXT,
  expiry_date DATE,
  preferred_supplier TEXT,
  notes TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- TABELA: partner_dentist_sessions (sessões do dentista parceiro)
-- ============================================================
CREATE TABLE IF NOT EXISTS partner_sessions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  partner_id UUID REFERENCES profiles(id) NOT NULL,
  session_date DATE NOT NULL,
  total_revenue DECIMAL(10,2) DEFAULT 0,
  partner_split_percent DECIMAL(5,2) NOT NULL,
  partner_amount DECIMAL(10,2) DEFAULT 0,
  clinic_amount DECIMAL(10,2) DEFAULT 0,
  paid_to_partner BOOLEAN DEFAULT false,
  paid_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- ROW LEVEL SECURITY (RLS) — segurança por usuário
-- ============================================================
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinical_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE patient_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE prescriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE financial_receivables ENABLE ROW LEVEL SECURITY;
ALTER TABLE financial_payables ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE anamnesis ENABLE ROW LEVEL SECURITY;
ALTER TABLE price_table ENABLE ROW LEVEL SECURITY;
ALTER TABLE partner_sessions ENABLE ROW LEVEL SECURITY;

-- Política básica: usuários autenticados veem os dados da clínica
CREATE POLICY "Authenticated users can view patients"
  ON patients FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated users can insert patients"
  ON patients FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Authenticated users can update patients"
  ON patients FOR UPDATE TO authenticated USING (true);

CREATE POLICY "Authenticated users can view appointments"
  ON appointments FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated users can manage appointments"
  ON appointments FOR ALL TO authenticated USING (true);

CREATE POLICY "Authenticated users can view price table"
  ON price_table FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated users can manage price table"
  ON price_table FOR ALL TO authenticated USING (true);

CREATE POLICY "Authenticated users can manage budgets"
  ON budgets FOR ALL TO authenticated USING (true);

CREATE POLICY "Authenticated users can manage clinical records"
  ON clinical_records FOR ALL TO authenticated USING (true);

CREATE POLICY "Authenticated users can manage files"
  ON patient_files FOR ALL TO authenticated USING (true);

CREATE POLICY "Authenticated users can manage prescriptions"
  ON prescriptions FOR ALL TO authenticated USING (true);

CREATE POLICY "Authenticated users can manage receivables"
  ON financial_receivables FOR ALL TO authenticated USING (true);

CREATE POLICY "Authenticated users can manage payables"
  ON financial_payables FOR ALL TO authenticated USING (true);

CREATE POLICY "Authenticated users can manage inventory"
  ON inventory FOR ALL TO authenticated USING (true);

CREATE POLICY "Authenticated users can manage anamnesis"
  ON anamnesis FOR ALL TO authenticated USING (true);

CREATE POLICY "Authenticated users can view profiles"
  ON profiles FOR SELECT TO authenticated USING (true);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE TO authenticated USING (auth.uid() = id);

CREATE POLICY "Authenticated users can manage partner sessions"
  ON partner_sessions FOR ALL TO authenticated USING (true);

-- ============================================================
-- STORAGE BUCKETS (para imagens e arquivos)
-- ============================================================
-- Execute também no SQL Editor:
INSERT INTO storage.buckets (id, name, public)
VALUES 
  ('patient-photos', 'patient-photos', false),
  ('xrays', 'xrays', false),
  ('anamnesis-signed', 'anamnesis-signed', false),
  ('prescriptions', 'prescriptions', false),
  ('budgets-signed', 'budgets-signed', false)
ON CONFLICT (id) DO NOTHING;

-- Políticas de storage
CREATE POLICY "Authenticated can upload patient photos"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'patient-photos');

CREATE POLICY "Authenticated can view patient photos"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id IN ('patient-photos','xrays','anamnesis-signed','prescriptions','budgets-signed'));

-- ============================================================
-- FIM DO SCRIPT
-- ============================================================
