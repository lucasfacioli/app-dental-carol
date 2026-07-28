# 🦷 Guia de Instalação — Passo a Passo
## Dra. Caroline Mendes — Sistema de Gestão Odontológica

---

## ✅ O QUE VOCÊ JÁ FEZ
- [x] Instalou o Node.js
- [x] Instalou o VS Code
- [x] Rodou `npm install`

---

## 📋 PRÓXIMOS PASSOS

### PASSO 1 — Extrair o ZIP
Extraia a pasta `DentalApp` para onde preferir.
Sugestão: `C:\Users\lucas\Desktop\Aplicativo Carol`

---

### PASSO 2 — Instalar dependências
Abra o PowerShell **dentro da pasta do projeto** e rode:
```
npm install
```
Vai aparecer "31 vulnerabilities" — isso é **normal** e não afeta o funcionamento.

---

### PASSO 3 — Testar no navegador (versão web local)
```
npx expo start --web
```
Isso abre o app no Chrome automaticamente em `http://localhost:8081`
Para parar: pressione `Ctrl + C` no PowerShell.

---

### PASSO 4 — Gerar a versão web para publicar
```
npx expo export --platform web
```
Isso cria uma pasta `dist/` com o site completo pronto para o Netlify.

---

### PASSO 5 — Publicar no Netlify (acesso de qualquer PC)
1. Acesse https://app.netlify.com
2. Crie conta gratuita (pode usar Google)
3. Clique em **"Add new site" → "Deploy manually"**
4. Arraste a pasta `dist` (que foi criada no Passo 4) para a área indicada
5. Em segundos seu sistema estará online! URL exemplo: `https://caroline-mendes.netlify.app`

---

### PASSO 6 — Configurar o Supabase (banco de dados)
1. Acesse https://supabase.com e crie conta gratuita
2. Clique em **"New project"** — escolha um nome e senha
3. Vá em **SQL Editor** (menu lateral)
4. Copie todo o conteúdo do arquivo `src/services/database.sql`
5. Cole no editor e clique em **"Run"**
6. Vá em **Settings → API** e copie:
   - `Project URL` → colar em `src/services/supabase.ts` onde diz `SUA_URL_AQUI`
   - `anon public key` → colar onde diz `SUA_CHAVE_AQUI`

---

### PASSO 7 — Testar no iPad com Expo Go
1. Instale o app **Expo Go** na App Store do iPad
2. No PowerShell rode:
   ```
   npx expo start
   ```
3. Escaneie o QR code com a câmera do iPad
4. O app abre no iPad!

---

## 🔄 COMO ATUALIZAR O SISTEMA NO FUTURO

Toda vez que receber um arquivo atualizado:

**Para atualizar a versão web (Netlify):**
```
npx expo export --platform web
```
Depois arraste a pasta `dist` no Netlify novamente.

**Para atualizar o app no iPad:**
```
npx expo start
```
Escaneie o QR code com o iPad.

---

## ❓ DÚVIDAS FREQUENTES

**"npm install rodou mas apareceu vulnerabilities"**
→ Normal. São avisos de pacotes de desenvolvimento, não afetam o app.

**"O app abre mas não conecta ao banco"**
→ Verifique se preencheu a URL e a chave do Supabase no arquivo `supabase.ts`.

**"O QR code não funciona no iPad"**
→ O iPad e o PC precisam estar na mesma rede Wi-Fi.

**"Deu erro no expo export"**
→ Certifique-se de estar dentro da pasta correta no PowerShell.
   Para verificar: `pwd` deve mostrar o caminho da pasta do projeto.

