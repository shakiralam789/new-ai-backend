import path from 'node:path';
import 'dotenv/config';
import { defineConfig } from 'prisma/config';

const dbUrl = process.env.DATABASE_URL || 'postgresql://bir_user:bir_password@localhost:5433/bir_db';

export default defineConfig({
  earlyAccess: true,
  schema: path.join(import.meta.dirname, 'prisma', 'schema.prisma'),
  datasource: {
    url: dbUrl,
  },
  migrations: {
    seed: 'npx tsx ./prisma/seed.ts',
  },
  migrate: {
    async url() {
      return dbUrl;
    },
  },
});
