import { defineConfig } from "vite";
import { nitro } from "nitro/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig(({ command }) => ({
  define: {
    __APP_SECRET_ID__: JSON.stringify(process.env["APP_SECRET_ID"] ?? ""),
    __APP_AWS_REGION__: JSON.stringify(process.env["APP_AWS_REGION"] ?? ""),
  },
  plugins: [
    tsconfigPaths(),
    tailwindcss(),
    ...(command === "build"
      ? [nitro({ preset: "aws_amplify", awsAmplify: { runtime: "nodejs22.x" } })]
      : []),
    tanstackStart({ server: { entry: "server" } }),
    react(),
  ],
}));
