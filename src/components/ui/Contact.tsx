import { env } from "@/lib/env";

/** Canal público de atendimento; sem CONTACT_EMAIL, orienta a procurar a equipe. */
export function Contact() {
  const email = env().CONTACT_EMAIL;
  return email ? <>escreva para <a href={`mailto:${email}`}>{email}</a></> : <>fale com a equipe da Lagoinha Alphaville</>;
}
