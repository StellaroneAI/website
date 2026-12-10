# AWS Amplify deployment

The app uses TanStack Start server-side rendering and API routes. Deploy it as
an Amplify Hosting SSR app, not as a static SPA. `amplify.yml` builds the Nitro
`aws_amplify` deployment bundle; do not add a catch-all SPA rewrite, which would
intercept server functions and chat requests. Use Node.js 22 for the Amplify
build image and the SSR runtime. Connect the repository and branch in Amplify,
and set `APP_SECRET_ID` to the Secrets Manager secret ARN and `APP_AWS_REGION`
to its AWS region in Amplify build environment variables. These are non-secret
identifiers compiled into the server bundle; rebuild when either changes.

## Server configuration

Create a Secrets Manager **JSON string** in the same region with:

```json
{
  "SUPABASE_URL": "https://YOUR-PROJECT.supabase.co",
  "SUPABASE_SERVICE_ROLE_KEY": "YOUR-SERVER-ONLY-KEY",
  "OPENAI_API_KEY": "YOUR-OPENAI-KEY",
  "OPENAI_MODEL": "gpt-4.1-mini",
  "SES_FROM": "noreply@example.com",
  "SES_TO": "enquiries@example.com"
}
```

The Supabase fields are required for enquiries and the chat access-pause state.
The OpenAI key is required for chat; the model defaults to `gpt-4.1-mini`.
Both SES addresses are required for email notifications. Secrets are retrieved
at runtime and cached for five minutes. Never put secrets in `VITE_` variables,
Amplify build variables, the repository, or frontend code.

Configure an Amplify **SSR compute role** (not only the build service role).
Attach it at the branch level, especially when using pull-request previews, and
enable SSR app logs in Amplify's advanced deployment settings.
Grant it `secretsmanager:GetSecretValue` on the specific secret and, if using a
customer-managed KMS key, `kms:Decrypt` on that key. Grant `ses:SendEmail` for
the verified sender identity in the configured region. Verify the SES sender;
while SES is in sandbox mode, verify the recipient as well or request production
access. Sending notifications is best-effort: a failure is logged and the saved
enquiry remains in the database. Monitor SSR logs and SES delivery/bounces.

Supabase and OpenAI remain external services by design. The supplied SQL files
in `drizzle/migrations` define the required tables, grants and RLS. If moving to
an independently managed Supabase project, migrate existing enquiry and access
state data securely before switching the secret; do not run the creation
migrations again against an existing schema. Use the server-only service role
key, restrict access to that key and database, and confirm the three tables are
not accessible to anonymous clients. The SQL files alone do not migrate data.

`ai_access_state` persists 402/403 access pauses. After the owner restores
provider access, delete the `enquiry-chat` row using a trusted database
administrator connection; a new visitor action is required to retry. There is no
public reset endpoint.

## Verification

After deployment, verify the home page and a deep link, static assets, 404,
contact submission and persisted database row, SES delivery, chat streaming,
and chat enquiry submission. Check browser and SSR logs for errors; do not use
real patient or sensitive health information for test data. These checks require
the actual AWS account, verified SES identity, Supabase database and OpenAI key.

For local development, create an ignored `.env.local` with the same keys as the
JSON above plus `APP_AWS_REGION`, provide AWS credentials for SES, then run
`node --env-file=.env.local node_modules/vite/bin/vite.js`. Without
`APP_SECRET_ID`, server configuration is read from the process environment.
For local builds, run `npm ci --legacy-peer-deps` and `npm run build`.

AWS references: [SSR compute role](https://docs.aws.amazon.com/amplify/latest/userguide/amplify-SSR-compute-role.html),
[deployment specification](https://docs.aws.amazon.com/amplify/latest/userguide/ssr-deployment-specification.html).
