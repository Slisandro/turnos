import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { existsSync } from 'node:fs';
import { AppModule } from './app.module.js';
import { CONFIG, type Config } from './config.js';

if (existsSync('.env')) process.loadEnvFile('.env');

const app = await NestFactory.create<NestExpressApplication>(AppModule);
const config = app.get<Config>(CONFIG);
app.enableCors({ origin: config.CORS_ORIGINS });
app.set('trust proxy', config.TRUST_PROXY);
app.enableShutdownHooks();
await app.listen(config.PORT);
console.log(`API lista en http://localhost:${config.PORT}`);
