# 🦷 Dra. Caroline Mendes — Sistema de Gestão Odontológica

## VERSÃO COMPLETA — Todos os 10 Lotes + Identidade Visual

---

## 🎨 IDENTIDADE VISUAL

Este app usa a identidade visual da Dra. Caroline Mendes:
- **Logo**: `assets/logo.png` (fundo transparente)
- **Verde sage**: `#3B5E3F` (principal) / `#5C7A5E` (claro)
- **Dourado/Champagne**: `#B8963E` (destaque)
- **Creme/Bege**: `#FAF8F4` (fundo geral)

Essas cores estão centralizadas em `src/theme/index.ts` — para trocar a paleta no futuro, edite só esse arquivo.

---

## 🌐 ACESSO REMOTO — VERSÃO WEB (NOVO)

Além do iPad, agora você pode acessar o sistema de **qualquer computador, em qualquer lugar**, pelo navegador.

### Como publicar gratuitamente no Netlify

**Passo 1 — Gerar a versão web**
No terminal, dentro da pasta do projeto:
```
npm install
npx expo export --platform web
```
Isso cria uma pasta `dist/` com o site pronto.

**Passo 2 — Criar conta no Netlify**
1. Acesse https://app.netlify.com e crie uma conta gratuita (pode usar login do Google)
2. Clique em **"Add new site" → "Deploy manually"**
3. Arraste a pasta `dist` para a área indicada
4. Aguarde — em segundos seu site estará no ar com uma URL como `https://nome-aleatorio.netlify.app`

**Passo 3 — Configurar domínio próprio (opcional)**
1. Em Netlify: **Site settings → Domain management → Add custom domain**
2. Configure `app.draolinemendes.com.br` ou similar (requer domínio próprio)

### Deploy automático via GitHub (recomendado para atualizações)

1. Suba este projeto para um repositório no GitHub
2. No Netlify: **Add new site → Import an existing project → GitHub**
3. Selecione o repositório
4. O Netlify já detecta as configurações pelo arquivo `netlify.toml` incluído
5. A partir daí, toda vez que você atualizar o código no GitHub, o site atualiza automaticamente

### Importante sobre a versão web

- ✅ Funciona em qualquer navegador (Chrome, Safari, Edge) de qualquer computador
- ✅ Mesmo banco de dados do app do iPad — tudo sincronizado em tempo real
- ✅ Ideal para acessar relatórios e financeiro de casa ou em viagem
- ⚠️ Câmera e algumas funções nativas (Face ID, impressão direta) funcionam melhor no iPad
- ⚠️ Para uso diário no consultório, o iPad continua sendo a melhor experiência

---

## ✅ O QUE ESTÁ PRONTO (TODOS OS 10 LOTES)

- [x] Estrutura completa do projeto
- [x] Identidade visual aplicada (logo + paleta de cores)
- [x] Login com Face ID/Touch ID
- [x] Dashboard com resumo do dia
- [x] Cadastro completo de pacientes
- [x] Agenda visual + Google Calendar
- [x] Anamnese digital com assinatura
- [x] Prontuário + Odontograma interativo
- [x] Orçamentos + Tabela de preços
- [x] Receitas médicas + Atestados
- [x] Módulo financeiro completo
- [x] Estoque + Compras + Alertas
- [x] WhatsApp + Relatórios + Dentista Parceiro
- [x] **NOVO**: Versão web para acesso remoto

---

## 📦 COMO INSTALAR E RODAR (RESUMO)


### Passo 1 — Pré-requisitos
Instale na ordem:
1. **Node.js**: https://nodejs.org (clique em "LTS")
2. **VS Code**: https://code.visualstudio.com
3. **Expo Go** no iPad: busque na App Store

### Passo 2 — Copiar os arquivos
Coloque a pasta `DentalApp` em qualquer lugar do seu PC (ex: `C:\Users\SeuNome\DentalApp`)

### Passo 3 — Abrir o terminal
No VS Code: menu **Terminal → New Terminal**

