import { useState } from "react";
import { View } from "react-native";
import { api, useAction } from "@/lib/api";
import type { Rating } from "@/lib/types";
import { useToast } from "./toast";
import { Actions, Btn, FormError, Input, Panel, Subtle, T } from "./ui";

export function LessonRating({ lessonId, initial, reload }: { lessonId: string; initial: Rating["mine"]; reload: () => Promise<void> }) {
  const toast = useToast();
  const [score, setScore] = useState(initial?.score ?? 0);
  const [comment, setComment] = useState(initial?.comment ?? "");
  const { busy, error, run } = useAction();
  const submit = () => run(async () => {
    if (!score) throw new Error("Escolha uma nota de 1 a 5.");
    await api(`/api/ebd/lessons/${lessonId}/rating`, "PUT", { score, comment });
    toast("Obrigado pela avaliação.");
    await reload();
  });
  return (
    <Panel style={{ marginTop: 19 }}>
      <T h size={21} style={{ marginBottom: 11 }}>Como foi a aula?</T>
      <Subtle>Nota para o professor</Subtle>
      <Actions style={{ gap: 7 }}>{[1, 2, 3, 4, 5].map((n) => <Btn key={n} kind={score === n ? "primary" : "secondary"} selected={score === n} label={`Nota ${n} de 5`} onPress={() => setScore(n)}>{String(n)}</Btn>)}</Actions>
      <View style={{ marginTop: 9 }}><Input label="Comentário (opcional)" multiline maxLength={1000} value={comment} onChangeText={setComment} /></View>
      <Subtle style={{ marginTop: 8 }}>Sua avaliação é lida pela coordenação da EBD.</Subtle>
      <FormError>{error}</FormError>
      <Actions><Btn disabled={busy} onPress={() => void submit()}>{initial ? "Atualizar avaliação" : "Enviar avaliação"}</Btn></Actions>
    </Panel>
  );
}
