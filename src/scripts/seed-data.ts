import type { PrismaClient } from '@prisma/client';

// The development data, shared by `npm run seed` and its integration spec. Synthetic values only, never a copy of
// production data. Each record is upserted by a unique key, so a second run changes nothing. Returns how many
// records of each kind the seed guarantees, for the log line of the script.
export async function seedData(prisma: PrismaClient): Promise<Record<string, number>> {
  const created: Record<string, number> = {};

  // @template:example:start
  const examples = [
    { name: 'First example', description: 'Created by npm run seed' },
    { name: 'Second example', description: null },
  ];

  for (const example of examples) {
    await prisma.example.upsert({ where: { name: example.name }, create: example, update: {} });
  }

  created.examples = examples.length;
  // @template:example:end

  return created;
}
