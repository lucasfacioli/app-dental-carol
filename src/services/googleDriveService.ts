// src/services/googleDriveService.ts
// Google Drive como storage de imagens e PDFs
// Estrutura organizada por paciente, tipo de arquivo e data

// ============================================================
// ESTRUTURA DE PASTAS NO GOOGLE DRIVE
// ============================================================
//
// 📁 Dra. Caroline Mendes — Odontologia          ← pasta raiz
// ├── 📁 Pacientes
// │   └── 📁 SOBRENOME, Nome (P001)              ← uma pasta por paciente
// │       ├── 📁 Fotos                           ← foto de perfil
// │       ├── 📁 Raio-X                          ← periapicais
// │       ├── 📁 Panoramica                      ← panorâmicas e tomografias
// │       ├── 📁 Fotos Clinicas                  ← antes/depois
// │       ├── 📁 Anamnese                        ← PDFs de anamnese assinada
// │       ├── 📁 Orcamentos                      ← PDFs de orçamentos aprovados
// │       ├── 📁 Receitas                        ← PDFs de receitas emitidas
// │       └── 📁 Documentos                      ← outros documentos
// ├── 📁 Relatorios
// │   ├── 📁 2025
// │   └── 📁 2026
// ├── 📁 Financeiro
// │   ├── 📁 2025
// │   └── 📁 2026
// └── 📁 Clinica
//     ├── logo.png
//     └── documentos institucionais
//
// ============================================================

import * as FileSystem from 'expo-file-system';
import { format } from 'date-fns';

// ========================
// CONFIGURAÇÃO
// ========================

// ⚠️ PREENCHA APÓS CONFIGURAR O GOOGLE CLOUD (instruções no README)
export const GOOGLE_DRIVE_CONFIG = {
  CLIENT_ID: '578574764012-bq7cnvvevbrpfb7uqnmee6r6nd7bgqrr.apps.googleusercontent.com',
  // Scopes necessários
  SCOPES: [
    'https://www.googleapis.com/auth/drive.file',    // Criar/editar arquivos criados pelo app
    'https://www.googleapis.com/auth/drive.metadata', // Ler metadados
  ],
  // Nome da pasta raiz no Drive
  ROOT_FOLDER_NAME: 'Dra. Caroline Mendes — Odontologia',
};

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD = 'https://www.googleapis.com/upload/drive/v3';

// ========================
// TIPOS
// ========================

export type DriveFileType =
  | 'foto_perfil'
  | 'raio_x'
  | 'panoramica'
  | 'foto_clinica'
  | 'anamnese'
  | 'orcamento'
  | 'receita'
  | 'documento'
  | 'relatorio'
  | 'financeiro';

export interface DriveFile {
  id: string;
  name: string;
  webViewLink: string;     // Link para visualizar no browser
  webContentLink?: string; // Link direto de download
  thumbnailLink?: string;  // Miniatura (para imagens)
  mimeType: string;
  size?: string;
  createdTime: string;
  parents?: string[];
}

export interface DriveUploadResult {
  fileId: string;
  fileName: string;
  webViewLink: string;
  thumbnailLink?: string;
  folderPath: string;
}

// ========================
// CACHE DE IDs DE PASTAS
// Evita criar pastas duplicadas e reduz chamadas à API
// ========================

const folderCache: Record<string, string> = {};

// ========================
// AUTENTICAÇÃO
// ========================

let _accessToken: string | null = null;

export function setDriveAccessToken(token: string): void {
  _accessToken = token;
}

export function getDriveAccessToken(): string | null {
  return _accessToken;
}

function authHeader(): HeadersInit {
  if (!_accessToken) throw new Error('Google Drive não autenticado. Faça login com o Google primeiro.');
  return { Authorization: `Bearer ${_accessToken}` };
}

// ========================
// OPERAÇÕES DE PASTA
// ========================

