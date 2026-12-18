const COLORS = ["#e0680e", "#f6dbc4", "#588157", "#60a5fa", "#e8a33d"];

/** Confete ao concluir o dia. Some sozinho pelo CSS; o texto de status da tela já avisa leitores de tela. */
export function DayCelebration() {
  return (
    <div className="day-celebration" aria-hidden="true">
      {Array.from({ length: 40 }, (_, i) => (
        <i key={i} style={{ left: `${(i * 37) % 100}%`, background: COLORS[i % COLORS.length], animationDelay: `${((i * 7) % 40) * 25}ms` }} />
      ))}
      <div className="day-celebration-card"><span>🏅</span><strong>Leitura do dia concluída!</strong></div>
    </div>
  );
}
