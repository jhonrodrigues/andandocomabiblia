import "server-only";
import { z } from "zod";

const bool = z
  .enum(["true", "false", ""])
  .optional()
  .transform((v) => v === "true");

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  APP_URL: z.string().url().optional(),
  ADMIN_URL: z.string().optional(),
  // E-mail público de suporte e privacidade, exibido em /suporte e /privacidade.
  CONTACT_EMAIL: z.string().email().optional().or(z.literal("").transform(() => undefined)),
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  CAMPAIGN_TODAY_OVERRIDE: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .or(z.literal("").transform(() => undefined)),
  BIBLE_API_PROVIDER: z.string().optional(),
  BIBLE_API_BASE_URL: z.string().optional(),
  BIBLE_API_TOKEN: z.string().optional(),
  BIBLE_API_AUTH_HEADER: z.string().default("Authorization"),
  BIBLE_API_AUTH_SCHEME: z.string().default("Bearer"),
  BIBLE_API_TIMEOUT_MS: z.coerce.number().int().min(500).max(60000).default(8000),
  BIBLE_API_SIMULATED: bool,
  VAPID_PUBLIC_KEY: z.string().optional(),
  VAPID_PRIVATE_KEY: z.string().optional(),
  VAPID_SUBJECT: z.string().optional(),
  CRON_SECRET: z.string().optional(),
  PUSH_SCHEDULER: bool,
  NODE_ENV: z.string().default("development"),
});

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

/** Lê e valida o ambiente do servidor. Nunca importar em código cliente. */
export function env(): Env {
  if (!cached) {
    const parsed = schema.safeParse(process.env);
    if (!parsed.success) {
      const names = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
      throw new Error(`Configuração de ambiente inválida: ${names}`);
    }
    cached = parsed.data;
  }
  return cached;
}

export const isProduction = () => env().NODE_ENV === "production";

/** Somente para testes: força releitura do ambiente. */
export function resetEnvCache() {
  cached = undefined;
}
