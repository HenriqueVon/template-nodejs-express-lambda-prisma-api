import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import { prisma } from '@services/database/prisma/prisma.client';
import { closeDatabase } from '../../../test/integration/database';
import { PrismaTransactionRunner } from '../prisma-transaction-runner';
import { asClient, type Transaction } from '../transaction';

// The runner against PostgreSQL, on a table of its own, so the spec does not depend on any module: what the
// work writes through asClient(tx) is committed together when it returns and rolled back together when it throws.
const TABLE = 'transaction_runner_spec';

const runner = new PrismaTransactionRunner();

async function insert(name: string, tx?: Transaction) {
  await asClient(tx).$executeRawUnsafe(`INSERT INTO ${TABLE} (name) VALUES ($1)`, name);
}

async function names() {
  const rows = await prisma.$queryRawUnsafe<{ name: string }[]>(`SELECT name FROM ${TABLE} ORDER BY name`);
  return rows.map((row) => row.name);
}

describe('PrismaTransactionRunner (PostgreSQL)', () => {
  beforeAll(async () => {
    await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS ${TABLE} (name text PRIMARY KEY)`);
  });

  beforeEach(async () => {
    await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${TABLE}`);
  });

  afterAll(async () => {
    await prisma.$executeRawUnsafe(`DROP TABLE IF EXISTS ${TABLE}`);
    await closeDatabase();
  });

  it('should commit every write of the work when it returns, and return its value', async () => {
    const result = await runner.run(async (tx) => {
      await insert('first', tx);
      await insert('second', tx);
      return 'done';
    });

    expect(result).toBe('done');
    expect(await names()).toEqual(['first', 'second']);
  });

  it('should roll back every write of the work when it throws, and rethrow the error', async () => {
    const failure = runner.run(async (tx) => {
      await insert('first', tx);
      throw new Error('business rule failed');
    });

    await expect(failure).rejects.toThrow('business rule failed');
    expect(await names()).toEqual([]);
  });

  it('should roll back the earlier writes when a later one violates a constraint', async () => {
    const failure = runner.run(async (tx) => {
      await insert('first', tx);
      await insert('first', tx);
    });

    await expect(failure).rejects.toThrow();
    expect(await names()).toEqual([]);
  });

  it('should not see an uncommitted write from outside the transaction', async () => {
    let seenOutside: string[] = [];

    await runner.run(async (tx) => {
      await insert('inside', tx);
      seenOutside = await names();
    });

    expect(seenOutside).toEqual([]);
    expect(await names()).toEqual(['inside']);
  });

  it('should use the shared client when a repository receives no transaction', async () => {
    await insert('outside');

    expect(await names()).toEqual(['outside']);
  });
});
