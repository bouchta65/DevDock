import { randomBytes, createHash, scrypt, timingSafeEqual } from "node:crypto";
import { z } from "zod";
export const credentials = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_-]{3,32}$/),
  password: z.string().min(12).max(128),
});
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
export const secret = () => randomBytes(32).toString("hex");
export async function passwordHash(password: string, salt = secret()) {
  const key = await new Promise<Buffer>((resolve, reject) =>
    scrypt(
      password,
      salt,
      64,
      { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 },
      (err, key) => (err ? reject(err) : resolve(key)),
    ),
  );
  return salt + ":" + key.toString("hex");
}
export async function matches(password: string, hash?: string) {
  const value = await passwordHash(password, hash?.split(":")[0]);
  return !!hash && timingSafeEqual(Buffer.from(value), Buffer.from(hash));
}
