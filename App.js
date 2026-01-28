import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View, ActivityIndicator, Alert, TextInput, TouchableOpacity } from 'react-native';
import { useEffect, useState } from 'react';
import { io } from "socket.io-client";
import * as Speech from 'expo-speech';
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_URL = "https://smash-pay-api.onrender.com";

export default function App() {
  const [phoneNumber, setPhoneNumber] = useState(null); // Le numéro "WhatsApp style"
  const [tempPhone, setTempPhone] = useState(''); // Pour la saisie initiale
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    checkSession();
  }, []);

  // 1. Vérifie si le chauffeur s'est déjà connecté une fois
  const checkSession = async () => {
    try {
      const savedPhone = await AsyncStorage.getItem('@user_phone_pro');
      if (savedPhone) {
        setPhoneNumber(savedPhone);
        fetchUser(savedPhone);
        setupSocket(savedPhone);
      } else {
        setLoading(false);
      }
    } catch (e) {
      setLoading(false);
    }
  };

  // 2. Enregistre le numéro pour toujours (Comme WhatsApp)
  const handleLogin = async () => {
    if (tempPhone.length < 9) {
      Alert.alert("Erreur", "Entrez un numéro valide");
      return;
    }
    const formattedPhone = tempPhone.startsWith('237') ? tempPhone : `237${tempPhone}`;
    await AsyncStorage.setItem('@user_phone_pro', formattedPhone);
    setPhoneNumber(formattedPhone);
    fetchUser(formattedPhone);
    setupSocket(formattedPhone);
  };

  // 3. Configuration du Socket avec le numéro dynamique
  const setupSocket = (phone) => {
    const socket = io(API_URL, {
      transports: ['websocket'],
      forceNew: true,
      reconnectionAttempts: 10,
      timeout: 10000,
    });

    socket.on('connect', () => {
      console.log('✅ Pro connecté:', phone);
      socket.emit('register', phone);
    });

    socket.on('payment_received', (data) => {
      Speech.speak(`Paiement reçu : ${data.amount} francs CFA`, { 
        language: 'fr-FR',
        pitch: 1.0,
        rate: 0.9 
      });
      
      setUser(prev => prev ? { ...prev, balance: data.newBalance } : null);
      Alert.alert("💰 REÇU", `+${data.amount} FCFA`);
    });

    return () => socket.disconnect();
  };

  const fetchUser = async (phone) => {
    try {
      setLoading(true);
      const response = await fetch(`${API_URL}/api/user/${phone}`);
      if (!response.ok) throw new Error('Compte non trouvé sur le serveur');
      const data = await response.json();
      setUser(data);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // --- INTERFACE DE LOGIN (Si pas de session) ---
  if (!phoneNumber && !loading) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Activation SmashPro</Text>
        <Text style={styles.hintText}>Entrez votre numéro pour activer votre Smash Box</Text>
        <TextInput
          style={styles.input}
          placeholder="696258698"
          keyboardType="phone-pad"
          value={tempPhone}
          onChangeText={setTempPhone}
        />
        <TouchableOpacity style={styles.button} onPress={handleLogin}>
          <Text style={styles.buttonText}>Activer maintenant</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // --- INTERFACE DASHBOARD (Si session active) ---
  return (
    <View style={styles.container}>
      <Text style={styles.title}>SmashPro</Text>
      
      {loading ? (
        <ActivityIndicator size="large" color="#52bbb7" />
      ) : error ? (
        <Text style={styles.errorText}>❌ {error}</Text>
      ) : user && (
        <View style={styles.userCard}>
          <Text style={styles.welcomeText}>Bienvenue, {user.name}!</Text>
          <View style={styles.balanceContainer}>
            <Text style={styles.balanceLabel}>Solde Actuel</Text>
            <Text style={styles.balanceAmount}>{user.balance?.toLocaleString()} FCFA</Text>
          </View>
          <Text style={styles.infoText}>📱 {user.phone}</Text>
          <TouchableOpacity onPress={() => {AsyncStorage.clear(); setPhoneNumber(null);}} style={{marginTop: 20}}>
             <Text style={{color: 'red', textAlign: 'center'}}>Déconnexion</Text>
          </TouchableOpacity>
        </View>
      )}
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5', paddingTop: 80, paddingHorizontal: 25 },
  title: { fontSize: 28, fontWeight: 'bold', color: '#52bbb7', textAlign: 'center', marginBottom: 20 },
  input: { backgroundColor: '#fff', padding: 15, borderRadius: 10, fontSize: 18, marginBottom: 20, borderWidth: 1, borderColor: '#ddd' },
  button: { backgroundColor: '#52bbb7', padding: 15, borderRadius: 10, alignItems: 'center' },
  buttonText: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  userCard: { backgroundColor: '#fff', borderRadius: 20, padding: 20, elevation: 5, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 10 },
  welcomeText: { fontSize: 20, marginBottom: 15, textAlign: 'center', color: '#333' },
  balanceContainer: { backgroundColor: '#52bbb7', borderRadius: 15, padding: 25, alignItems: 'center' },
  balanceLabel: { color: '#fff', opacity: 0.8 },
  balanceAmount: { color: '#fff', fontSize: 35, fontWeight: 'bold' },
  infoText: { textAlign: 'center', marginTop: 15, color: '#666' },
  errorText: { color: 'red', textAlign: 'center' },
  hintText: { textAlign: 'center', marginBottom: 20, color: '#666' }
});