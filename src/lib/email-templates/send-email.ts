import * as React from "react";
import { render } from "@react-email/render";
import { SendEmailCommand, SESv2Client } from "@aws-sdk/client-sesv2";
import { getAwsRegion, getServerConfig } from "@/server/config.server";
import { TEMPLATES } from "./registry";

export async function sendTemplateEmail(
  templateName: string,
  templateData: Record<string, unknown>,
) {
  const template = TEMPLATES[templateName];
  if (!template) throw new Error(`Unknown email template: ${templateName}`);
  const config = await getServerConfig();
  if (!config.SES_FROM || !config.SES_TO) throw new Error("SES_FROM and SES_TO are required");
  const element = React.createElement(template.component, templateData);
  const [html, text] = await Promise.all([render(element), render(element, { plainText: true })]);
  const subject =
    typeof template.subject === "function" ? template.subject(templateData) : template.subject;
  await new SESv2Client({ region: getAwsRegion() }).send(
    new SendEmailCommand({
      FromEmailAddress: config.SES_FROM,
      Destination: { ToAddresses: [config.SES_TO] },
      Content: {
        Simple: {
          Subject: { Data: subject, Charset: "UTF-8" },
          Body: { Html: { Data: html, Charset: "UTF-8" }, Text: { Data: text, Charset: "UTF-8" } },
        },
      },
    }),
  );
}
