import { compare, hash } from "bcryptjs";
import { databaseMessage, query } from "./db";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type Account = {
  id: string;
  email: string;
  name: string;
};

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function validateNewAccount(input: { name: string; email: string; password: string }): string | null {
  if (input.name.trim().length > 80) return "Name must be 80 characters or fewer.";
  const email = normalizeEmail(input.email);
  if (!EMAIL.test(email) || email.length > 254) return "Enter a valid email address.";
  if (input.password.length < 8 || input.password.length > 200) {
    return "Password must be 8 to 200 characters.";
  }
  return null;
}

export async function createAccount(input: { name: string; email: string; password: string }): Promise<Account> {
  const problem = validateNewAccount(input);
  if (problem) throw new Error(problem);
  const email = normalizeEmail(input.email);
  const name = input.name.trim() || email.split("@")[0] || "Collector";
  const passwordHash = await hash(input.password, 10);
  try {
    const result = await query<Account>(
      `INSERT INTO users (id, email, name, password_hash)
       VALUES ($1, $2, $3, $4)
       RETURNING id, email, name`,
      [crypto.randomUUID(), email, name, passwordHash],
    );
    return result.rows[0];
  } catch (error) {
    throw new Error(databaseMessage(error));
  }
}

export async function verifyPassword(emailInput: string, password: string): Promise<Account | null> {
  const email = normalizeEmail(emailInput);
  if (!email || !password) return null;
  let result;
  try {
    result = await query<{ id: string; email: string; name: string; password_hash: string }>(
      `SELECT id, email, name, password_hash FROM users WHERE email = $1`,
      [email],
    );
  } catch (error) {
    throw new Error(databaseMessage(error));
  }
  const row = result.rows[0];
  if (!row) return null;
  const matches = await compare(password, row.password_hash);
  if (!matches) return null;
  return { id: row.id, email: row.email, name: row.name };
}
