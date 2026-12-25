import bcrypt from "bcryptjs";
import { passwordSchema } from "@/lib/validation";

const rounds = (): number => {
  const value = Number(process.env.BCRYPT_ROUNDS ?? 12);
  return Math.min(15, Math.max(4, Number.isFinite(value) ? value : 12));
};

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, rounds());
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

let dummyHash: string | null = null;

export async function getDummyHash(): Promise<string> {
  if (!dummyHash) dummyHash = await bcrypt.hash("timing-equalizer-placeholder", rounds());
  return dummyHash;
}

export { passwordSchema };