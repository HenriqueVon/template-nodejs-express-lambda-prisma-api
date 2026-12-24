// Creates the development data in the database of DATABASE_URL: `npm run seed`. It refuses to run with
// NODE_ENV=production, prints only counts, and can run again: it creates only what is missing.
import { env } from '@config/env';
import { prisma } from '@services/database/prisma/prisma.client';
import { errorFields, logger } from '@shared/logging/logger';
import { seedData } from './seed-data';

async function main() {
  if (env.nodeEnv === 'production') {
    throw new Error('The seed does not run with NODE_ENV=production');
  }

  const created = await seedData(prisma);

  logger.info('seed_done', created);
}

main()
  .catch((error) => {
    logger.error('seed_failed', errorFields(error));
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
