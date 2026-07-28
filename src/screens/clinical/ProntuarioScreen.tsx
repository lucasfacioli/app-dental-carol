// src/screens/clinical/ProntuarioScreen.tsx
// Prontuário completo do paciente — histórico, odontograma, imagens e arquivos

import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  Image, Alert, ActivityIndicator, FlatList, Dimensions,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  getClinicalRecords, getPatientFiles, uploadPatientFile,
  deletePatientFile, getLatestOdontogram,
  generateClinicalReportPDF, printClinicalReport, shareClinicalReport,
  ClinicalRecord, PatientFile, Odontogram,
} from '../../services/clinicalService';
import { getPatientById } from '../../services/patientService';
import { useAuthStore } from '../../services/authStore';
import OdontogramComponent from '../../components/Odontogram';
import { Colors, Typography, Spacing, Radius, Shadows } from '../../theme';
import { ScreenHeader, Card, Button, Badge } from '../../components/UI';
import { Patient } from '../../services/supabase';

const { width } = Dimensions.get('window');
const FILE_THUMB = (width - Spacing.base * 2 - Spacing.sm * 2) / 3;

const TABS = ['Evolução', 'Odontograma', 'Imagens', 'Documentos'];

const FILE_TYPE_CONFIG = {
  xray:         { label: 'Raio-X',       icon: '🩻', color: Colors.primary },
  panoramic:    { label: 'Panorâmica',   icon: '🦷', color: Colors.accent },
  photo:        { label: 'Foto Clínica', icon: '📸', color: Colors.success },
  document:     { label: 'Documento',    icon: '📄', color: Colors.textSecondary },
  anamnesis:    { label: 'Anamnese',     icon: '📋', color: Colors.warning },
  budget:       { label: 'Orçamento',    icon: '💰', color: Colors.success },
  prescription: { label: 'Receita',      icon: '💊', color: Colors.danger },
};

// ========================
// CARD DE EVOLUÇÃO
// ========================
function RecordCard({ record }: { record: ClinicalRecord }) {
  const [expanded, setExpanded] = useState(false);
  const date = format(new Date(record.created_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR });

  return (
    <TouchableOpacity
      style={styles.recordCard}
      onPress={() => setExpanded(!expanded)}
      activeOpacity={0.85}
    >
      <View style={styles.recordCardHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.recordDate}>{date}</Text>
          <Text style={styles.recordDentist}>
            👨‍⚕️ {record.dentist?.full_name || 'Dentista'}
          </Text>
          {record.procedures?.length > 0 && (
            <Text style={styles.recordProcs}>
              {record.procedures.map(p => p.procedure_name).join(' · ')}
            </Text>
          )}
        </View>
        <Text style={styles.expandIcon}>{expanded ? '▲' : '▼'}</Text>
      </View>

      {expanded && (
        <View style={styles.recordCardBody}>
          {record.procedures?.length > 0 && (
            <View style={styles.recordProcsList}>
              {record.procedures.map((p, i) => (
                <View key={i} style={styles.recordProcItem}>
                  <View style={styles.recordProcDot} />
                  <Text style={styles.recordProcName}>
                    {p.procedure_name}
                    {p.tooth_number ? ` — Dente ${p.tooth_number}` : ''}
                  </Text>
                </View>
              ))}
            </View>
          )}
          {record.notes && (
            <View style={styles.recordNotes}>
              <Text style={styles.recordNotesLabel}>Evolução:</Text>
              <Text style={styles.recordNotesText}>{record.notes}</Text>
            </View>
          )}
          {record.next_steps && (
            <View style={styles.recordNextSteps}>
              <Text style={styles.recordNextLabel}>➡️ Próximos passos:</Text>
              <Text style={styles.recordNextText}>{record.next_steps}</Text>
            </View>
          )}
        </View>
      )}
    </TouchableOpacity>
  );
}

