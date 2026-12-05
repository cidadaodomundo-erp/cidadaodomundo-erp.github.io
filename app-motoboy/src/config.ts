// Porta de GPS no Supabase ERP (rtmgzsikwglsvpopbfbw). A chave é a "publishable" (pública).
export const URL_GPS =
  'https://rtmgzsikwglsvpopbfbw.supabase.co/rest/v1/rpc/gps_ponte?apikey=sb_publishable_hzn36H8xjrNAcAMjWNALEg_7iQR04wA';

// Envia no máximo a cada 30 s; parado, manda pelo menos 1 por minuto.
export const MIN_ENTRE_ENVIOS_MS = 30_000;
export const MAX_FILA = 500;
