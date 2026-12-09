import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

type Kind = "primary" | "secondary" | "inverse";

export function LinkButton({
  href,
  kind = "primary",
  icon,
  children,
  disabled,
}: {
  href: string;
  kind?: Kind;
  icon?: IconName;
  children: ReactNode;
  disabled?: boolean;
}) {
  if (disabled) {
    return (
      <span className={`btn ${kind}`} aria-disabled="true">
        {icon && <Icon name={icon} />}
        {children}
      </span>
    );
  }
  return (
    <Link href={href} className={`btn ${kind}`}>
      {icon && <Icon name={icon} />}
      {children}
    </Link>
  );
}

export function RoundLink({ href, label, icon, className = "" }: { href: string; label: string; icon: IconName; className?: string }) {
  return (
    <Link href={href} className={`round ${className}`.trim()} aria-label={label}>
      <Icon name={icon} />
    </Link>
  );
}

export function PageHead({
  title,
  detail,
  back = "/",
}: {
  title: ReactNode;
  detail?: ReactNode;
  back?: string | null;
}) {
  return (
    <div className="page-head">
      {back && (
        <Link href={back} className="back">
          <Icon name="back" />
          Voltar
        </Link>
      )}
      <h1>{title}</h1>
      {detail ? <p>{detail}</p> : null}
    </div>
  );
}

export function Tile({
  href,
  title,
  detail,
  icon,
  variant = "tile",
  soon,
}: {
  href: string;
  title: string;
  detail: string;
  icon: IconName;
  variant?: "tile" | "row";
  soon?: boolean;
}) {
  return (
    <Link href={href} className={variant}>
      <span className="box-icon">
        <Icon name={icon} />
      </span>
      <span>
        <strong>{title}</strong>
        <small>{detail}</small>
        {soon ? <span className="sr-only">Em breve</span> : null}
      </span>
      <Icon name="next" className="chev" />
    </Link>
  );
}

export function Meter({ value, max, label = "Progresso" }: { value: number; max: number; label?: string }) {
  return (
    <div className="meter" role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
      <span style={{ width: `${Math.min(100, (value / Math.max(1, max)) * 100)}%` }} />
    </div>
  );
}

export function ProgressCard({ days, total }: { days: number; total: number }) {
  const pct = ((days / Math.max(1, total)) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  return (
    <Link href="/plano" className="panel progress">
      <span className="progress-top">
        <span className="box-icon">
          <Icon name="cal" />
        </span>
        <span>
          <strong>Plano anual da Bíblia</strong>
          <small>
            {days} de {total} dias concluídos
          </small>
        </span>
        <b>{pct}%</b>
      </span>
      <Meter value={days} max={total} label="Dias concluídos do plano anual" />
    </Link>
  );
}

export function Unavailable({
  title,
  detail,
  back = "/",
  what,
  note,
}: {
  title: string;
  detail: string;
  back?: string | null;
  what: string;
  note?: string;
}) {
  return (
    <>
      <PageHead title={title} detail={detail} back={back} />
      <section className="panel article" role="status">
        <span className="badge soon">Em breve</span>
        <h2 className="space">{what}</h2>
        <p>{note ?? "Esta área ainda não está disponível no app. Assim que a equipe liberar, ela aparece aqui."}</p>
      </section>
    </>
  );
}
