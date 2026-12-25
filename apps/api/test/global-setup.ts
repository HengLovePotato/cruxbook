/** Recreates the test database schema and applies every migration once per test run. */
import '../src/config/load-env.js';
import { DataSource } from 'typeorm';
import { dataSourceOptions } from '../src/database/data-source.js';

export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://cruxbook:cruxbook@localhost:5432/cruxbook_test';

export default async function setup() {
  if (TEST_DATABASE_URL === process.env.DATABASE_URL) {
    throw new Error('TEST_DATABASE_URL must point at a separate database: the tests wipe it.');
  }
  const ds = new DataSource(dataSourceOptions(TEST_DATABASE_URL));
  await ds.initialize();
  await ds.query('DROP SCHEMA public CASCADE');
  await ds.query('CREATE SCHEMA public');
  await ds.runMigrations({ transaction: 'each' });
  await ds.destroy();
}
