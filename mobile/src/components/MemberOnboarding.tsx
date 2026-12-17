import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View, type TextInputProps } from "react-native";
import { api, ApiError, useAction } from "@/lib/api";
import { PublicScreen } from "./Screen";
import { Btn, Check, DateField, FormError, Input, PageHead, Panel, Select, Subtle, T } from "./ui";

const password: TextInputProps = { secureTextEntry: true, autoCapitalize: "none", autoComplete: "new-password", textContentType: "newPassword", maxLength: 200 };
const email = { key: "email", label: "E-mail", props: { keyboardType: "email-address", autoCapitalize: "none", autoCorrect: false, autoComplete: "email", maxLength: 160 } as TextInputProps };
const LABELS: Record<string, string> = { nome: "Nome", sobrenome: "Sobrenome", data_nascimento: "Data de nascimento", cpf: "CPF", telefone: "Celular com DDD", email: "E-mail", senha: "Senha", confirmar_senha: "Confirmar senha", sexo: "Sexo", aceite_termos: "Aceite dos termos" };

export function MemberOnboarding({ recovery = false }: { recovery?: boolean }) {
  const [data, setData] = useState<Record<string, string>>({});
  const [terms, setTerms] = useState(false);
  const [showTerms, setShowTerms] = useState(false);
  const [done, setDone] = useState(false);
  const [invalid, setInvalid] = useState<string[]>([]);
  const { busy, error, run } = useAction();
  const text = (key: string, label: string, props: TextInputProps) => <Input key={key} label={label} value={data[key] ?? ""} invalid={invalid.includes(key)} onChangeText={(v) => setData((d) => ({ ...d, [key]: v }))} {...props} />;

  const submit = () => run(async () => {
    setInvalid([]);
    const required = recovery ? ["email"] : Object.keys(LABELS).filter((k) => k !== "aceite_termos");
    const missing = required.filter((k) => !data[k]?.trim());
    if (!recovery && !terms) missing.push("aceite_termos");
    const fail = (message: string, fields: string[]) => { setInvalid(fields); throw new Error(message + (fields.length ? ` Campos a corrigir: ${fields.map((f) => LABELS[f] ?? f).join(", ")}.` : "")); };
    if (missing.length) fail("Preencha todos os campos.", missing);
    if (!recovery && data.senha.length < 8) fail("A senha precisa de ao menos 8 caracteres.", ["senha"]);
    if (!recovery && data.senha !== data.confirmar_senha) fail("As senhas não coincidem. Confira a confirmação de senha.", ["confirmar_senha"]);
    const { confirmar_senha: _, ...body } = data;
    try {
      const result = await api<{ ok?: boolean }>(`/api/auth/inpeace/${recovery ? "esqueci-senha" : "cadastro"}`, "POST", recovery ? { email: data.email.trim() } : { ...body, aceite_termos: terms });
      if (result.ok !== true) throw new Error("Não foi possível concluir agora.");
      setDone(true);
    } catch (e) {
      fail((e as Error).message, e instanceof ApiError ? e.fields : []);
    }
  });

  return (
    <PublicScreen>
      <PageHead title={recovery ? "Recuperar senha" : "Cadastro de membro"} back="/entrar" detail={recovery ? "Informe o e-mail que você usa no cadastro de membro." : "Já usa a carteirinha? Entre com seu cadastro atual. Use este formulário apenas se ainda não tiver cadastro."} />
      {done ? (
        <Panel>
          <T>{recovery ? "Se houver cadastro para esse e-mail, você receberá as instruções para recuperar sua senha." : "Cadastro criado. Confira o e-mail de confirmação, inclusive na pasta de spam, antes de entrar."}</T>
          <View style={{ marginTop: 19 }}><Btn onPress={() => router.dismissTo("/entrar")}>Voltar para entrar</Btn></View>
        </Panel>
      ) : (
        <Panel>
          {recovery ? text(email.key, email.label, email.props) : (
            <>
              {text("nome", "Nome", { autoComplete: "given-name", maxLength: 120 })}
              {text("sobrenome", "Sobrenome", { autoComplete: "family-name", maxLength: 120 })}
              <DateField label="Data de nascimento" mode="date" value={data.data_nascimento ?? ""} onChange={(v) => setData((d) => ({ ...d, data_nascimento: v }))} />
              {text("cpf", "CPF", { keyboardType: "number-pad", autoComplete: "off", maxLength: 20 })}
              {text("telefone", "Celular com DDD", { keyboardType: "phone-pad", autoComplete: "tel", maxLength: 24 })}
              {text(email.key, email.label, email.props)}
              {text("senha", "Senha", password)}
              <Subtle style={{ marginTop: 6 }}>Use ao menos 8 caracteres, com maiúscula, minúscula, número e um destes símbolos: @ $ ! % * ? & # / .</Subtle>
              {text("confirmar_senha", "Confirmar senha", password)}
              <Select label="Sexo" value={data.sexo ?? null} options={[{ value: "F", label: "Feminino" }, { value: "M", label: "Masculino" }]} onChange={(v) => setData((d) => ({ ...d, sexo: v }))} />
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: showTerms }} onPress={() => setShowTerms(!showTerms)} style={{ minHeight: 44, justifyContent: "center", marginTop: 8 }}><T weight="600">{showTerms ? "▾" : "▸"} Termos de uso</T></Pressable>
              {showTerms ? <T style={{ marginBottom: 12 }}>Informe seus próprios dados e mantenha a senha em sigilo. Os dados do formulário serão enviados ao serviço de cadastro da Lagoinha Alphaville para verificar cadastros existentes, criar a conta e enviar confirmação por e-mail. O Andando com a Bíblia não guarda CPF nem senha do cadastro no seu banco. Em caso de dúvida sobre o uso dos dados, fale com a equipe da igreja.</T> : null}
              <Check label="Li e aceito os termos de uso." checked={terms} onChange={setTerms} />
            </>
          )}
          <FormError>{error}</FormError>
          {busy ? <Subtle style={{ marginTop: 10 }}>{recovery ? "Enviando pedido…" : "Enviando cadastro. Isso pode levar até 90 segundos."}</Subtle> : null}
          <View style={{ marginTop: 13 }}><Btn disabled={busy} onPress={() => void submit()}>{recovery ? "Enviar instruções" : "Criar cadastro"}</Btn></View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 18, marginTop: 14 }}>
            <Subtle accessibilityRole="link" onPress={() => router.dismissTo("/entrar")} style={{ textDecorationLine: "underline" }}>Voltar para entrar</Subtle>
            {recovery ? null : <Subtle accessibilityRole="link" onPress={() => router.push("/esqueci-senha")} style={{ textDecorationLine: "underline" }}>Esqueci minha senha</Subtle>}
          </View>
        </Panel>
      )}
    </PublicScreen>
  );
}
