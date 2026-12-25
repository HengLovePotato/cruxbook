// Migrations are registered explicitly (no glob) so they load the same way from TypeScript
// sources, the compiled dist/ folder and the test runner. Append new ones in order.
import { Init1798232052133 } from './1798232052133-Init.js';

export const MIGRATIONS = [Init1798232052133];
