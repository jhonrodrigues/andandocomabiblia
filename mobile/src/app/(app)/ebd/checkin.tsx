import { CameraView, useCameraPermissions } from "expo-camera";
import { router } from "expo-router";
import { useRef, useState } from "react";
import { Linking, View } from "react-native";
import { ApiScreen } from "@/components/Screen";
import { Actions, Btn, Input, PageHead, Panel, Status, T } from "@/components/ui";
import { api, useApi } from "@/lib/api";
import { extractCheckinToken } from "@/lib/reading";
import { colors } from "@/lib/theme";
import type { Ebd } from "@/lib/types";

function Scanner() {
  const [permission, request] = useCameraPermissions();
  const [phase, setPhase] = useState<"idle" | "scanning" | "confirming">("idle");
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const busy = useRef(false); // a câmera repete a leitura do mesmo QR várias vezes por segundo

  async function confirm(token: string) {
    if (busy.current) return;
    busy.current = true;
    setPhase("confirming");
    setError("");
    try {
      await api("/api/ebd/checkin", "POST", { token });
      router.replace("/ebd/confirmado");
    } catch (e) {
      setPhase("idle");
      setError((e as Error).message);
    } finally {
      busy.current = false;
    }
  }
  async function start() {
    setError("");
    const p = permission?.granted ? permission : await request();
    if (p.granted) setPhase("scanning");
  }
  function manual() {
    const token = extractCheckinToken(code);
    if (token) void confirm(token);
    else setError("Não reconheci esse código. Cole o link ou o código mostrado abaixo do QR.");
  }
  const denied = !!permission && !permission.granted && !permission.canAskAgain;

  return (
    <>
      <Panel>
        <T h size={25} style={{ marginBottom: 12 }}>Escaneie o QR da aula</T>
        <T>Aponte a câmera para o QR exibido pela equipe. A presença é confirmada aqui mesmo, na sua conta.</T>
        {phase === "scanning" ? (
          <View style={{ marginVertical: 14, borderRadius: 17, overflow: "hidden", aspectRatio: 1, backgroundColor: "#000" }}>
            <CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ["qr"] }} onMountError={() => { setPhase("idle"); setError("Não foi possível usar a câmera neste aparelho. Use o código abaixo."); }}
              onBarcodeScanned={({ data }) => { const token = extractCheckinToken(data); if (token) void confirm(token); else setError("Esse QR não é de presença da EBD. Aponte para o QR exibido pela equipe na aula."); }} />
            <View pointerEvents="none" style={{ position: "absolute", top: "18%", bottom: "18%", left: "18%", right: "18%", borderWidth: 3, borderColor: colors.orange, borderRadius: 18 }} />
          </View>
        ) : null}
        {phase === "scanning" ? <Status>Procurando o QR…</Status> : phase === "confirming" ? <Status>Confirmando presença…</Status> : null}
        {denied ? <Status error>O acesso à câmera foi bloqueado. Libere a câmera nos ajustes do aparelho ou use o código abaixo.</Status> : null}
        {error ? <Status error>{error}</Status> : null}
        <Actions>
          {phase === "scanning" ? <Btn kind="secondary" onPress={() => setPhase("idle")}>Parar câmera</Btn> : phase === "idle" ? (denied ? <Btn onPress={() => void Linking.openSettings()}>Abrir ajustes</Btn> : <Btn icon="photo" onPress={() => void start()}>Abrir câmera</Btn>) : null}
        </Actions>
      </Panel>
      <Panel style={{ marginTop: 19 }}>
        <T h size={21}>Sem câmera? Use o código</T>
        <Input label="Link ou código do QR" value={code} onChangeText={setCode} autoCapitalize="none" autoCorrect={false} autoComplete="off" maxLength={300} />
        <View style={{ marginTop: 13 }}><Btn kind="secondary" disabled={phase === "confirming"} onPress={manual}>Confirmar presença</Btn></View>
      </Panel>
      <Actions style={{ marginTop: 19 }}><Btn kind="secondary" href="/ebd/historico">Ver meu histórico</Btn></Actions>
    </>
  );
}

export default function Checkin() {
  return <ApiScreen source={useApi<Ebd>("/api/ebd")}>{({ checkin }) => <><PageHead title="Check-in da EBD" detail={checkin.enabled ? "Registre sua presença na aula." : checkin.message} back="/ebd" />{checkin.enabled ? <Scanner /> : null}</>}</ApiScreen>;
}
