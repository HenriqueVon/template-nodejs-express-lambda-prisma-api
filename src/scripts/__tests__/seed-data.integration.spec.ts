import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { prisma } from '@services/database/prisma/prisma.client';
import { closeDatabase, resetDatabase } from '../../test/integration/database';
import { seedData } from '../seed-data';

describe('seedData (PostgreSQL)', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await closeDatabase();
  });

  it('should create the development data, and change nothing when it runs again', async () => {
    const first = await seedData(prisma);
    const second = await seedData(prisma);

    expect(second).toEqual(first);
    // @template:example:start
    expect(first).toEqual({ examples: 2 });
    expect(await prisma.example.count()).toBe(2);
    // @template:example:end
  });
});
