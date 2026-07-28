// src/screens/patients/PatientListScreen.tsx
// Lista de pacientes com busca em tempo real e filtros

import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, FlatList, TextInput, TouchableOpacity,
  StyleSheet, Image, ActivityIndicator, RefreshControl,
} from 'react-native';
import { debounce } from 'lodash';
import { searchPatients } from '../../services/patientService';
import { Patient } from '../../services/supabase';
import { Colors, Typography, Spacing, Radius, Shadows } from '../../theme';
import { ScreenHeader, Badge } from '../../components/UI';

// ========================
// CARD DO PACIENTE NA LISTA
// ========================
function PatientCard({ patient, onPress }: { patient: Patient; onPress: () => void }) {
  const initials = patient.full_name
    .split(' ')
    .slice(0, 2)
    .map(n => n[0])
    .join('')
    .toUpperCase();

  const age = patient.birth_date
    ? Math.floor((Date.now() - new Date(patient.birth_date).getTime()) / (1000 * 60 * 60 * 24 * 365.25))
    : null;

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.85}>
      {/* Avatar */}
      <View style={styles.avatarContainer}>
        {patient.photo_url ? (
          <Image source={{ uri: patient.photo_url }} style={styles.avatar} />
        ) : (
          <View style={styles.avatarFallback}>
            <Text style={styles.avatarInitials}>{initials}</Text>
          </View>
        )}
        {patient.alerts && (
          <View style={styles.alertDot}>
            <Text style={{ fontSize: 8 }}>⚠</Text>
          </View>
        )}
      </View>

      {/* Dados */}
      <View style={styles.cardInfo}>
        <Text style={styles.patientName}>{patient.full_name}</Text>
        <View style={styles.cardMeta}>
          {age && <Text style={styles.metaText}>{age} anos</Text>}
          {age && patient.phone && <Text style={styles.metaDot}>·</Text>}
          {patient.phone && <Text style={styles.metaText}>{patient.phone}</Text>}
        </View>
        {patient.insurance_name && (
          <Badge label={patient.insurance_name} color={Colors.accent} />
        )}
      </View>

      {/* Seta */}
      <Text style={styles.chevron}>›</Text>
    </TouchableOpacity>
  );
}

// ========================
// TELA PRINCIPAL
// ========================
export default function PatientListScreen({ navigation }: any) {
  const [query, setQuery] = useState('');
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadPatients('');
  }, []);

  const loadPatients = async (q: string) => {
    setLoading(true);
    const data = await searchPatients(q);
    setPatients(data);
    setLoading(false);
  };

  const debouncedSearch = useCallback(
    debounce((q: string) => loadPatients(q), 350),
    []
  );

  const handleSearch = (text: string) => {
    setQuery(text);
    debouncedSearch(text);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadPatients(query);
    setRefreshing(false);
  };

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Pacientes"
        subtitle={`${patients.length} cadastrado${patients.length !== 1 ? 's' : ''}`}
        rightAction={{
          label: 'Novo',
          icon: '＋',
          onPress: () => navigation.navigate('NewPatient'),
        }}
      />

      {/* Barra de busca */}
      <View style={styles.searchBar}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar por nome, CPF ou telefone..."
          placeholderTextColor={Colors.textMuted}
          value={query}
          onChangeText={handleSearch}
          autoCorrect={false}
          clearButtonMode="while-editing"
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => handleSearch('')}>
            <Text style={styles.clearBtn}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Lista */}
      {loading && !refreshing ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Carregando pacientes...</Text>
        </View>
      ) : patients.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.emptyEmoji}>{query ? '🔍' : '👥'}</Text>
          <Text style={styles.emptyTitle}>
            {query ? 'Nenhum resultado encontrado' : 'Nenhum paciente cadastrado'}
          </Text>
          <Text style={styles.emptySubtitle}>
            {query
              ? `Tente buscar por outro termo`
              : 'Toque em "Novo" para cadastrar o primeiro paciente'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={patients}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={Colors.primary} />
          }
          renderItem={({ item }) => (
            <PatientCard
              patient={item}
              onPress={() => navigation.navigate('PatientDetail', { patientId: item.id })}
            />
          )}
          ItemSeparatorComponent={() => <View style={{ height: Spacing.xs }} />}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  // Busca
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    marginHorizontal: Spacing.base,
    marginVertical: Spacing.md,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.md,
    height: 48,
    ...Shadows.sm,
  },
  searchIcon: { fontSize: 18, marginRight: Spacing.sm },
  searchInput: {
    flex: 1,
    fontSize: Typography.base,
    color: Colors.textPrimary,
  },
  clearBtn: { fontSize: 16, color: Colors.textMuted, padding: Spacing.xs },

  // Lista
  list: { paddingHorizontal: Spacing.base, paddingBottom: Spacing.xxxl },

  // Card
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: Spacing.md,
    ...Shadows.sm,
  },
  avatarContainer: { position: 'relative' },
  avatar: { width: 54, height: 54, borderRadius: 27 },
  avatarFallback: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: Colors.primaryFade,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.primary + '30',
  },
  avatarInitials: {
    color: Colors.primary,
    fontSize: Typography.md,
    fontWeight: Typography.bold,
  },
  alertDot: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: Colors.warning,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardInfo: { flex: 1, gap: 3 },
  patientName: {
    fontSize: Typography.base,
    fontWeight: Typography.semibold,
    color: Colors.textPrimary,
  },
  cardMeta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { fontSize: Typography.xs, color: Colors.textSecondary },
  metaDot: { color: Colors.textMuted, fontSize: Typography.xs },
  chevron: { fontSize: 24, color: Colors.textMuted },

  // Vazio / loading
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xxxl },
  emptyEmoji: { fontSize: 52, marginBottom: Spacing.md },
  emptyTitle: {
    fontSize: Typography.lg,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: Spacing.sm,
    lineHeight: 20,
  },
  loadingText: { color: Colors.textSecondary, marginTop: Spacing.md },
});
