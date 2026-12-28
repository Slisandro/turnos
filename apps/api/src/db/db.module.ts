import { Global, Inject, Module, type OnApplicationShutdown } from '@nestjs/common';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { CONFIG, leerConfig, type Config } from '../config.js';

export const DB = Symbol('DB');
export type Db = PostgresJsDatabase;
const SQL = Symbol('SQL');

@Global()
@Module({
  providers: [
    { provide: CONFIG, useFactory: leerConfig },
    {
      provide: SQL,
      inject: [CONFIG],
      useFactory: (c: Config) => {
        const local = ['localhost', '127.0.0.1'].includes(new URL(c.DATABASE_URL).hostname);
        // prepare: false permite usar también el pooler en modo transacción
        return postgres(c.DATABASE_URL, { prepare: false, max: 10, ssl: local ? false : 'require' });
      },
    },
    { provide: DB, inject: [SQL], useFactory: (sql: postgres.Sql): Db => drizzle(sql) },
  ],
  exports: [CONFIG, DB],
})
export class DbModule implements OnApplicationShutdown {
  constructor(@Inject(SQL) private readonly sql: postgres.Sql) {}
  async onApplicationShutdown() {
    await this.sql.end({ timeout: 5 });
  }
}
