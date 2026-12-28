import { z } from 'zod';

const Entorno = z.object({
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.string().min(1),
  SUPABASE_URL: z.url().transform((u) => u.replace(/\/$/, '')),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  EMAIL_REDIRECT_BASE_URL: z.url().default('http://localhost:5173').transform((u) => u.replace(/\/$/, '')),
  SUPABASE_JWT_SECRET: z.string().optional(),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:5173,http://localhost:8081')
    .transform((v) => v.split(',').map((o) => o.trim())),
  TRUST_PROXY: z.coerce.number().default(0),
});

export type Config = z.infer<typeof Entorno>;
export const CONFIG = Symbol('CONFIG');

export function leerConfig(): Config {
  const r = Entorno.safeParse(process.env);
  if (!r.success) {
    throw new Error(`Revisá apps/api/.env:\n${z.prettifyError(r.error)}`);
  }
  return r.data;
}
