import { buildApp } from './app.ts';
import env from './config.ts';

const app = await buildApp();
// 0.0.0.0 so a phone on the same Wi-Fi can reach the API
await app.listen({ port: env.PORT, host: '0.0.0.0' });
