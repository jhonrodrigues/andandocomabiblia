"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "@/components/shell/Toast";

type Role = "MEMBER" | "ADMIN" | "CONTENT" | "EBD_TEAM" | "COORDINATOR" | "TEACHER" | "PASTOR";
interface U {
  id: string;
  name: string;
  email: string;
  roles: Role[];
  isActive: boolean;
  slots: ("MORNING" | "EVENING")[];
}

const ROLES: { key: Role; label: string }[] = [
  { key: "ADMIN", label: "Administrador" },
  { key: "CONTENT", label: "Conteúdo" },
  { key: "EBD_TEAM", label: "Equipe EBD" },
  { key: "COORDINATOR", label: "Coordenação" },
  { key: "TEACHER", label: "Professor" },
  { key: "PASTOR", label: "Pastor" },
];

async function call(url: string, method: string, body?: unknown) {
  const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) }).catch(() => null);
  const data = await res?.json().catch(() => null);
  if (!res?.ok) throw new Error(data?.error?.message ?? "Não foi possível concluir. Tente novamente.");
  return data;
}

export function UsersAdmin({ users, registrationOpen, selfId, query, children }: { users: U[]; registrationOpen: boolean; selfId: string; query: string; children: React.ReactNode }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(registrationOpen);
  const [editing, setEditing] = useState<string | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [slots, setSlots] = useState<("MORNING" | "EVENING")[]>([]);
  const [error, setError] = useState("");
  const [temp, setTemp] = useState<{ name: string; password: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await task();
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section className="panel">
        <div className="admin-meta">
          <h2 className="heading">Cadastro de novos membros</h2>
          <span className="badge">{open ? "Aberto" : "Fechado"}</span>
        </div>
        <p className="subtle">Quando fechado, a tela de cadastro recusa novas contas. Quem já tem conta continua entrando.</p>
        <div className="actions">
          <button
            type="button"
            className="btn secondary"
            disabled={busy}
            onClick={() =>
              run(async () => {
                const r = await call("/api/admin/settings", "PUT", { registrationOpen: !open });
                setOpen(r.registrationOpen);
                toast(r.registrationOpen ? "Cadastro aberto." : "Cadastro fechado.");
              })
            }
          >
            {open ? "Fechar cadastro" : "Abrir cadastro"}
          </button>
        </div>
      </section>

      {temp ? (
        <section className="panel space" role="status">
          <h2 className="heading">Senha temporária de {temp.name}</h2>
          <p className="quote">
            <strong id="temp-password">{temp.password}</strong>
          </p>
          <p className="subtle">Mostrada só agora. Passe para a pessoa e peça para trocar em Perfil → Trocar senha.</p>
          <div className="actions">
            <button type="button" className="btn secondary" onClick={() => setTemp(null)}>
              Fechar
            </button>
          </div>
        </section>
      ) : null}

      {error ? (
        <p className="status error space" role="alert">
          {error}
        </p>
      ) : null}

      <section className="panel space">
        <h2 className="heading">Usuários</h2>
        <form action="/acessos" method="get" role="search">
          <div className="actions">
            <label className="field" style={{ marginTop: 0 }}>
              Buscar por nome ou e-mail
              <input name="q" type="search" maxLength={60} defaultValue={query} />
            </label>
            <button className="btn primary" type="submit" style={{ alignSelf: "end" }}>
              Buscar
            </button>
          </div>
        </form>
        <ul className="admin-list">
          {users.map((u) => (
            <li key={u.id} style={{ alignItems: "flex-start", flexWrap: "wrap" }}>
              <span>
                <b>
                  {u.name}
                  {u.id === selfId ? " (você)" : ""}
                </b>
                <small>{u.email}</small>
                <small>
                  {u.isActive ? "Ativo" : "Desativado"} · {u.roles.filter((r) => r !== "MEMBER").map((r) => ROLES.find((x) => x.key === r)?.label).join(", ") || "Membro"}
                  {u.slots.length ? ` · ${u.slots.map((s) => (s === "MORNING" ? "9h" : "17h")).join(" e ")}` : ""}
                </small>
              </span>
              <span className="actions" style={{ margin: 0 }}>
                <button
                  type="button"
                  className="btn secondary"
                  aria-label={`Perfis de ${u.name}`}
                  onClick={() => {
                    setEditing(editing === u.id ? null : u.id);
                    setRoles(u.roles);
                    setSlots(u.slots);
                  }}
                >
                  Perfis
                </button>
                <button
                  type="button"
                  className="btn secondary"
                  aria-label={`Redefinir senha de ${u.name}`}
                  disabled={busy}
                  onClick={() => {
                    if (!window.confirm(`Redefinir a senha de ${u.name}? As sessões dela serão encerradas.`)) return;
                    void run(async () => {
                      const r = await call(`/api/admin/users/${u.id}/reset-password`, "POST");
                      setTemp({ name: u.name, password: r.temporaryPassword });
                    });
                  }}
                >
                  Redefinir senha
                </button>
                <button
                  type="button"
                  className="btn secondary"
                  aria-label={`${u.isActive ? "Desativar" : "Reativar"} ${u.name}`}
                  disabled={busy}
                  onClick={() => run(async () => { await call(`/api/admin/users/${u.id}/active`, "PUT", { isActive: !u.isActive }); toast(u.isActive ? "Conta desativada." : "Conta reativada."); })}
                >
                  {u.isActive ? "Desativar" : "Reativar"}
                </button>
              </span>
              {editing === u.id ? (
                <form
                  style={{ width: "100%" }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    void run(async () => {
                      await call(`/api/admin/users/${u.id}/roles`, "PUT", { roles, slots });
                      setEditing(null);
                      toast("Perfis atualizados.");
                    });
                  }}
                >
                  <fieldset className="stack" style={{ border: 0, padding: 0, margin: "10px 0" }}>
                    <legend className="subtle">Perfis de {u.name}</legend>
                    {ROLES.map((r) => (
                      <label className="radio-row" key={r.key}>
                        <input
                          type="checkbox"
                          checked={roles.includes(r.key)}
                          onChange={(e) => setRoles((prev) => (e.target.checked ? [...prev, r.key] : prev.filter((x) => x !== r.key)))}
                        />
                        {r.label}
                      </label>
                    ))}
                    {roles.includes("EBD_TEAM") ? (
                      <div className="chips" role="group" aria-label="Horários da EBD">
                        {(["MORNING", "EVENING"] as const).map((s) => (
                          <label className="radio-row" key={s}>
                            <input
                              type="checkbox"
                              checked={slots.includes(s)}
                              onChange={(e) => setSlots((prev) => (e.target.checked ? [...prev, s] : prev.filter((x) => x !== s)))}
                            />
                            {s === "MORNING" ? "9h às 9h50" : "17h às 17h50"}
                          </label>
                        ))}
                      </div>
                    ) : null}
                  </fieldset>
                  <div className="actions">
                    <button className="btn primary" type="submit" disabled={busy}>
                      Salvar perfis
                    </button>
                    <button className="btn secondary" type="button" onClick={() => setEditing(null)}>
                      Cancelar
                    </button>
                  </div>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
        {children}
      </section>
    </>
  );
}
