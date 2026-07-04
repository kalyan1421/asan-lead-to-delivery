import { PrismaClient } from '@prisma/client';

// Single shared client for the worker process. Schema is owned by apps/api;
// `prisma generate` (run there) produces the client into the shared node_modules.
export const prisma = new PrismaClient();
