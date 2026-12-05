import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Battery from 'expo-battery';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { MAX_FILA, MIN_ENTRE_ENVIOS_MS, URL_GPS } from './config';

export const TAREFA_GPS = 'cdm-gps-turno';
const K_CODIGO = 'cdm.codigo';
const K_FILA = 'cdm.fila';
const K_ULTIMO = 'cdm.ultimoEnvio';

type Ponto = {
  device_id: string;
  location: {
    timestamp: string;
    coords: { latitude: number; longitude: number; accuracy: number | null; speed: number | null };
    battery: { level: number | null };
  };
};

export async function lerCodigo() {
  return AsyncStorage.getItem(K_CODIGO);
}
export async function gravarCodigo(c: string | null) {
  if (c) await AsyncStorage.setItem(K_CODIGO, c.trim());
  else await AsyncStorage.removeItem(K_CODIGO);
}
export async function ultimoEnvio(): Promise<number | null> {
  const v = await AsyncStorage.getItem(K_ULTIMO);
  return v ? Number(v) : null;
}

async function postar(p: Ponto) {
  const r = await fetch(URL_GPS, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(p),
  });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return (await r.json()) as { ok: boolean; motivo?: string };
}

// Manda o ponto; se estiver sem internet, guarda na fila e tenta de novo depois.
async function enviar(novo: Ponto | null) {
  const fila: Ponto[] = JSON.parse((await AsyncStorage.getItem(K_FILA)) || '[]');
  if (novo) fila.push(novo);
  const resto: Ponto[] = [];
  for (const p of fila) {
    try {
      await postar(p);
      await AsyncStorage.setItem(K_ULTIMO, String(Date.now()));
    } catch {
      resto.push(p);
    }
  }
  await AsyncStorage.setItem(K_FILA, JSON.stringify(resto.slice(-MAX_FILA)));
}

TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TAREFA_GPS, async ({ data, error }) => {
  if (error || !data?.locations?.length) return;
  const codigo = await lerCodigo();
  if (!codigo) return;
  const ult = (await ultimoEnvio()) || 0;
  if (Date.now() - ult < MIN_ENTRE_ENVIOS_MS) return;
  const loc = data.locations[data.locations.length - 1];
  let nivel: number | null = null;
  try {
    nivel = Math.round((await Battery.getBatteryLevelAsync()) * 100);
  } catch {}
  await enviar({
    device_id: codigo,
    location: {
      timestamp: new Date(loc.timestamp).toISOString(),
      coords: {
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
        accuracy: loc.coords.accuracy,
        speed: loc.coords.speed,
      },
      battery: { level: nivel },
    },
  });
});

export async function pedirPermissoes(): Promise<string | null> {
  const fg = await Location.requestForegroundPermissionsAsync();
  if (fg.status !== 'granted') return 'Sem permissão de localização. Libere em Ajustes do celular.';
  const bg = await Location.requestBackgroundPermissionsAsync();
  if (bg.status !== 'granted')
    return 'Escolha "Permitir sempre" (iPhone) ou "Permitir o tempo todo" (Android) para o GPS funcionar com a tela apagada.';
  return null;
}

export async function turnoLigado() {
  return Location.hasStartedLocationUpdatesAsync(TAREFA_GPS);
}

export async function comecarTurno() {
  await Location.startLocationUpdatesAsync(TAREFA_GPS, {
    accuracy: Location.Accuracy.High,
    distanceInterval: 0,
    timeInterval: 30_000, // Android
    pausesUpdatesAutomatically: false, // iPhone: continua mandando mesmo parado
    activityType: Location.ActivityType.AutomotiveNavigation,
    showsBackgroundLocationIndicator: true, // iPhone mostra o aviso azul de localização
    foregroundService: {
      notificationTitle: 'Turno ligado',
      notificationBody: 'O Cidadão do Mundo está recebendo sua localização até você encerrar o turno.',
      killServiceOnDestroy: false,
    },
  });
}

export async function encerrarTurno() {
  if (await turnoLigado()) await Location.stopLocationUpdatesAsync(TAREFA_GPS);
  await enviar(null); // tenta esvaziar a fila
}
