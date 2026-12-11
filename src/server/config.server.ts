import { GetSecretValueCommand, SecretsManagerClient } from "@aws-sdk/client-secrets-manager";
import { z } from "zod";

const configSchema = z.object({
  SUPABASE_URL: z.string().url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  OPENAI_API_KEY: z.string().min(1).optional(),
  OPENAI_MODEL: z.string().min(1).optional(),
  SES_FROM: z.string().email().optional(),
  SES_TO: z.string().email().optional(),
});

export type ServerConfig = z.infer<typeof configSchema>;
declare const __APP_SECRET_ID__: string;
declare const __APP_AWS_REGION__: string;

let cached: { value: ServerConfig; expires: number } | undefined;

export async function getServerConfig(): Promise<ServerConfig> {
  if (cached && cached.expires > Date.now()) return cached.value;

  const secretId =
    (typeof __APP_SECRET_ID__ === "undefined" ? "" : __APP_SECRET_ID__) ||
    process.env["APP_SECRET_ID"];
  let value: unknown;
  if (secretId) {
    const region = getAwsRegion();
    if (!region) throw new Error("APP_AWS_REGION is required");
    const result = await new SecretsManagerClient({ region }).send(
      new GetSecretValueCommand({ SecretId: secretId }),
    );
    if (!result.SecretString) throw new Error("Application secret must be a JSON string");
    try {
      value = JSON.parse(result.SecretString);
    } catch {
      throw new Error("Application secret must contain valid JSON");
    }
  } else {
    value = process.env;
  }

  const parsed = configSchema.safeParse(value);
  if (!parsed.success) {
    throw new Error(
      `Invalid server configuration: ${parsed.error.issues.map((issue) => issue.path.join(".")).join(", ")}`,
    );
  }
  cached = { value: parsed.data, expires: Date.now() + 5 * 60_000 };
  return cached.value;
}

export function getAwsRegion(): string {
  const region =
    (typeof __APP_AWS_REGION__ === "undefined" ? "" : __APP_AWS_REGION__) ||
    process.env["APP_AWS_REGION"] ||
    process.env["AWS_REGION"];
  if (!region) throw new Error("APP_AWS_REGION is required");
  return region;
}
