import 'dotenv/config';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import argon2 from 'argon2';
import { z } from 'zod';
import { prisma } from '../db';
async function main() {
  const rl = createInterface({ input: stdin, output: stdout });
  try {
    const email = z
      .string()
      .email()
      .transform((v) => v.toLowerCase())
      .parse(await rl.question('Admin email: '));
    console.log(
      'Set ADMIN_CREATE_PASSWORD in your shell (never pass passwords as CLI arguments).',
    );
    const password = z
      .string()
      .min(12)
      .max(256)
      .parse(process.env.ADMIN_CREATE_PASSWORD);
    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    await prisma.adminUser.create({
      data: { email, passwordHash, role: 'ADMIN' },
    });
    console.log('Admin created.');
  } finally {
    rl.close();
    await prisma.$disconnect();
  }
}
main().catch(() => {
  console.error(
    'Admin creation failed. Use a valid email, a unique account and a password of at least 12 characters.',
  );
  process.exitCode = 1;
});
