// Side-effect module: load apps/api/.env for local development when it exists.
// In Docker and CI the variables come from the real environment instead.
import { existsSync } from 'node:fs';

if (existsSync('.env')) process.loadEnvFile('.env');
