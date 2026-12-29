import * as Location from 'expo-location';
import { URL_BASE, CHAVE } from './config';

export type Parada = {
  ordem: number; pedido: string; cliente: string; endereco: string | null; bairro: string | null;
  lat: number | null; lng: number | null; chegou: boolean;
};
export type Rota = { rota: number | null; status?: string; total?: number; feitas?: number; parada?: Parada };

async function rpc<T>(nome: string, corpo: object): Promise<T> {
  const r = await fetch(`${URL_BASE}/rest/v1/rpc/${nome}?apikey=${CHAVE}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j?.message || 'Erro ' + r.status);
  return j as T;
}

export function rotaAtual(codigo: string) {
  return rpc<Rota>('app_rota_atual', { p_codigo: codigo });
}

export async function acao(codigo: string, a: 'saiu' | 'cheguei' | 'entreguei') {
  let lat: number | null = null;
  let lng: number | null = null;
  if (a === 'entreguei') {
    const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    lat = p.coords.latitude;
    lng = p.coords.longitude;
  }
  return rpc<{ ok: boolean; dist_m?: number }>('app_rota_acao', { p_codigo: codigo, p_acao: a, p_lat: lat, p_lng: lng });
}
