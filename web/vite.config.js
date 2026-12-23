import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

const envDir = fileURLToPath(new URL("../", import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, envDir, "");
  const server = {};

  if (env.FRONTEND_BIND_ADDRESS) server.host = env.FRONTEND_BIND_ADDRESS;
  if (env.FRONTEND_PORT) server.port = Number(env.FRONTEND_PORT);
  if (env.BACKEND_PUBLIC_HOST && env.BACKEND_PORT) {
    server.proxy = {
      "/api": `http://${env.BACKEND_PUBLIC_HOST}:${env.BACKEND_PORT}`
    };
  }

  return {
    envDir,
    plugins: [react()],
    server
  };
});
