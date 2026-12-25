/**
 * Applies pending migrations: `npm run db:migrate` (or `node dist/database/migrate.js`).
 * With --revert it rolls back the most recent migration instead.
 */
import dataSource from './data-source.js';

await dataSource.initialize();
if (process.argv.includes('--revert')) {
  await dataSource.undoLastMigration({ transaction: 'each' });
  console.info('Reverted the most recent migration.');
} else {
  const applied = await dataSource.runMigrations({ transaction: 'each' });
  console.info(
    applied.length
      ? `Applied ${applied.length} migration(s): ${applied.map((m) => m.name).join(', ')}`
      : 'Database is up to date.',
  );
}
await dataSource.destroy();