### Passo 4 — Instalar dependências
Cole este comando e pressione Enter:
```
npm install
```
Aguarde — vai demorar 2 a 5 minutos na primeira vez.

### Passo 5 — Configurar o Supabase (banco de dados)

1. Acesse https://supabase.com e crie uma conta gratuita
2. Clique em **"New Project"** e preencha:
   - Nome: `dental-app`
   - Senha: (crie uma forte e anote)
   - Região: `South America (São Paulo)`
3. Aguarde o projeto criar (~2 minutos)
4. Vá em **Settings → API**
5. Copie:
   - **Project URL** (ex: https://abc123.supabase.co)
   - **anon public** key (chave longa)
6. Abra o arquivo `src/services/supabase.ts` e substitua:
   ```
   const SUPABASE_URL = 'https://SEU-PROJETO.supabase.co';  ← sua URL aqui
   const SUPABASE_ANON_KEY = 'SUA-CHAVE-ANON-AQUI';        ← sua chave aqui
   ```

### Passo 6 — Criar as tabelas no banco
1. No Supabase, clique em **SQL Editor → New Query**
2. Abra o arquivo `src/services/database.sql`
3. Copie TODO o conteúdo e cole no SQL Editor
4. Clique em **Run** (botão verde)
5. Deve aparecer "Success" — as tabelas foram criadas!

### Passo 7 — Criar o primeiro usuário
1. No Supabase, vá em **Authentication → Users → Add User**
2. Preencha seu e-mail e uma senha
3. Copie o **UUID** do usuário criado
4. Vá em **Table Editor → profiles → Insert Row** e preencha:
   - `id`: cole o UUID copiado
   - `email`: seu e-mail
   - `full_name`: Dra. [seu nome]
   - `role`: admin
   - `is_active`: true

### Passo 8 — Rodar o app
No terminal do VS Code:
```
npx expo start
```

Vai aparecer um **QR Code** no terminal.

### Passo 9 — Ver no iPad
1. Abra o app **Expo Go** no iPad
2. Toque em "Scan QR Code"
3. Aponte para o QR Code na tela do PC
4. O app vai abrir no iPad! 🎉

---

## 📁 ESTRUTURA DE ARQUIVOS

```
DentalApp/
├── App.tsx                          ← Ponto de entrada
├── app.json                         ← Configurações do Expo
├── package.json                     ← Dependências
├── babel.config.js                  ← Configuração build
├── tsconfig.json                    ← TypeScript
└── src/
    ├── theme/
    │   └── index.ts                 ← Cores, fontes, espaçamentos
    ├── services/
    │   ├── supabase.ts              ← ⚠️ Configure sua URL e chave aqui
    │   ├── authStore.ts             ← Estado de login
    │   └── database.sql             ← Script do banco (rodar no Supabase)
    └── screens/
        ├── auth/
        │   └── LoginScreen.tsx      ← Tela de login
        └── dashboard/
            └── DashboardScreen.tsx  ← Dashboard principal
```

---

## 🔜 PRÓXIMOS LOTES

| Lote | Módulos |
|------|---------|
| **Lote 2** | Cadastro de pacientes + busca + foto |
| **Lote 3** | Agenda completa + Google Calendar |
| **Lote 4** | Anamnese digital + assinatura |
| **Lote 5** | Prontuário + odontograma |
| **Lote 6** | Orçamentos + tabela de preços |
| **Lote 7** | Receitas médicas + impressão |
| **Lote 8** | Módulo financeiro completo |
| **Lote 9** | Estoque + compras |
| **Lote 10** | WhatsApp + relatórios + dentista parceiro |

---

## ❓ PROBLEMAS COMUNS

**"command not found: npm"**
→ Node.js não instalou corretamente. Reinstale em nodejs.org.

**Tela branca no iPad**
→ Aguarde 30 segundos. Na primeira vez demora mais.

**"Network error" ao fazer login**
→ Verifique a URL e chave no arquivo `supabase.ts`.

**QR Code não funciona**
→ Certifique que o PC e o iPad estão na mesma rede Wi-Fi.
