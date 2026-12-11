import { test } from "node:test";
import assert from "node:assert/strict";
import { getAwsRegion, getServerConfig } from "./config.server";

test("runtime region is used when the build-time value is empty", () => {
  const previous = process.env["APP_AWS_REGION"];
  Object.defineProperty(globalThis, "__APP_AWS_REGION__", { value: "", configurable: true });
  try {
    process.env["APP_AWS_REGION"] = "ap-southeast-2";
    assert.equal(getAwsRegion(), "ap-southeast-2");
  } finally {
    Reflect.deleteProperty(globalThis, "__APP_AWS_REGION__");
    if (previous === undefined) delete process.env["APP_AWS_REGION"];
    else process.env["APP_AWS_REGION"] = previous;
  }
});

test("local server config requires private database settings and does not expose their values in errors", async () => {
  const saved = { ...process.env };
  try {
    delete process.env["APP_SECRET_ID"];
    process.env["SUPABASE_URL"] = "not-a-url";
    process.env["SUPABASE_SERVICE_ROLE_KEY"] = "fixture-secret-value";
    await assert.rejects(getServerConfig(), (error: Error) => {
      assert.match(error.message, /SUPABASE_URL/);
      assert.doesNotMatch(error.message, /fixture-secret-value/);
      return true;
    });

    process.env["SUPABASE_URL"] = "https://example.supabase.co";
    delete process.env["OPENAI_API_KEY"];
    delete process.env["SES_FROM"];
    delete process.env["SES_TO"];
    const config = await getServerConfig();
    assert.equal(config.SUPABASE_SERVICE_ROLE_KEY, "fixture-secret-value");
    assert.equal(config.OPENAI_API_KEY, undefined);
  } finally {
    process.env = saved;
  }
});
