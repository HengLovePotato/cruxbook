import { DataSource } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { dataSourceOptions } from '../src/database/data-source.js';
import { TEST_DATABASE_URL } from './global-setup.js';

let ds: DataSource;
beforeAll(async () => {
  ds = new DataSource(dataSourceOptions(TEST_DATABASE_URL));
  await ds.initialize();
});
afterAll(async () => {
  await ds.destroy();
});

describe('schema', () => {
  it('matches the entities exactly (no drift between entities and migrations)', async () => {
    const sql = await ds.driver.createSchemaBuilder().log();
    expect(sql.upQueries.map((q) => q.query)).toEqual([]);
  });

  it('can roll every migration back and forward again', async () => {
    const count = ds.migrations.length;
    for (let i = 0; i < count; i++) await ds.undoLastMigration({ transaction: 'each' });
    const tables = await ds.query(
      `SELECT count(*)::int AS n FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name <> 'typeorm_migrations'`,
    );
    expect(tables[0].n).toBe(0);
    const applied = await ds.runMigrations({ transaction: 'each' });
    expect(applied).toHaveLength(count);
  });
});
