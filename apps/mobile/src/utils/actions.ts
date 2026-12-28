import { Alert, Linking, Platform, Share } from 'react-native';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';

export async function openMapsNavigation(
  address: string,
  latitude?: number | null,
  longitude?: number | null
): Promise<void> {
  let url: string;
  if (typeof latitude === 'number' && typeof longitude === 'number') {
    url =
      Platform.OS === 'ios'
        ? `http://maps.apple.com/?daddr=${latitude},${longitude}`
        : `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
  } else {
    const query = encodeURIComponent(address || '');
    url =
      Platform.OS === 'ios'
        ? `http://maps.apple.com/?q=${query}`
        : `https://www.google.com/maps/search/?api=1&query=${query}`;
  }
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert('No se pudo abrir el mapa', 'Verifica que tengas Google Maps o Mapas instalado.');
  }
}

export async function openWhatsAppMessage(phone: string, message: string): Promise<void> {
  const digits = (phone || '').replace(/\D/g, '');
  const encoded = encodeURIComponent(message);
  const url = digits ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
  try {
    await Linking.openURL(url);
  } catch {
    await Share.share({ message });
  }
}

export async function shareTextReceipt(message: string): Promise<void> {
  await Share.share({ message });
}

export async function captureCurrentGps(): Promise<{ latitude: number; longitude: number } | null> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') {
    Alert.alert(
      'Permiso de ubicación requerido',
      'Activa el permiso de GPS para guardar la ubicación exacta del cliente.'
    );
    return null;
  }
  const pos = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });
  return {
    latitude: Number(pos.coords.latitude.toFixed(6)),
    longitude: Number(pos.coords.longitude.toFixed(6)),
  };
}

export async function capturePhotoDataUrl(source: 'camera' | 'gallery' = 'camera'): Promise<string | null> {
  if (source === 'camera') {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permiso de cámara requerido', 'Autoriza la cámara para tomar las fotos obligatorias.');
      return null;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.55,
      base64: true,
    });
    if (result.canceled || !result.assets?.[0]?.base64) return null;
    return `data:image/jpeg;base64,${result.assets[0].base64}`;
  }

  const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (status !== 'granted') {
    Alert.alert('Permiso de galería requerido', 'Autoriza la galería para seleccionar la fotografía.');
    return null;
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.55,
    base64: true,
  });
  if (result.canceled || !result.assets?.[0]?.base64) return null;
  return `data:image/jpeg;base64,${result.assets[0].base64}`;
}
