import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, SafeAreaView, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  comecarTurno,
  encerrarTurno,
  gravarCodigo,
  lerCodigo,
  pedirPermissoes,
  turnoLigado,
  ultimoEnvio,
} from './src/gps';

const COR = { fundo: '#111', cartao: '#1d1d1d', texto: '#f5f5f5', apagado: '#9a9a9a', ligar: '#1f8a4c', desligar: '#b3261e', destaque: '#f2b632' };

function hora(ms: number | null) {
  if (!ms) return 'ainda não enviou';
  const d = new Date(ms);
  return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

export default function App() {
  const [codigo, setCodigo] = useState<string | null>(null);
  const [digitado, setDigitado] = useState('');
  const [ligado, setLigado] = useState(false);
  const [ultimo, setUltimo] = useState<number | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);

  const atualizar = useCallback(async () => {
    setCodigo(await lerCodigo());
    setLigado(await turnoLigado());
    setUltimo(await ultimoEnvio());
    setCarregando(false);
  }, []);

  useEffect(() => {
    atualizar();
    const t = setInterval(atualizar, 10_000);
    return () => clearInterval(t);
  }, [atualizar]);

  async function entrar() {
    const c = digitado.trim();
    if (c.length < 4) return setAviso('Digite o código que a loja te passou.');
    await gravarCodigo(c);
    setAviso(null);
    atualizar();
  }

  async function ligar() {
    const erro = await pedirPermissoes();
    if (erro) return setAviso(erro);
    await comecarTurno();
    setAviso(null);
    atualizar();
  }

  function desligar() {
    Alert.alert('Encerrar turno?', 'O GPS para de ser enviado.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Encerrar', style: 'destructive', onPress: async () => { await encerrarTurno(); atualizar(); } },
    ]);
  }

  function sair() {
    Alert.alert('Trocar código?', 'Use só se a loja pediu.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Trocar', onPress: async () => { await encerrarTurno(); await gravarCodigo(null); atualizar(); } },
    ]);
  }

  if (carregando) return <SafeAreaView style={s.tela} />;

  return (
    <SafeAreaView style={s.tela}>
      <StatusBar style="light" />
      <Text style={s.marca}>Cidadão do Mundo</Text>
      <Text style={s.sub}>Entregas</Text>

      {!codigo ? (
        <View style={s.cartao}>
          <Text style={s.titulo}>Seu código</Text>
          <TextInput
            style={s.campo}
            value={digitado}
            onChangeText={setDigitado}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="código da loja"
            placeholderTextColor={COR.apagado}
          />
          <Pressable style={[s.botao, { backgroundColor: COR.destaque }]} onPress={entrar}>
            <Text style={[s.botaoTxt, { color: '#111' }]}>Entrar</Text>
          </Pressable>
          <Text style={s.privacidade}>
            Sua localização só é enviada entre "Começar turno" e "Encerrar turno", e só é usada para
            acompanhar as entregas. Fica guardada por 30 dias.
          </Text>
        </View>
      ) : (
        <View style={s.cartao}>
          <Text style={s.titulo}>{ligado ? 'Turno ligado' : 'Fora do turno'}</Text>
          <Text style={s.info}>
            {ligado ? `Última posição enviada: ${hora(ultimo)}` : 'Seu GPS não está sendo enviado.'}
          </Text>
          {ligado ? (
            <Pressable style={[s.botao, { backgroundColor: COR.desligar }]} onPress={desligar}>
              <Text style={s.botaoTxt}>Encerrar turno</Text>
            </Pressable>
          ) : (
            <Pressable style={[s.botao, { backgroundColor: COR.ligar }]} onPress={ligar}>
              <Text style={s.botaoTxt}>Começar turno</Text>
            </Pressable>
          )}
          <Pressable onPress={sair}>
            <Text style={s.link}>Código: {codigo} · trocar</Text>
          </Pressable>
        </View>
      )}
      {aviso ? <Text style={s.aviso}>{aviso}</Text> : null}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  tela: { flex: 1, backgroundColor: COR.fundo, padding: 24, paddingTop: 64 },
  marca: { color: COR.texto, fontSize: 28, fontWeight: '700', textAlign: 'center' },
  sub: { color: COR.destaque, fontSize: 16, textAlign: 'center', marginBottom: 32 },
  cartao: { backgroundColor: COR.cartao, borderRadius: 16, padding: 20, gap: 16 },
  titulo: { color: COR.texto, fontSize: 22, fontWeight: '700' },
  info: { color: COR.apagado, fontSize: 16 },
  campo: { borderWidth: 1, borderColor: '#444', borderRadius: 10, padding: 14, color: COR.texto, fontSize: 18 },
  botao: { borderRadius: 14, paddingVertical: 20, alignItems: 'center' },
  botaoTxt: { color: '#fff', fontSize: 20, fontWeight: '700' },
  link: { color: COR.apagado, textAlign: 'center', marginTop: 4 },
  privacidade: { color: COR.apagado, fontSize: 13, lineHeight: 18 },
  aviso: { color: COR.destaque, marginTop: 16, fontSize: 15, textAlign: 'center' },
});
