# CDM Entregas — app do motoboy (v0.1)

App próprio do Cidadão do Mundo para Android e iPhone (Expo / React Native, um código só).

## O que a v0.1 faz
- Entra com o **código do aparelho** que a loja cadastra no ERP (`motoboy_gps_aparelho`).
- Botões **Começar turno** / **Encerrar turno**. GPS só é enviado com o turno ligado.
- Envia a posição em segundo plano para `gps_ponte` no Supabase ERP, no máximo a cada 30 s, também parado.
- Sem internet, guarda os pontos e manda depois (até 500).

## Ainda não faz (v0.2, depende de mudança no banco aprovada pelo Fábio)
- Login por nome/senha, rota com paradas em ordem, botões Saí / Cheguei / Entreguei.

## Comandos
```bash
npm install
npx tsc --noEmit      # conferir tipos
npx expo-doctor       # conferir configuração
npx eas-cli@latest build --profile preview --platform android   # APK de teste (precisa conta Expo)
```
