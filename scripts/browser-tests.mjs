import { preview } from "vite";
import { spawn } from "node:child_process";
import { readdir } from "node:fs/promises";

// Use a separate local origin so smoke tests cannot touch an open demo workspace.
const server = await preview({ preview: { host: "127.0.0.1", port: 4174 } });
try {
  const URL = server.resolvedUrls.local[0];
  const suites = (await readdir("tests/browser")).filter(
    (name) => name.endsWith(".mjs") && name !== "url.mjs",
  );
  for (const name of suites.sort()) {
    console.log("Running", name);
    await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, ["tests/browser/" + name], {
        env: { ...process.env, URL },
        stdio: "inherit",
      });
      child.on("error", reject);
      child.on("exit", (code) =>
        code === 0 ? resolve() : reject(new Error(name + " failed")),
      );
    });
  }
} finally {
  await server.close();
}
 