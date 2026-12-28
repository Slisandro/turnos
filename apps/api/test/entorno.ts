import { Test } from '@nestjs/testing';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import postgres from 'postgres';
import request from 'supertest';

const URL_BASE = process.env.TEST_DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:54329/turnos_test';
const MIGRACIONES = new URL('../../../supabase/migrations/', import.meta.url);

/** Levanta la API contra un Postgres real y un Supabase Auth simulado */
export async function levantar() {
  // Los tests borran todo: que nunca apunten a una base que no sea local
  if (!['localhost', '127.0.0.1'].includes(new URL(URL_BASE).hostname)) throw new Error('TEST_DATABASE_URL tiene que ser local');
  const sql = postgres(URL_BASE, { onnotice: () => {} });
  await sql.unsafe(`
    drop schema if exists public cascade; drop schema if exists auth cascade; drop schema if exists extensions cascade;
    create schema public; create schema auth; create schema extensions;
    create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
  `);
  for (const f of readdirSync(MIGRACIONES).sort()) await sql.unsafe(readFileSync(new URL(f, MIGRACIONES), 'utf8'));

  const { publicKey, privateKey } = await generateKeyPair('ES256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'prueba', alg: 'ES256' };
  const invitados: string[] = [];
  const auth = createServer(async (req, res) => {
    const responder = (estado: number, datos: unknown) =>
      res.writeHead(estado, { 'content-type': 'application/json' }).end(JSON.stringify(datos));
    if (req.url?.includes('jwks')) return responder(200, { keys: [jwk] });
    if (req.headers.authorization !== 'Bearer clave-secreta') return responder(401, { msg: 'sin permiso' });
    if (req.method === 'GET') return responder(200, { id: req.url!.split('/').at(-1) });
    let cuerpo = '';
    for await (const parte of req) cuerpo += parte;
    if (req.method === 'DELETE') {
      await sql`delete from auth.users where id = ${req.url!.split('/').at(-1)!}`;
      return responder(200, {});
    }
    const { email } = JSON.parse(cuerpo) as { email: string };
    if (email.startsWith('falla')) return responder(500, { msg: 'sin servidor de correo' });
    if ((await sql`select 1 from auth.users where email = ${email}`).length) {
      return responder(422, { error_code: 'email_exists', msg: 'ya existe' });
    }
    invitados.push(email);
    responder(200, { id: randomUUID(), email });
  });
  await new Promise<void>((ok) => auth.listen(0, '127.0.0.1', ok));
  const urlAuth = `http://127.0.0.1:${(auth.address() as AddressInfo).port}`;

  process.env.DATABASE_URL = URL_BASE;
  process.env.SUPABASE_URL = urlAuth;
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'clave-secreta';
  delete process.env.SUPABASE_JWT_SECRET;
  const { AppModule } = await import('../src/app.module.js');
  const app = (await Test.createTestingModule({ imports: [AppModule] }).compile()).createNestApplication();
  await app.listen(0);
  const http = request(app.getHttpServer());

  const usuario = async (nombre: string, correo?: string) => {
    const id = randomUUID();
    const email = correo ?? `${id}@prueba.com`;
    await sql`insert into auth.users values (${id}, ${email}, ${sql.json({ nombre, telefono: '2284 000000' })})`;
    const token = (vence = '1h', aud = 'authenticated') =>
      new SignJWT({ email })
        .setProtectedHeader({ alg: 'ES256', kid: 'prueba' })
        .setSubject(id)
        .setIssuer(`${urlAuth}/auth/v1`)
        .setAudience(aud)
        .setExpirationTime(vence)
        .sign(privateKey);
    const t = await token();
    const con = (r: request.Test) => r.set('Authorization', `Bearer ${t}`);
    return {
      id,
      email,
      token,
      get: (u: string) => con(http.get(u)),
      post: (u: string, b: object = {}) => con(http.post(u)).send(b),
      patch: (u: string, b: object) => con(http.patch(u)).send(b),
      put: (u: string, b: object) => con(http.put(u)).send(b),
      delete: (u: string) => con(http.delete(u)),
    };
  };

  return {
    app,
    http,
    sql,
    usuario,
    invitados,
    async cerrar() {
      await app.close();
      await sql.end();
      auth.close();
    },
  };
}
