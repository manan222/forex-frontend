import { defineConfig, loadEnv } from "vite";

function apiProxy(target) {
  return {
    "/api": {
      target,
      changeOrigin: true,
      secure: true,
      cookieDomainRewrite: "",
      configure(proxy) {
        proxy.on("proxyRes", (proxyRes) => {
          const cookies = proxyRes.headers["set-cookie"];
          if (!cookies) return;
          proxyRes.headers["set-cookie"] = cookies.map((cookie) =>
            cookie
              .replace(/;\s*Domain=[^;]*/gi, "")
              .replace(/;\s*Secure/gi, "")
              .replace(/;\s*SameSite=None/gi, "; SameSite=Lax"),
          );
        });
      },
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const api = env.VITE_API_BASE_URL || "https://demo1.hateemtech.com/api/";
  const target = new URL(api).origin;
  const proxy = apiProxy(target);
  return {
    server: { proxy },
    preview: { proxy },
  };
});
