// Trilhas e marcos. A chave (trilha-meta) fica gravada no banco: não renomear depois de publicada.

export type Track = "streak" | "days" | "ebd" | "devotional";
export type Counts = Record<Track, number>;

export const TRACKS: { track: Track; title: string; hint: string; medals: [goal: number, name: string][] }[] = [
  { track: "streak", title: "Assiduidade", hint: "Dias seguidos, marcando no próprio dia ou no seguinte.", medals: [[3, "Começo firme"], [7, "Sete dias na Palavra"], [30, "Um mês constante"], [100, "Cem dias seguidos"], [365, "O ano sem falhar"]] },
  { track: "days", title: "Leitura", hint: "Dias do plano concluídos, mesmo que com atraso.", medals: [[1, "Primeiros passos"], [10, "Dez dias lidos"], [50, "Cinquenta dias"], [100, "Cem dias lidos"], [200, "Duzentos dias"], [365, "Plano completo"]] },
  { track: "ebd", title: "EBD", hint: "Presenças confirmadas pelo QR.", medals: [[1, "Primeira presença"], [4, "Um mês de EBD"], [12, "Aluno presente"], [26, "Meio ano de EBD"], [50, "Aluno fiel"]] },
  { track: "devotional", title: "Devocional", hint: "Devocionais concluídos no próprio dia.", medals: [[7, "Sete devocionais"], [30, "Trinta devocionais"], [100, "Cem devocionais"]] },
];

export const earnedMedals = (counts: Counts) =>
  TRACKS.flatMap((t) => t.medals.filter(([goal]) => counts[t.track] >= goal).map(([goal, name]) => ({ key: `${t.track}-${goal}`, name })));
