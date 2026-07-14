import { PrismaClient } from '@prisma/client';

/**
 * Prisma Singleton
 * Using a single PrismaClient instance prevents connection pool exhaustion
 * and MySQL lock contention caused by multiple parallel client instances.
 */
const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
});

export default prisma;
