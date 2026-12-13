"use client";

import { useState, type FormEvent } from "react";

const fields = [
  ["nome", "Nome", "text", "given-name"],
  ["sobrenome", "Sobrenome", "text", "family-name"],
  ["data_nascimento", "Data de nascimento", "date", "bday"],
  ["cpf", "CPF", "text", "off"],
  ["telefone", "Celular com DDD", "tel", "tel-national"],
  ["email", "E-mail", "email", "email"],
  ["senha", "Senha", "password", "new-password"],
] as const;

export function MemberOnboardingForm({ recovery = false }: { recovery?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [invalid, setInvalid] = useState<string[]>([]);
  const action = recovery ? "esqueci-senha" : "cadastro";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setInvalid([]);
    const { confirmar_senha, ...data } = Object.fromEntries(new FormData(event.currentTarget));
    if (!recovery && data.senha !== confirmar_senha) {
      setError("As senhas não coincidem. Confira a confirmação de senha.");
      setInvalid(["confirmar_senha"]);
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/auth/inpeace/${action}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(recovery ? data : { ...data, aceite_termos: data.aceite_termos === "on" }),
        signal: AbortSignal.timeout(recovery ? 35_000 : 95_000),
      });
      const result = await res.json();
      if (res.ok && result.ok === true) setDone(true);
      else {
        setError(result.error?.message ?? "Não foi possível concluir agora.");
        setInvalid(Array.isArray(result.error?.fields) ? result.error.fields : []);
      }
    } catch {
      setError(recovery ? "Não foi possível confirmar o pedido. Tente novamente mais tarde." : "Não foi possível confirmar o cadastro. Confira seu e-mail antes de tentar novamente.");
    } finally {
      setBusy(false);
    }
  }

  if (done) return <section className="panel" role="status">
    <p>{recovery ? "Se houver cadastro para esse e-mail, você receberá as instruções para recuperar sua senha." : "Cadastro criado. Confira o e-mail de confirmação, inclusive na pasta de spam, antes de entrar."}</p>
    <a className="btn primary space" href="/entrar">Voltar para entrar</a>
  </section>;

  const invalidLabels = [...fields.map(([key, label]) => [key, label]), ["sexo", "Sexo"], ["aceite_termos", "Aceite dos termos"]].filter(([key]) => invalid.includes(key)).map(([, label]) => label);
  return <form className="panel form" onSubmit={submit}>
    {fields.filter(([key]) => !recovery || key === "email").map(([key, label, type, autoComplete]) => <label className="field" key={key}>
      {label}
      <input name={key} type={type} autoComplete={autoComplete} required aria-invalid={invalid.includes(key) || undefined}
        inputMode={key === "cpf" ? "numeric" : undefined} minLength={key === "senha" ? 8 : undefined}
        maxLength={key === "senha" ? 200 : key === "email" ? 160 : key === "cpf" ? 20 : key === "telefone" ? 24 : 120}
        aria-describedby={key === "senha" ? "member-password-hint" : undefined} />
    </label>)}
    {!recovery && <>
      <p className="subtle" id="member-password-hint">Use ao menos 8 caracteres, com maiúscula, minúscula, número e um destes símbolos: @ $ ! % * ? &amp; # / .</p>
      <label className="field">Confirmar senha
        <input name="confirmar_senha" type="password" autoComplete="new-password" required maxLength={200} aria-invalid={invalid.includes("confirmar_senha") || undefined} />
      </label>
      <label className="field">Sexo
        <select name="sexo" defaultValue="" required aria-invalid={invalid.includes("sexo") || undefined}>
          <option value="" disabled>Selecione</option><option value="F">Feminino</option><option value="M">Masculino</option>
        </select>
      </label>
      <details>
        <summary>Termos de uso</summary>
        <p>Informe seus próprios dados e mantenha a senha em sigilo. Os dados do formulário serão enviados ao serviço de cadastro da Lagoinha Alphaville para verificar cadastros existentes, criar a conta e enviar confirmação por e-mail. O Andando com a Bíblia não guarda CPF nem senha do cadastro no seu banco. Em caso de dúvida sobre o uso dos dados, fale com a equipe da igreja.</p>
      </details>
      <label className="radio-row"><input name="aceite_termos" type="checkbox" required /> Li e aceito os termos de uso.</label>
    </>}
    {error && <p className="form-error" role="alert">{error}{invalidLabels.length > 0 && ` Campos a corrigir: ${invalidLabels.join(", ")}.`}</p>}
    {busy && <p className="subtle" role="status">{recovery ? "Enviando pedido…" : "Enviando cadastro. Isso pode levar até 90 segundos."}</p>}
    <button className="btn primary" type="submit" disabled={busy}>{recovery ? "Enviar instruções" : "Criar cadastro"}</button>
    <p className="subtle"><a href="/entrar">Voltar para entrar</a>{!recovery && <> · <a href="/esqueci-senha">Esqueci minha senha</a></>}</p>
  </form>;
}
