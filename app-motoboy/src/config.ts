// Supabase ERP (rtmgzsikwglsvpopbfbw). A chave é a "publishable" (pública).
export const URL_BASE = 'https://rtmgzsikwglsvpopbfbw.supabase.co';
export const CHAVE = 'sb_publishable_hzn36H8xjrNAcAMjWNALEg_7iQR04wA';
export const URL_GPS = `${URL_BASE}/rest/v1/rpc/gps_ponte?apikey=${CHAVE}`;

// Envia no máximo a cada 30 s, também parado.
export const MIN_ENTRE_ENVIOS_MS = 30_000;
export const MAX_FILA = 500;
