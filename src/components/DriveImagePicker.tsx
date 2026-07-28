// src/components/DriveImagePicker.tsx
// Componente reutilizável de seleção/captura de imagem com upload automático pro Drive
// Usado em: prontuário (raio-X), cadastro de paciente (foto de perfil), anamnese

import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  Alert, ActivityIndicator, Image, Modal, ScrollView,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { uploadToDrive, DriveFileType, DriveUploadResult, getDriveAccessToken } from '../services/googleDriveService';
import { Colors, Typography, Spacing, Radius, Shadows } from '../theme';

export interface DriveImage {
  fileId: string;
  fileName: string;
  localUri?: string;     // disponível logo após tirar a foto
  webViewLink: string;   // link permanente no Drive
  thumbnailLink?: string;
  folderPath: string;
  uploadedAt: string;
  fileType: DriveFileType;
  toothNumber?: number;
  notes?: string;
}

interface Props {
  fileType: DriveFileType;
  patientName: string;
  patientCode: string;
  toothNumber?: number;
  label?: string;
  maxFiles?: number;
  existingImages?: DriveImage[];
  onUploadComplete?: (image: DriveImage) => void;
  onDelete?: (fileId: string) => void;
  compact?: boolean; // modo compacto para listas
}

// ========================
// MODAL DE PREVIEW
// ========================
function PreviewModal({ image, onClose, onDelete }: {
  image: DriveImage;
  onClose: () => void;
  onDelete: () => void;
}) {
  return (
    <Modal visible animationType="fade" transparent>
      <View style={styles.previewOverlay}>
        <View style={styles.previewModal}>
          <View style={styles.previewHeader}>
            <Text style={styles.previewTitle} numberOfLines={1}>{image.fileName}</Text>
            <TouchableOpacity onPress={onClose}>
              <Text style={{ color: Colors.white, fontSize: 24 }}>✕</Text>
            </TouchableOpacity>
          </View>

          {image.localUri || image.thumbnailLink ? (
            <Image
              source={{ uri: image.localUri || image.thumbnailLink }}
              style={styles.previewImage}
              resizeMode="contain"
            />
          ) : (
            <View style={styles.previewNoThumb}>
              <Text style={{ fontSize: 48 }}>📄</Text>
              <Text style={{ color: Colors.white, marginTop: 8 }}>Arquivo no Drive</Text>
            </View>
          )}

          <View style={styles.previewInfo}>
            <Text style={styles.previewPath}>📁 {image.folderPath.split('/').slice(-2).join(' › ')}</Text>
            <Text style={styles.previewDate}>Enviado em {image.uploadedAt}</Text>
          </View>

          <View style={styles.previewActions}>
            <TouchableOpacity style={styles.previewDeleteBtn} onPress={onDelete}>
              <Text style={styles.previewDeleteText}>🗑️ Excluir</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ========================
// THUMBNAIL
// ========================
function ImageThumb({ image, onPress }: { image: DriveImage; onPress: () => void }) {
  return (
    <TouchableOpacity style={styles.thumb} onPress={onPress} activeOpacity={0.85}>
      {image.localUri || image.thumbnailLink ? (
        <Image
          source={{ uri: image.localUri || image.thumbnailLink }}
          style={styles.thumbImage}
        />
      ) : (
        <View style={styles.thumbPlaceholder}>
          <Text style={{ fontSize: 28 }}>📄</Text>
        </View>
      )}
      <Text style={styles.thumbLabel} numberOfLines={1}>{image.fileName}</Text>
      {image.toothNumber && (
        <View style={styles.thumbBadge}>
          <Text style={styles.thumbBadgeText}>D{image.toothNumber}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

// ========================
// COMPONENTE PRINCIPAL
// ========================
export default function DriveImagePicker({
  fileType, patientName, patientCode,
  toothNumber, label, maxFiles = 20,
  existingImages = [], onUploadComplete, onDelete,
  compact = false,
}: Props) {
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');
  const [previewImage, setPreviewImage] = useState<DriveImage | null>(null);

  const typeLabels: Record<DriveFileType, string> = {
    foto_perfil: 'Foto de Perfil',
    raio_x: 'Raio-X Periapical',
    panoramica: 'Panorâmica / Tomografia',
    foto_clinica: 'Foto Clínica',
    anamnese: 'Anamnese',
    orcamento: 'Orçamento',
    receita: 'Receita',
    documento: 'Documento',
    relatorio: 'Relatório',
    financeiro: 'Financeiro',
  };

  const typeEmojis: Record<DriveFileType, string> = {
    foto_perfil: '🤳',
    raio_x: '🦷',
    panoramica: '🖼️',
    foto_clinica: '📷',
    anamnese: '📋',
    orcamento: '💼',
    receita: '💊',
    documento: '📄',
    relatorio: '📊',
    financeiro: '💰',
  };

  const handlePickSource = () => {
    if (!getDriveAccessToken()) {
      Alert.alert(
        'Google Drive não conectado',
        'Vá em Menu → Google Drive para conectar sua conta antes de enviar imagens.',
        [{ text: 'OK' }]
      );
      return;
    }

    Alert.alert(
      `${typeEmojis[fileType]} ${typeLabels[fileType]}`,
      'Como deseja adicionar?',
      [
        { text: '📷 Câmera', onPress: () => pickImage('camera') },
        { text: '🖼️ Galeria', onPress: () => pickImage('library') },
        { text: 'Cancelar', style: 'cancel' },
      ]
    );
  };

  const pickImage = async (source: 'camera' | 'library') => {
    try {
      let result;
      if (source === 'camera') {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permissão necessária', 'Permita o acesso à câmera nas configurações.');
          return;
        }
        result = await ImagePicker.launchCameraAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          quality: 0.85,
          allowsEditing: false,
        });
      } else {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permissão necessária', 'Permita o acesso à galeria nas configurações.');
          return;
        }
        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          quality: 0.85,
          allowsMultipleSelection: fileType !== 'foto_perfil',
        });
      }

      if (result.canceled || !result.assets?.length) return;

      setUploading(true);
      const total = result.assets.length;

      for (let i = 0; i < result.assets.length; i++) {
        const asset = result.assets[i];
        setUploadProgress(total > 1 ? `Enviando ${i + 1} de ${total}...` : 'Enviando para o Drive...');

        const uploaded = await uploadToDrive({
          localUri: asset.uri,
          fileType,
          patientName,
          patientCode,
          toothNumber,
          mimeType: asset.mimeType || 'image/jpeg',
        });

        const driveImage: DriveImage = {
          fileId: uploaded.fileId,
          fileName: uploaded.fileName,
          localUri: asset.uri,
          webViewLink: uploaded.webViewLink,
          thumbnailLink: uploaded.thumbnailLink,
          folderPath: uploaded.folderPath,
          uploadedAt: new Date().toLocaleString('pt-BR'),
          fileType,
          toothNumber,
        };

        onUploadComplete?.(driveImage);
      }

      Alert.alert('✅ Enviado!', `${total} arquivo${total > 1 ? 's' : ''} salvo${total > 1 ? 's' : ''} no Google Drive.`);
    } catch (e: any) {
      Alert.alert('Erro no upload', e.message || 'Tente novamente.');
    } finally {
      setUploading(false);
      setUploadProgress('');
    }
  };

  const handleDelete = (image: DriveImage) => {
    Alert.alert(
      'Excluir arquivo',
      `Excluir "${image.fileName}" do Google Drive? Esta ação não pode ser desfeita.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: () => {
            onDelete?.(image.fileId);
            setPreviewImage(null);
          },
        },
      ]
    );
  };

  const canAddMore = existingImages.length < maxFiles;

  if (compact) {
    return (
      <View style={styles.compactContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {existingImages.map(img => (
            <ImageThumb key={img.fileId} image={img} onPress={() => setPreviewImage(img)} />
          ))}
          {canAddMore && (
            <TouchableOpacity
              style={[styles.thumb, styles.thumbAdd]}
              onPress={handlePickSource}
              disabled={uploading}
            >
              {uploading ? (
                <ActivityIndicator color={Colors.primary} />
              ) : (
                <>
                  <Text style={styles.thumbAddIcon}>{typeEmojis[fileType]}</Text>
                  <Text style={styles.thumbAddLabel}>Adicionar</Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </ScrollView>
        {previewImage && (
          <PreviewModal
            image={previewImage}
            onClose={() => setPreviewImage(null)}
            onDelete={() => handleDelete(previewImage)}
          />
        )}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerLabel}>
          {typeEmojis[fileType]} {label || typeLabels[fileType]}
        </Text>
        <Text style={styles.headerCount}>{existingImages.length}/{maxFiles}</Text>
      </View>

      {/* Grid de imagens */}
      {existingImages.length > 0 && (
        <View style={styles.grid}>
          {existingImages.map(img => (
            <ImageThumb key={img.fileId} image={img} onPress={() => setPreviewImage(img)} />
          ))}
        </View>
      )}

      {/* Botão de adicionar */}
      {canAddMore && (
        <TouchableOpacity
          style={[styles.addBtn, uploading && styles.addBtnLoading]}
          onPress={handlePickSource}
          disabled={uploading}
          activeOpacity={0.8}
        >
          {uploading ? (
            <View style={styles.addBtnContent}>
              <ActivityIndicator color={Colors.primary} size="small" />
              <Text style={styles.addBtnText}>{uploadProgress}</Text>
            </View>
          ) : (
            <View style={styles.addBtnContent}>
              <Text style={styles.addBtnIcon}>+</Text>
              <Text style={styles.addBtnText}>
                {existingImages.length === 0
                  ? `Adicionar ${typeLabels[fileType]}`
                  : `Adicionar mais`}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      )}

      {/* Info Drive */}
      {existingImages.length === 0 && !uploading && (
        <Text style={styles.driveNote}>
          📁 Salvo automaticamente no Google Drive
        </Text>
      )}

      {/* Modal de preview */}
      {previewImage && (
        <PreviewModal
          image={previewImage}
          onClose={() => setPreviewImage(null)}
          onDelete={() => handleDelete(previewImage)}
        />
      )}
    </View>
  );
}

const THUMB_SIZE = 90;

const styles = StyleSheet.create({
  container: { marginBottom: Spacing.md },
  compactContainer: { marginBottom: Spacing.sm },

  header: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: Spacing.sm,
  },
  headerLabel: {
    fontSize: Typography.sm, fontWeight: Typography.bold, color: Colors.textPrimary,
  },
  headerCount: { fontSize: Typography.xs, color: Colors.textMuted },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginBottom: Spacing.sm },

  thumb: {
    width: THUMB_SIZE, height: THUMB_SIZE + 20,
    borderRadius: Radius.md, overflow: 'hidden',
    backgroundColor: Colors.white, ...Shadows.sm,
    marginRight: Spacing.sm,
  },
  thumbImage: { width: THUMB_SIZE, height: THUMB_SIZE },
  thumbPlaceholder: {
    width: THUMB_SIZE, height: THUMB_SIZE,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: Colors.accentFade,
  },
  thumbLabel: {
    fontSize: 9, color: Colors.textMuted, padding: 3, textAlign: 'center',
  },
  thumbBadge: {
    position: 'absolute', top: 4, right: 4,
    backgroundColor: Colors.primary, borderRadius: Radius.full,
    paddingHorizontal: 5, paddingVertical: 1,
  },
  thumbBadgeText: { color: Colors.white, fontSize: 9, fontWeight: Typography.bold },
  thumbAdd: {
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderStyle: 'dashed',
    borderColor: Colors.primary, backgroundColor: Colors.primaryFade,
  },
  thumbAddIcon: { fontSize: 24 },
  thumbAddLabel: { fontSize: 10, color: Colors.primary, fontWeight: Typography.semibold, marginTop: 3 },

  addBtn: {
    borderWidth: 2, borderStyle: 'dashed', borderColor: Colors.primary,
    borderRadius: Radius.lg, padding: Spacing.md,
    backgroundColor: Colors.primaryFade, alignItems: 'center',
  },
  addBtnLoading: { borderStyle: 'solid', borderColor: Colors.border },
  addBtnContent: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  addBtnIcon: { fontSize: 22, color: Colors.primary, fontWeight: Typography.heavy },
  addBtnText: { fontSize: Typography.sm, color: Colors.primary, fontWeight: Typography.semibold },

  driveNote: {
    fontSize: Typography.xs, color: Colors.textMuted,
    textAlign: 'center', marginTop: Spacing.xs,
  },

  // Modal de preview
  previewOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.92)',
    justifyContent: 'center', padding: Spacing.base,
  },
  previewModal: { backgroundColor: '#1A1A1A', borderRadius: Radius.xl, overflow: 'hidden' },
  previewHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: Spacing.base, backgroundColor: Colors.primary,
  },
  previewTitle: { flex: 1, color: Colors.white, fontWeight: Typography.bold, fontSize: Typography.sm },
  previewImage: { width: '100%', height: 300 },
  previewNoThumb: {
    height: 200, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#2A2A2A',
  },
  previewInfo: { padding: Spacing.base },
  previewPath: { fontSize: Typography.xs, color: Colors.textMuted },
  previewDate: { fontSize: Typography.xs, color: Colors.textMuted, marginTop: 4 },
  previewActions: {
    padding: Spacing.base, borderTopWidth: 1, borderTopColor: '#2A2A2A',
    alignItems: 'center',
  },
  previewDeleteBtn: {
    backgroundColor: Colors.dangerLight, borderRadius: Radius.md,
    paddingHorizontal: Spacing.xl, paddingVertical: Spacing.md,
  },
  previewDeleteText: { color: Colors.danger, fontWeight: Typography.semibold },
});
