import { ActivityIndicator, StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { DefaultTheme, NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { SafeAreaProvider } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";

import { PenyediaSesi, useSesi } from "./src/konteks/SesiContext";
import { PenyediaData } from "./src/konteks/DataContext";
import LayarMasuk from "./src/layar/LayarMasuk";
import LayarBeranda from "./src/layar/LayarBeranda";
import LayarAjukan from "./src/layar/LayarAjukan";
import LayarPermintaan from "./src/layar/LayarPermintaan";
import LayarJelajah from "./src/layar/LayarJelajah";
import LayarProfil from "./src/layar/LayarProfil";
import LayarDetailPermintaan from "./src/layar/LayarDetailPermintaan";
import LayarRekap from "./src/layar/LayarRekap";
import LayarKafe from "./src/layar/LayarKafe";
import LayarUdara from "./src/layar/LayarUdara";
import LayarTugas from "./src/layar/LayarTugas";
import LayarWilayah from "./src/layar/LayarWilayah";
import { BAYANGAN, WARNA } from "./src/ui/tema";

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

// Setiap tab punya ikon dan label teks: dikenali, bukan diingat (heuristik #6).
const IKON = {
  Beranda: "home",
  Aktivitas: "time",
  Jelajah: "compass",
  Profil: "person",
  Tugas: "clipboard",
  RekapTab: "bar-chart",
  Wilayah: "map",
};

const TEMA = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: WARNA.latar, primary: WARNA.utama, card: WARNA.kartu, text: WARNA.teks, border: WARNA.garis },
};

// Tombol tengah: aksi utama aplikasi dibuat paling menonjol.
function IkonAjukan({ focused }) {
  return (
    <View style={[styles.tengah, focused && styles.tengahAktif]}>
      <Ionicons name="add" size={28} color="#fff" />
    </View>
  );
}

// Petugas pengolah: kerja harian (tugas, rekap), tanpa tombol Ajukan.
// Koordinator RW: memantau wilayah lewat angka gabungan, tanpa tombol Ajukan.
function TabsKerja({ beranda }) {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: WARNA.utama,
        tabBarInactiveTintColor: WARNA.teksPudar,
        tabBarLabelStyle: styles.labelTab,
        tabBarStyle: styles.bilahTab,
        tabBarLabelPosition: "below-icon",
        tabBarIcon: ({ color, focused, size }) => (
          <Ionicons name={focused ? IKON[route.name] : `${IKON[route.name]}-outline`} size={size - 2} color={color} />
        ),
      })}
    >
      {beranda}
      <Tab.Screen
        name="RekapTab"
        component={LayarRekap}
        options={{
          title: "Rekap",
          headerShown: true,
          headerShadowVisible: false,
          headerStyle: { backgroundColor: WARNA.latar },
          headerTitleStyle: { color: WARNA.teks, fontWeight: "600" },
        }}
      />
      <Tab.Screen name="Profil" component={LayarProfil} />
    </Tab.Navigator>
  );
}

// Warga dan pengelola kafe: mengajukan dan memantau penjemputan.
function Tabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: WARNA.utama,
        tabBarInactiveTintColor: WARNA.teksPudar,
        tabBarLabelStyle: styles.labelTab,
        tabBarStyle: styles.bilahTab,
        tabBarLabelPosition: "below-icon",
        tabBarIcon: ({ color, focused, size }) =>
          route.name === "Ajukan" ? (
            <IkonAjukan focused={focused} />
          ) : (
            <Ionicons name={focused ? IKON[route.name] : `${IKON[route.name]}-outline`} size={size - 2} color={color} />
          ),
      })}
    >
      <Tab.Screen name="Beranda" component={LayarBeranda} />
      <Tab.Screen name="Aktivitas" component={LayarPermintaan} />
      <Tab.Screen name="Ajukan" component={LayarAjukan} options={{ tabBarLabel: "Ajukan" }} />
      <Tab.Screen name="Jelajah" component={LayarJelajah} />
      <Tab.Screen name="Profil" component={LayarProfil} />
    </Tab.Navigator>
  );
}

const TabsPetugas = () => <TabsKerja beranda={<Tab.Screen name="Tugas" component={LayarTugas} />} />;
const TabsKoordinator = () => <TabsKerja beranda={<Tab.Screen name="Wilayah" component={LayarWilayah} />} />;
const TABS = { petugas: TabsPetugas, koordinator: TabsKoordinator };

function Navigasi() {
  const { pengguna, memuat } = useSesi();

  if (memuat) {
    return (
      <View style={styles.pemuat}>
        <ActivityIndicator size="large" color={WARNA.utama} />
      </View>
    );
  }

  if (!pengguna) {
    return (
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Masuk" component={LayarMasuk} />
      </Stack.Navigator>
    );
  }

  return (
    <PenyediaData>
      <Stack.Navigator
        screenOptions={{
          headerTintColor: WARNA.teks,
          headerTitleStyle: { color: WARNA.teks, fontWeight: "600" },
          headerShadowVisible: false,
          headerStyle: { backgroundColor: WARNA.latar },
          headerBackTitle: "Kembali",
          contentStyle: { backgroundColor: WARNA.latar },
        }}
      >
        <Stack.Screen
          name="Utama"
          component={TABS[pengguna.peran] ?? Tabs}
          options={{ headerShown: false, title: "FlowGanic" }}
        />
        <Stack.Screen name="DetailPermintaan" component={LayarDetailPermintaan} options={{ title: "Detail permintaan" }} />
        <Stack.Screen name="Rekap" component={LayarRekap} options={{ title: "Rekap" }} />
        <Stack.Screen name="Kafe" component={LayarKafe} options={({ route }) => ({ title: route.params?.nama ?? "Kafe" })} />
        <Stack.Screen name="Udara" component={LayarUdara} options={{ title: "Kualitas udara" }} />
      </Stack.Navigator>
    </PenyediaData>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <PenyediaSesi>
        <NavigationContainer theme={TEMA}>
          <StatusBar style="dark" />
          <Navigasi />
        </NavigationContainer>
      </PenyediaSesi>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  pemuat: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: WARNA.latar },
  labelTab: { fontSize: 11, fontWeight: "500" },
  bilahTab: { backgroundColor: WARNA.kartu, borderTopColor: WARNA.garis },
  tengah: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: WARNA.utama,
    alignItems: "center",
    justifyContent: "center",
    marginTop: -16,
    ...BAYANGAN,
    shadowColor: WARNA.utamaGelap,
    shadowOpacity: 0.3,
  },
  tengahAktif: { backgroundColor: WARNA.utamaGelap },
});
