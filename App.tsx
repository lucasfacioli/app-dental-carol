// App.tsx — LOTE 10: VERSÃO FINAL COMPLETA
// Todos os 10 lotes integrados

import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { ActivityIndicator, View, Text, StyleSheet, Image } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { supabase } from './src/services/supabase';
import { useAuthStore } from './src/services/authStore';
import { Colors } from './src/theme';

// ── Lote 1 ──
import LoginScreen from './src/screens/auth/LoginScreen';
import DashboardScreen from './src/screens/dashboard/DashboardScreen';
// ── Lote 2 ──
import PatientListScreen from './src/screens/patients/PatientListScreen';
import PatientDetailScreen from './src/screens/patients/PatientDetailScreen';
import PatientFormScreen from './src/screens/patients/PatientFormScreen';
// ── Lote 3 ──
import ScheduleScreen from './src/screens/schedule/ScheduleScreen';
import AppointmentFormScreen from './src/screens/schedule/AppointmentFormScreen';
import GoogleCalendarScreen from './src/screens/schedule/GoogleCalendarScreen';
// ── Lote 4 ──
import AnamnesisFormScreen from './src/screens/anamnesis/AnamnesisFormScreen';
import AnamnesisHistoryScreen from './src/screens/anamnesis/AnamnesisHistoryScreen';
// ── Lote 5 ──
import ProntuarioScreen from './src/screens/clinical/ProntuarioScreen';
import ClinicalRecordFormScreen from './src/screens/clinical/ClinicalRecordFormScreen';
// ── Lote 6 ──
import BudgetFormScreen from './src/screens/budget/BudgetFormScreen';
import BudgetListScreen from './src/screens/budget/BudgetListScreen';
import PriceTableScreen from './src/screens/pricetable/PriceTableScreen';
// ── Lote 7 ──
import PrescriptionFormScreen from './src/screens/prescriptions/PrescriptionFormScreen';
import PrescriptionHistoryScreen from './src/screens/prescriptions/PrescriptionHistoryScreen';
// ── Lote 8 ──
import FinancialDashboardScreen from './src/screens/financial/FinancialDashboardScreen';
import ReceivablesScreen from './src/screens/financial/ReceivablesScreen';
import PayablesScreen from './src/screens/financial/PayablesScreen';
// ── Lote 9 ──
import InventoryScreen from './src/screens/inventory/InventoryScreen';
import InventoryFormScreen from './src/screens/inventory/InventoryFormScreen';
import ShoppingListScreen from './src/screens/inventory/ShoppingListScreen';
// ── Lote 10 ──
import WhatsAppScreen from './src/screens/whatsapp/WhatsAppScreen';
import ReportsScreen from './src/screens/reports/ReportsScreen';
import PartnerDentistScreen from './src/screens/partner/PartnerDentistScreen';
import MoreMenuScreen from './src/screens/more/MoreMenuScreen';
import GoogleDriveScreen from './src/screens/settings/GoogleDriveScreen';

const Placeholder = ({ route }: any) => (
  <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F5F7FA' }}>
    <Text style={{ fontSize: 40 }}>🚧</Text>
    <Text style={{ fontSize: 18, fontWeight: '600', color: '#1A2B45', marginTop: 12 }}>{route?.name}</Text>
    <Text style={{ color: '#5A6D85', marginTop: 8 }}>Em desenvolvimento</Text>
  </View>
);

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

function PatientsStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="PatientList" component={PatientListScreen} />
      <Stack.Screen name="PatientDetail" component={PatientDetailScreen} />
      <Stack.Screen name="PatientForm" component={PatientFormScreen} />
      <Stack.Screen name="NewPatient" component={PatientFormScreen} />
      <Stack.Screen name="AnamnesisHistory" component={AnamnesisHistoryScreen} />
      <Stack.Screen name="AnamnesisForm" component={AnamnesisFormScreen} />
      <Stack.Screen name="Prontuario" component={ProntuarioScreen} />
      <Stack.Screen name="ClinicalRecordForm" component={ClinicalRecordFormScreen} />
      <Stack.Screen name="BudgetList" component={BudgetListScreen} />
      <Stack.Screen name="BudgetForm" component={BudgetFormScreen} />
      <Stack.Screen name="PrescriptionHistory" component={PrescriptionHistoryScreen} />
      <Stack.Screen name="PrescriptionForm" component={PrescriptionFormScreen} />
    </Stack.Navigator>
  );
}

function ScheduleStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Schedule" component={ScheduleScreen} />
      <Stack.Screen name="NewAppointment" component={AppointmentFormScreen} />
      <Stack.Screen name="EditAppointment" component={AppointmentFormScreen} />
      <Stack.Screen name="GoogleCalendar" component={GoogleCalendarScreen} />
      <Stack.Screen name="Prontuario" component={ProntuarioScreen} />
      <Stack.Screen name="ClinicalRecordForm" component={ClinicalRecordFormScreen} />
      <Stack.Screen name="PrescriptionForm" component={PrescriptionFormScreen} />
    </Stack.Navigator>
  );
}

function FinancialStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="FinancialDashboard" component={FinancialDashboardScreen} />
      <Stack.Screen name="Receivables" component={ReceivablesScreen} />
      <Stack.Screen name="NewReceivable" component={ReceivablesScreen} />
      <Stack.Screen name="Payables" component={PayablesScreen} />
      <Stack.Screen name="NewPayable" component={PayablesScreen} />
      <Stack.Screen name="CashFlow" component={Placeholder} />
      <Stack.Screen name="DRE" component={Placeholder} />
    </Stack.Navigator>
  );
}

function MoreStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="MoreMenu" component={MoreMenuScreen} />
      <Stack.Screen name="PriceTable" component={PriceTableScreen} />
      <Stack.Screen name="BudgetForm" component={BudgetFormScreen} />
      <Stack.Screen name="PrescriptionForm" component={PrescriptionFormScreen} />
      <Stack.Screen name="Inventory" component={InventoryScreen} />
      <Stack.Screen name="InventoryForm" component={InventoryFormScreen} />
      <Stack.Screen name="ShoppingList" component={ShoppingListScreen} />
      <Stack.Screen name="WhatsApp" component={WhatsAppScreen} />
      <Stack.Screen name="Reports" component={ReportsScreen} />
      <Stack.Screen name="PartnerDentist" component={PartnerDentistScreen} />
      <Stack.Screen name="GoogleCalendar" component={GoogleCalendarScreen} />
      <Stack.Screen name="GoogleDrive" component={GoogleDriveScreen} />
      <Stack.Screen name="UserProfile" component={Placeholder} />
      <Stack.Screen name="ClinicSettings" component={Placeholder} />
      <Stack.Screen name="UserSettings" component={Placeholder} />
      <Stack.Screen name="NotificationSettings" component={Placeholder} />
      <Stack.Screen name="PrivacySettings" component={Placeholder} />
    </Stack.Navigator>
  );
}

function MainTabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: {
          backgroundColor: Colors.white,
          borderTopColor: '#EEF1F6',
          height: 72, paddingBottom: 12, paddingTop: 8,
        },
        tabBarActiveTintColor: Colors.primary,
        tabBarInactiveTintColor: Colors.textMuted,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        tabBarIcon: ({ focused }) => {
          const icons: Record<string, string> = {
            DashboardTab: '🏠',
            PatientsTab: '👥',
            ScheduleTab: '📅',
            FinancialTab: '💰',
            MoreTab: '☰',
          };
          return (
            <Text style={{ fontSize: 22, opacity: focused ? 1 : 0.5 }}>
              {icons[route.name] || '•'}
            </Text>
          );
        },
      })}
    >
      <Tab.Screen name="DashboardTab" component={DashboardScreen} options={{ title: 'Início' }} />
      <Tab.Screen name="PatientsTab" component={PatientsStack} options={{ title: 'Pacientes' }} />
      <Tab.Screen name="ScheduleTab" component={ScheduleStack} options={{ title: 'Agenda' }} />
      <Tab.Screen name="FinancialTab" component={FinancialStack} options={{ title: 'Financeiro' }} />
      <Tab.Screen name="MoreTab" component={MoreStack} options={{ title: 'Mais' }} />
    </Tab.Navigator>
  );
}

export default function App() {
  const { user, loadProfile } = useAuthStore();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) { loadProfile().finally(() => setChecking(false)); }
      else { setChecking(false); }
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) useAuthStore.setState({ user: null });
    });
    return () => subscription.unsubscribe();
  }, []);

  if (checking) {
    return (
      <View style={styles.loading}>
        <Image source={require('./assets/logo.png')} style={{ width: 140, height: 100, marginBottom: 24 }} resizeMode="contain" />
        <ActivityIndicator size="large" color={Colors.white} />
        <Text style={styles.loadingText}>Carregando...</Text>
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <NavigationContainer>
          <Stack.Navigator screenOptions={{ headerShown: false }}>
            {!user
              ? <Stack.Screen name="Login" component={LoginScreen} />
              : <Stack.Screen name="Main" component={MainTabNavigator} />
            }
          </Stack.Navigator>
        </NavigationContainer>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    backgroundColor: Colors.primary,
  },
  loadingText: { color: 'rgba(255,255,255,0.7)', fontSize: 16, marginTop: 12 },
});
