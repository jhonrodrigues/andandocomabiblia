import type { Metadata } from "next";
import { Icon } from "@/components/ui/Icon";
import { PageHead } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Escola Bíblica Dominical" };

export default function EbdPage() {
  return (
    <>
      <PageHead title="Escola Bíblica Dominical" detail="Estude com a igreja as leituras da semana." back={null} />
      <section className="panel dark">
        <span className="label">Aos domingos</span>
        <h2 className="space">Estudo da semana</h2>
        <p className="space">
          <Icon name="pin" /> Lagoinha Alphaville
        </p>
        <p>
          <Icon name="clock" /> 9h–9h50 · 17h–17h50
        </p>
        <div className="actions">
          <span className="btn primary" aria-disabled="true">
            <Icon name="check" />
            Check-in em breve
          </span>
        </div>
      </section>
      <section className="panel space" role="status">
        <h2 className="heading">Minhas presenças</h2>
        <p className="empty">O check-in por QR ainda não está disponível. Quando for liberado, suas presenças aparecem aqui.</p>
      </section>
    </>
  );
}