async function findFolder(name: string, parentId?: string): Promise<string | null> {
  const cacheKey = `${parentId || 'root'}::${name}`;
  if (folderCache[cacheKey]) return folderCache[cacheKey];

  const query = parentId
    ? `name='${name}' and '${parentId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`
    : `name='${name}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;

  const res = await fetch(
    `${DRIVE_API}/files?q=${encodeURIComponent(query)}&fields=files(id,name)`,
    { headers: authHeader() }
  );
  const data = await res.json();

  if (data.files?.length > 0) {
    const id = data.files[0].id;
    folderCache[cacheKey] = id;
    return id;
  }
  return null;
}

async function createFolder(name: string, parentId?: string): Promise<string> {
  const body: any = {
    name,
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentId) body.parents = [parentId];

  const res = await fetch(`${DRIVE_API}/files`, {
    method: 'POST',
    headers: { ...authHeader(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (data.id) {
    const cacheKey = `${parentId || 'root'}::${name}`;
    folderCache[cacheKey] = data.id;
  }
  return data.id;
}

async function getOrCreateFolder(name: string, parentId?: string): Promise<string> {
  const existing = await findFolder(name, parentId);
  if (existing) return existing;
  return createFolder(name, parentId);
}

// ========================
// ESTRUTURA DE PASTAS
// Retorna (ou cria) o ID da pasta correta para cada tipo de arquivo
// ========================

export async function ensureRootFolder(): Promise<string> {
  return getOrCreateFolder(GOOGLE_DRIVE_CONFIG.ROOT_FOLDER_NAME);
}

export async function ensurePatientsFolder(): Promise<string> {
  const root = await ensureRootFolder();
  return getOrCreateFolder('Pacientes', root);
}

export async function ensurePatientFolder(
  patientName: string,
  patientCode: string // ex: P001 — o ID curto do paciente
): Promise<string> {
  const patientsFolder = await ensurePatientsFolder();
  // Formato: SOBRENOME, Nome (P001)
  const parts = patientName.trim().split(' ');
  const lastName = parts[parts.length - 1].toUpperCase();
  const firstName = parts.slice(0, -1).join(' ');
  const folderName = `${lastName}, ${firstName} (${patientCode})`;
  return getOrCreateFolder(folderName, patientsFolder);
}

export async function ensurePatientSubfolder(
  patientName: string,
  patientCode: string,
  subfolderName: string
): Promise<string> {
  const patientFolder = await ensurePatientFolder(patientName, patientCode);
  return getOrCreateFolder(subfolderName, patientFolder);
}

// Mapa: tipo de arquivo → nome da subpasta
const FILE_TYPE_FOLDERS: Record<DriveFileType, string> = {
  foto_perfil:  'Fotos',
  raio_x:       'Raio-X',
  panoramica:   'Panoramica',
  foto_clinica: 'Fotos Clinicas',
  anamnese:     'Anamnese',
  orcamento:    'Orcamentos',
  receita:      'Receitas',
  documento:    'Documentos',
  relatorio:    'Relatorios',
  financeiro:   'Financeiro',
};

// Mapa: tipo de arquivo → descrição legível
const FILE_TYPE_LABELS: Record<DriveFileType, string> = {
  foto_perfil:  'Foto de Perfil',
  raio_x:       'Raio-X',
  panoramica:   'Panorâmica',
  foto_clinica: 'Foto Clínica',
  anamnese:     'Anamnese',
  orcamento:    'Orçamento',
  receita:      'Receita',
  documento:    'Documento',
  relatorio:    'Relatório',
  financeiro:   'Financeiro',
};

async function ensureYearFolder(parentType: 'relatorio' | 'financeiro'): Promise<string> {
  const root = await ensureRootFolder();
  const yearFolderName = parentType === 'relatorio' ? 'Relatorios' : 'Financeiro';
  const typeFolder = await getOrCreateFolder(yearFolderName, root);
  const year = format(new Date(), 'yyyy');
  return getOrCreateFolder(year, typeFolder);
}

async function getTargetFolder(
  fileType: DriveFileType,
  patientName?: string,
  patientCode?: string
): Promise<string> {
  if (fileType === 'relatorio') return ensureYearFolder('relatorio');
  if (fileType === 'financeiro') return ensureYearFolder('financeiro');

  if (!patientName || !patientCode) {
    throw new Error('Nome e código do paciente são obrigatórios para este tipo de arquivo.');
  }
  return ensurePatientSubfolder(patientName, patientCode, FILE_TYPE_FOLDERS[fileType]);
}

// ========================
// GERAÇÃO DE NOME DE ARQUIVO
// Padronizado e com data para fácil identificação
// ========================

export function generateFileName(
  fileType: DriveFileType,
  originalUri: string,
  patientName?: string,
  toothNumber?: number,
  notes?: string
): string {
  const date = format(new Date(), 'yyyy-MM-dd');
  const ext = originalUri.split('.').pop()?.toLowerCase() || 'jpg';
  const safeName = patientName
    ? patientName.split(' ').slice(-1)[0].toUpperCase() // Sobrenome
    : '';
  const tooth = toothNumber ? `_dente${toothNumber}` : '';
  const label = FILE_TYPE_LABELS[fileType].replace(/\s+/g, '_');

  switch (fileType) {
    case 'foto_perfil':   return `foto_perfil_${date}.${ext}`;
    case 'raio_x':        return `raio-x_periapical${tooth}_${date}.${ext}`;
    case 'panoramica':    return `panoramica${tooth}_${date}.${ext}`;
    case 'foto_clinica':  return `foto_clinica${notes ? '_' + notes.replace(/\s/g, '_') : ''}_${date}.${ext}`;
    case 'anamnese':      return `anamnese_assinada_${date}.pdf`;
    case 'orcamento':     return `orcamento_aprovado_${date}.pdf`;
    case 'receita':       return `receita_${notes || 'medica'}_${date}.pdf`;
    case 'relatorio':     return `relatorio_${notes || label}_${date}.pdf`;
    case 'financeiro':    return `financeiro_${notes || label}_${date}.pdf`;
    default:              return `documento_${date}.${ext}`;
  }
}

// ========================
// UPLOAD DE ARQUIVO
// ========================

export async function uploadToDrive(params: {
  localUri: string;           // URI local do arquivo (câmera ou PDF gerado)
  fileType: DriveFileType;
  mimeType?: string;
  patientName?: string;
  patientCode?: string;
  toothNumber?: number;
  notes?: string;
  customFileName?: string;
}): Promise<DriveUploadResult> {
  const {
    localUri, fileType, patientName, patientCode,
    toothNumber, notes, customFileName,
  } = params;

  // Determinar mime type
  const ext = localUri.split('.').pop()?.toLowerCase() || 'jpg';
  const mimeType = params.mimeType || (
    ext === 'pdf' ? 'application/pdf' :
    ext === 'png' ? 'image/png' : 'image/jpeg'
  );

  // Ler arquivo como base64
  const base64 = await FileSystem.readAsStringAsync(localUri, {
    encoding: FileSystem.EncodingType.Base64,
  });

  // Nome do arquivo
  const fileName = customFileName || generateFileName(
    fileType, localUri, patientName, toothNumber, notes
  );

  // Pasta de destino
  const folderId = await getTargetFolder(fileType, patientName, patientCode);

  // Metadata do arquivo
  const metadata = {
    name: fileName,
    parents: [folderId],
    description: `${FILE_TYPE_LABELS[fileType]} - ${patientName || ''} - ${format(new Date(), 'dd/MM/yyyy HH:mm')}`,
  };

  // Upload multipart (metadata + conteúdo em uma única requisição)
  const boundary = 'dental_drive_boundary';
  const multipartBody = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    `Content-Type: ${mimeType}`,
    'Content-Transfer-Encoding: base64',
    '',
    base64,
    `--${boundary}--`,
  ].join('\r\n');

  const res = await fetch(
    `${DRIVE_UPLOAD}/files?uploadType=multipart&fields=id,name,webViewLink,webContentLink,thumbnailLink,mimeType,size`,
    {
      method: 'POST',
      headers: {
        ...authHeader(),
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );

  if (!res.ok) {
    const err = await res.json();
    throw new Error(`Erro no upload para o Drive: ${err.error?.message || res.status}`);
  }

  const file: DriveFile = await res.json();

  // Montar caminho legível para o usuário
  const folderPath = buildFolderPath(fileType, patientName, patientCode);

  return {
    fileId: file.id,
    fileName: file.name,
    webViewLink: file.webViewLink,
    thumbnailLink: file.thumbnailLink,
    folderPath,
  };
}

function buildFolderPath(
  fileType: DriveFileType,
  patientName?: string,
  patientCode?: string
): string {
  const root = GOOGLE_DRIVE_CONFIG.ROOT_FOLDER_NAME;
  if (fileType === 'relatorio') return `${root}/Relatorios/${format(new Date(), 'yyyy')}`;
  if (fileType === 'financeiro') return `${root}/Financeiro/${format(new Date(), 'yyyy')}`;
  const subFolder = FILE_TYPE_FOLDERS[fileType];
  if (patientName && patientCode) {
    const parts = patientName.trim().split(' ');
    const folderName = `${parts[parts.length - 1].toUpperCase()}, ${parts.slice(0, -1).join(' ')} (${patientCode})`;
    return `${root}/Pacientes/${folderName}/${subFolder}`;
  }
  return `${root}/${subFolder}`;
}

// ========================
// LISTAR ARQUIVOS DE UM PACIENTE
// ========================

export async function listPatientFiles(
  patientName: string,
  patientCode: string,
  fileType?: DriveFileType
): Promise<DriveFile[]> {
  const patientFolder = await ensurePatientFolder(patientName, patientCode);

  let folderId = patientFolder;
  if (fileType) {
    const subFolder = await findFolder(FILE_TYPE_FOLDERS[fileType], patientFolder);
    if (!subFolder) return [];
    folderId = subFolder;
  }

  const query = `'${folderId}' in parents and trashed=false`;
  const res = await fetch(
    `${DRIVE_API}/files?q=${encodeURIComponent(query)}&fields=files(id,name,webViewLink,webContentLink,thumbnailLink,mimeType,size,createdTime)&orderBy=createdTime desc`,
    { headers: authHeader() }
  );
  const data = await res.json();
  return (data.files || []) as DriveFile[];
}

// ========================
// EXCLUIR ARQUIVO
// ========================

export async function deleteFromDrive(fileId: string): Promise<void> {
  await fetch(`${DRIVE_API}/files/${fileId}`, {
    method: 'DELETE',
    headers: authHeader(),
  });
}

// ========================
// OBTER LINK TEMPORÁRIO (para visualização inline)
// ========================

export async function getDriveFileInfo(fileId: string): Promise<DriveFile | null> {
  try {
    const res = await fetch(
      `${DRIVE_API}/files/${fileId}?fields=id,name,webViewLink,webContentLink,thumbnailLink,mimeType,size,createdTime`,
      { headers: authHeader() }
    );
    return await res.json();
  } catch {
    return null;
  }
}

// ========================
// ESTATÍSTICAS DO DRIVE
// ========================

export async function getDriveStats(): Promise<{
  used: string;
  total: string;
  percentUsed: number;
}> {
  try {
    const res = await fetch(`${DRIVE_API}/about?fields=storageQuota`, {
      headers: authHeader(),
    });
    const data = await res.json();
    const quota = data.storageQuota;
    const used = parseInt(quota.usage || '0');
    const total = parseInt(quota.limit || '536870912000'); // 500 GB em bytes
    return {
      used: formatBytes(used),
      total: formatBytes(total),
      percentUsed: Math.round((used / total) * 100),
    };
  } catch {
    return { used: '—', total: '500 GB', percentUsed: 0 };
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