// ========================
// GALERIA DE ARQUIVOS
// ========================
function FileGallery({
  files,
  onAdd,
  onDelete,
  filter,
}: {
  files: PatientFile[];
  onAdd: (type: PatientFile['file_type']) => void;
  onDelete: (id: string) => void;
  filter?: PatientFile['file_type'];
}) {
  const [selectedFile, setSelectedFile] = useState<PatientFile | null>(null);
  const filtered = filter ? files.filter(f => f.file_type === filter) : files;

  return (
    <View>
      {/* Botões de adicionar */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.addFileRow}>
        {(['xray', 'panoramic', 'photo', 'document'] as const).map(type => {
          const cfg = FILE_TYPE_CONFIG[type];
          return (
            <TouchableOpacity
              key={type}
              style={[styles.addFileBtn, { borderColor: cfg.color }]}
              onPress={() => onAdd(type)}
            >
              <Text style={styles.addFileBtnIcon}>{cfg.icon}</Text>
              <Text style={[styles.addFileBtnText, { color: cfg.color }]}>+ {cfg.label}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Grade de arquivos */}
      {filtered.length === 0 ? (
        <View style={styles.emptyFiles}>
          <Text style={styles.emptyFilesIcon}>📁</Text>
          <Text style={styles.emptyFilesText}>Nenhum arquivo encontrado</Text>
        </View>
      ) : (
        <View style={styles.filesGrid}>
          {filtered.map(file => {
            const cfg = FILE_TYPE_CONFIG[file.file_type] || FILE_TYPE_CONFIG.document;
            const isImage = ['xray', 'panoramic', 'photo'].includes(file.file_type);
            return (
              <TouchableOpacity
                key={file.id}
                style={[styles.fileThumb, { width: FILE_THUMB, height: FILE_THUMB }]}
                onPress={() => setSelectedFile(file)}
                onLongPress={() => {
                  Alert.alert('Excluir arquivo', `Deseja excluir "${file.file_name}"?`, [
                    { text: 'Cancelar', style: 'cancel' },
                    { text: 'Excluir', style: 'destructive', onPress: () => onDelete(file.id) },
                  ]);
                }}
              >
                {isImage ? (
                  <Image source={{ uri: file.file_url }} style={styles.fileThumbImage} />
                ) : (
                  <View style={[styles.fileThumbDoc, { backgroundColor: cfg.color + '20' }]}>
                    <Text style={styles.fileThumbDocIcon}>{cfg.icon}</Text>
                  </View>
                )}
                <View style={styles.fileThumbOverlay}>
                  <Text style={styles.fileThumbLabel} numberOfLines={1}>{file.file_name}</Text>
                  <Text style={styles.fileThumbDate}>
                    {format(new Date(file.created_at), 'dd/MM/yy')}
                  </Text>
                </View>
                <View style={[styles.fileTypeBadge, { backgroundColor: cfg.color }]}>
                  <Text style={styles.fileTypeBadgeText}>{cfg.icon}</Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {/* Visualizador de imagem em tela cheia */}
      {selectedFile && (
        <View style={styles.imageViewer}>
          <TouchableOpacity
            style={styles.imageViewerBg}
            onPress={() => setSelectedFile(null)}
          />
          <View style={styles.imageViewerContent}>
            <View style={styles.imageViewerHeader}>
              <Text style={styles.imageViewerTitle}>{selectedFile.file_name}</Text>
              <TouchableOpacity onPress={() => setSelectedFile(null)}>
                <Text style={styles.imageViewerClose}>✕</Text>
              </TouchableOpacity>
            </View>
            {['xray', 'panoramic', 'photo'].includes(selectedFile.file_type) ? (
              <Image
                source={{ uri: selectedFile.file_url }}
                style={styles.imageViewerImg}
                resizeMode="contain"
              />
            ) : (
              <View style={styles.imageViewerDoc}>
                <Text style={{ fontSize: 48 }}>
                  {FILE_TYPE_CONFIG[selectedFile.file_type]?.icon || '📄'}
                </Text>
                <Text style={styles.imageViewerDocText}>{selectedFile.file_name}</Text>
              </View>
            )}
            {selectedFile.notes && (
              <Text style={styles.imageViewerNotes}>{selectedFile.notes}</Text>
            )}
          </View>
        </View>
      )}
    </View>
  );
}

// ========================
// TELA PRINCIPAL
// ========================
export default function ProntuarioScreen({ route, navigation }: any) {
  const { patientId } = route.params;
  const { user } = useAuthStore();

  const [patient, setPatient] = useState<Patient | null>(null);
  const [records, setRecords] = useState<ClinicalRecord[]>([]);
  const [files, setFiles] = useState<PatientFile[]>([]);
  const [odontogram, setOdontogram] = useState<Odontogram>({});
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(0);

  useEffect(() => { loadData(); }, [patientId]);

  const loadData = async () => {
    setLoading(true);
    const [p, r, f, o] = await Promise.all([
      getPatientById(patientId),
      getClinicalRecords(patientId),
      getPatientFiles(patientId),
      getLatestOdontogram(patientId),
    ]);
    setPatient(p);
    setRecords(r);
    setFiles(f);
    if (o) setOdontogram(o);
    setLoading(false);
  };

  const handleAddFile = async (type: PatientFile['file_type']) => {
    if (!user || !patient) return;

    // Mapa tipo prontuário → tipo Drive
    const driveTypeMap: Record<string, any> = {
      xray: 'raio_x',
      panoramic: 'panoramica',
      photo: 'foto_clinica',
      document: 'documento',
    };
    const driveType = driveTypeMap[type] || 'documento';
    const patientCode = `P${patientId.slice(0, 4).toUpperCase()}`;

    Alert.alert(`Adicionar ${FILE_TYPE_CONFIG[type]?.label}`, 'Como deseja adicionar?', [
      {
        text: '📷 Câmera', onPress: async () => {
          const perm = await ImagePicker.requestCameraPermissionsAsync();
          if (!perm.granted) return;
          const result = await ImagePicker.launchCameraAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            quality: 0.9,
          });
          if (!result.canceled) {
            const asset = result.assets[0];
            try {
              // Upload para o Google Drive (organizado por pasta)
              const { uploadToDrive } = require('../../services/googleDriveService');
              const driveResult = await uploadToDrive({
                localUri: asset.uri,
                fileType: driveType,
                patientName: patient.full_name,
                patientCode,
                mimeType: asset.mimeType || 'image/jpeg',
              });
              // Salva só o link no Supabase (não a imagem em si)
              const uploaded = await uploadPatientFile({
                patient_id: patientId,
                uri: asset.uri,
                file_name: driveResult.fileName,
                file_type: type,
                uploaded_by: user.id,
                drive_file_id: driveResult.fileId,
                drive_url: driveResult.webViewLink,
                drive_folder: driveResult.folderPath,
              });
              if (uploaded) setFiles(prev => [uploaded, ...prev]);
              Alert.alert('✅ Salvo!', `Arquivo enviado para:\n📁 ${driveResult.folderPath.split('/').slice(-2).join(' › ')}`);
            } catch (e: any) {
              Alert.alert('Erro no upload', e.message);
            }
          }
        }
      },
      {
        text: '🖼️ Galeria', onPress: async () => {
          const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
          if (!perm.granted) return;
          const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            quality: 0.9,
            allowsMultipleSelection: true,
          });
          if (!result.canceled) {
            const { uploadToDrive } = require('../../services/googleDriveService');
            let count = 0;
            for (const asset of result.assets) {
              try {
                const driveResult = await uploadToDrive({
                  localUri: asset.uri,
                  fileType: driveType,
                  patientName: patient.full_name,
                  patientCode,
                  mimeType: asset.mimeType || 'image/jpeg',
                });
                const uploaded = await uploadPatientFile({
                  patient_id: patientId,
                  uri: asset.uri,
                  file_name: driveResult.fileName,
                  file_type: type,
                  uploaded_by: user.id,
                  drive_file_id: driveResult.fileId,
                  drive_url: driveResult.webViewLink,
                  drive_folder: driveResult.folderPath,
                });
                if (uploaded) { setFiles(prev => [uploaded, ...prev]); count++; }
              } catch {}
            }
            if (count > 0) Alert.alert('✅ Enviados!', `${count} arquivo(s) salvos no Google Drive.`);
          }
        }
      },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  };

  const handleDeleteFile = async (id: string) => {
    await deletePatientFile(id);
    setFiles(prev => prev.filter(f => f.id !== id));
  };

  const handlePrintReport = async () => {
    if (!patient) return;
    try {
      const pdf = await generateClinicalReportPDF(patient.full_name, records);
      Alert.alert('Imprimir prontuário', 'Como deseja?', [
        { text: '🖨️ Imprimir', onPress: () => printClinicalReport(pdf) },
        { text: '📤 Compartilhar', onPress: () => shareClinicalReport(pdf, patient.full_name) },
        { text: 'Cancelar', style: 'cancel' },
      ]);
    } catch { Alert.alert('Erro', 'Não foi possível gerar o PDF'); }
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  const imageFiles = files.filter(f => ['xray', 'panoramic', 'photo'].includes(f.file_type));
  const docFiles = files.filter(f => !['xray', 'panoramic', 'photo'].includes(f.file_type));

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Prontuário"
        subtitle={patient?.full_name || ''}
        onBack={() => navigation.goBack()}
        rightAction={{
          label: 'Nova Evolução',
          icon: '＋',
          onPress: () => navigation.navigate('ClinicalRecordForm', { patientId }),
        }}
      />

      {/* Abas */}
      <View style={styles.tabs}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {TABS.map((tab, i) => (
            <TouchableOpacity
              key={tab}
              style={[styles.tab, activeTab === i && styles.tabActive]}
              onPress={() => setActiveTab(i)}
            >
              <Text style={[styles.tabText, activeTab === i && styles.tabTextActive]}>{tab}</Text>
              {i === 2 && imageFiles.length > 0 && (
                <View style={styles.tabBadge}>
                  <Text style={styles.tabBadgeText}>{imageFiles.length}</Text>
                </View>
              )}
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={styles.content}>

        {/* ABA: Evolução */}
        {activeTab === 0 && (
          <View>
            <View style={styles.tabActions}>
              <TouchableOpacity style={styles.tabActionBtn} onPress={handlePrintReport}>
                <Text style={styles.tabActionIcon}>🖨️</Text>
                <Text style={styles.tabActionText}>Imprimir prontuário</Text>
              </TouchableOpacity>
            </View>
            {records.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyEmoji}>📝</Text>
                <Text style={styles.emptyTitle}>Nenhuma evolução registrada</Text>
                <Text style={styles.emptySubtitle}>Toque em "Nova Evolução" para começar o prontuário</Text>
              </View>
            ) : (
              records.map(record => <RecordCard key={record.id} record={record} />)
            )}
          </View>
        )}

        {/* ABA: Odontograma */}
        {activeTab === 1 && (
          <View>
            <Text style={styles.odontogramNote}>
              O odontograma é atualizado automaticamente ao salvar uma evolução clínica.
            </Text>
            <OdontogramComponent
              odontogram={odontogram}
              onChange={setOdontogram}
              readOnly={false}
            />
          </View>
        )}

        {/* ABA: Imagens */}
        {activeTab === 2 && (
          <FileGallery
            files={imageFiles}
            onAdd={handleAddFile}
            onDelete={handleDeleteFile}
          />
        )}

        {/* ABA: Documentos */}
        {activeTab === 3 && (
          <FileGallery
            files={docFiles}
            onAdd={handleAddFile}
            onDelete={handleDeleteFile}
          />
        )}

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  center: { alignItems: 'center', justifyContent: 'center' },
  content: { padding: Spacing.base, paddingBottom: Spacing.xxxl * 2 },

  // Abas
  tabs: {
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    gap: Spacing.xs,
  },
  tabActive: { borderBottomColor: Colors.primary },
  tabText: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
    fontWeight: Typography.medium,
  },
  tabTextActive: { color: Colors.primary, fontWeight: Typography.bold },
  tabBadge: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.full,
    width: 18, height: 18,
    alignItems: 'center', justifyContent: 'center',
  },
  tabBadgeText: { color: Colors.white, fontSize: 10, fontWeight: Typography.bold },

  // Actions
  tabActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: Spacing.md,
  },
  tabActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.white,
    borderRadius: Radius.md,
    padding: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  tabActionIcon: { fontSize: 16 },
  tabActionText: { fontSize: Typography.xs, color: Colors.textSecondary, fontWeight: Typography.medium },

  // Evolução
  recordCard: {
    backgroundColor: Colors.white,
    borderRadius: Radius.lg,
    marginBottom: Spacing.sm,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  recordCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
  },
  recordDate: {
    fontSize: Typography.sm,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
  },
  recordDentist: { fontSize: Typography.xs, color: Colors.textSecondary, marginTop: 2 },
  recordProcs: {
    fontSize: Typography.xs,
    color: Colors.primary,
    marginTop: 4,
    fontWeight: Typography.medium,
  },
  expandIcon: { fontSize: 14, color: Colors.textMuted },
  recordCardBody: {
    padding: Spacing.md,
    paddingTop: 0,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  recordProcsList: { marginBottom: Spacing.sm },
  recordProcItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: 4,
  },
  recordProcDot: {
    width: 6, height: 6, borderRadius: 3,
    backgroundColor: Colors.primary,
  },
  recordProcName: { fontSize: Typography.sm, color: Colors.textPrimary },
  recordNotes: {
    backgroundColor: Colors.background,
    borderRadius: Radius.sm,
    padding: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  recordNotesLabel: {
    fontSize: Typography.xs,
    fontWeight: Typography.bold,
    color: Colors.textSecondary,
    marginBottom: 4,
  },
  recordNotesText: { fontSize: Typography.sm, color: Colors.textPrimary, lineHeight: 20 },
  recordNextSteps: {
    backgroundColor: Colors.primaryFade,
    borderRadius: Radius.sm,
    padding: Spacing.sm,
  },
  recordNextLabel: {
    fontSize: Typography.xs,
    fontWeight: Typography.bold,
    color: Colors.primary,
    marginBottom: 4,
  },
  recordNextText: { fontSize: Typography.sm, color: Colors.primaryLight, lineHeight: 20 },

  // Arquivos
  addFileRow: { marginBottom: Spacing.md },
  addFileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    borderWidth: 1.5,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    marginRight: Spacing.sm,
    backgroundColor: Colors.white,
  },
  addFileBtnIcon: { fontSize: 16 },
  addFileBtnText: { fontSize: Typography.xs, fontWeight: Typography.semibold },
  emptyFiles: {
    alignItems: 'center',
    padding: Spacing.xxxl,
    backgroundColor: Colors.white,
    borderRadius: Radius.lg,
  },
  emptyFilesIcon: { fontSize: 40, marginBottom: Spacing.sm, opacity: 0.4 },
  emptyFilesText: { color: Colors.textMuted, fontSize: Typography.sm },
  filesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  fileThumb: {
    borderRadius: Radius.md,
    overflow: 'hidden',
    backgroundColor: Colors.background,
    position: 'relative',
    ...Shadows.sm,
  },
  fileThumbImage: { width: '100%', height: '100%' },
  fileThumbDoc: {
    width: '100%', height: '100%',
    alignItems: 'center', justifyContent: 'center',
  },
  fileThumbDocIcon: { fontSize: 32 },
  fileThumbOverlay: {
    position: 'absolute',
    bottom: 0, left: 0, right: 0,
    backgroundColor: 'rgba(0,0,0,0.55)',
    padding: 4,
  },
  fileThumbLabel: { color: Colors.white, fontSize: 9, fontWeight: Typography.semibold },
  fileThumbDate: { color: 'rgba(255,255,255,0.7)', fontSize: 8 },
  fileTypeBadge: {
    position: 'absolute',
    top: 4, right: 4,
    width: 20, height: 20,
    borderRadius: 10,
    alignItems: 'center', justifyContent: 'center',
  },
  fileTypeBadgeText: { fontSize: 10 },

  // Visualizador
  imageViewer: {
    position: 'absolute', top: -100, left: -Spacing.base,
    right: -Spacing.base, bottom: -Spacing.xxxl * 2,
    zIndex: 100,
  },
  imageViewerBg: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.92)',
  },
  imageViewerContent: {
    position: 'absolute', top: 60, left: 20, right: 20, bottom: 40,
    backgroundColor: Colors.white,
    borderRadius: Radius.xl,
    overflow: 'hidden',
  },
  imageViewerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    padding: Spacing.md,
  },
  imageViewerTitle: {
    color: Colors.white, fontSize: Typography.base, fontWeight: Typography.bold,
  },
  imageViewerClose: { color: Colors.white, fontSize: 20, padding: 4 },
  imageViewerImg: { flex: 1, backgroundColor: '#000' },
  imageViewerDoc: {
    flex: 1,
    alignItems: 'center', justifyContent: 'center',
    padding: Spacing.xl,
  },
  imageViewerDocText: {
    fontSize: Typography.base,
    color: Colors.textSecondary,
    marginTop: Spacing.md,
    textAlign: 'center',
  },
  imageViewerNotes: {
    padding: Spacing.md,
    fontSize: Typography.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
  },

  // Nota odontograma
  odontogramNote: {
    fontSize: Typography.xs, color: Colors.textMuted,
    fontStyle: 'italic', marginBottom: Spacing.md,
    textAlign: 'center',
  },

  // Empty
  emptyState: {
    alignItems: 'center', padding: Spacing.xxxl,
    backgroundColor: Colors.white, borderRadius: Radius.lg,
  },
  emptyEmoji: { fontSize: 48, marginBottom: Spacing.md },
  emptyTitle: { fontSize: Typography.lg, fontWeight: Typography.bold, color: Colors.textPrimary },
  emptySubtitle: {
    fontSize: Typography.sm, color: Colors.textSecondary,
    textAlign: 'center', marginTop: Spacing.sm,
  },
});
