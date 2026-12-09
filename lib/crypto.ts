import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { getSettingsKey } from "@/lib/env";

// AES-256-GCM. Format: v1:<iv base64>:<tag base64>:<daten base64>

export function encryptSecret(plain: string, key: Buffer = getSettingsKey()): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64"), cipher.getAuthTag().toString("base64"), data.toString("base64")].join(":");
}

export function decryptSecret(payload: string, key: Buffer = getSettingsKey()): string {
  const [version, iv, tag, data] = payload.split(":");
  if (version !== "v1" || !iv || !tag || !data) throw new Error("Unbekanntes Format des verschlüsselten Werts.");
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64"));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64")), decipher.final()]).toString("utf8");
}
