import readline from 'node:readline';
import { ZodError } from 'zod';
import { getEnv } from '../config/env';
import { disconnectDatabase, prisma } from '../core/database/prisma';
import { bootstrapSuperAdmin } from './bootstrap-admin';

function promptText(rl: readline.Interface, label: string): Promise<string> {
  return new Promise((resolve) => {
    rl.question(label, (answer) => resolve(answer));
  });
}

function promptMaskedPassword(label: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    const stdout = process.stdout;

    if (!stdin.isTTY) {
      reject(new Error('Interactive TTY is required to securely enter a password'));
      return;
    }

    stdout.write(label);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');

    let password = '';

    const cleanup = () => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.removeListener('data', onData);
    };

    const onData = (chunk: string) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') {
          stdout.write('\n');
          cleanup();
          resolve(password);
          return;
        }
        if (ch === '\u0003') {
          stdout.write('\n');
          cleanup();
          reject(new Error('Aborted by user'));
          return;
        }
        if (ch === '\u007f' || ch === '\b') {
          if (password.length > 0) {
            password = password.slice(0, -1);
            stdout.write('\b \b');
          }
          continue;
        }
        password += ch;
        stdout.write('*');
      }
    };

    stdin.on('data', onData);
  });
}

async function main(): Promise<void> {
  getEnv();

  const existingCount = await prisma.user.count({ where: { role: 'SUPER_ADMIN' } });
  if (existingCount > 0) {
    console.error(
      'Error: A Super Admin already exists in the database. Bootstrap aborted to prevent duplicate administrators.',
    );
    process.exitCode = 1;
    return;
  }

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  try {
    process.stdout.write('\nSnapScan — Bootstrap Initial Super Admin\n\n');
    const fullName = await promptText(rl, 'Full name: ');
    const email = await promptText(rl, 'Email address: ');
    rl.close();

    const password = await promptMaskedPassword('Password (min 12 chars): ');
    const confirmPassword = await promptMaskedPassword('Confirm password: ');

    if (password !== confirmPassword) {
      console.error('\nError: Passwords do not match.');
      process.exitCode = 1;
      return;
    }

    const admin = await bootstrapSuperAdmin({ fullName, email, password }, prisma);
    process.stdout.write(
      `\nSuper Admin created successfully: ${admin.fullName} <${admin.email}> (${admin.id})\n`,
    );
  } catch (error) {
    rl.close();
    if (error instanceof ZodError) {
      console.error('\nValidation error:');
      for (const issue of error.issues) {
        console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
      }
    } else if (error instanceof Error) {
      console.error(`\nError: ${error.message}`);
    } else {
      console.error('\nUnexpected error while creating Super Admin.');
    }
    process.exitCode = 1;
  } finally {
    await disconnectDatabase();
  }
}

void main();
