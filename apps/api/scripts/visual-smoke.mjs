import { spawn } from "node:child_process";
import { execSync } from "node:child_process";
import { chromium } from "playwright";

const PREVIEW_URL = "http://127.0.0.1:4173";
const OUTPUT_ROOT = "C:/Users/Usuario/AppData/Local/Temp/opencode";
const preview = spawn(
  "pnpm --filter @invoice/web exec vite preview --host 127.0.0.1 --port 4173 --strictPort",
  { shell: true, stdio: "inherit" }
);
const api = spawn("pnpm --filter @invoice/api start", {
  shell: true,
  stdio: "inherit"
});

async function waitForServer() {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const response = await fetch(PREVIEW_URL);
      const health = await fetch("http://127.0.0.1:4000/api/health");
      if (response.ok && health.ok) return;
    } catch {
      // The preview server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("Vite preview did not start");
}

try {
  await waitForServer();
  const browser = await chromium.launch({ headless: true });
  try {
    for (const viewport of [
      { name: "desktop", width: 1440, height: 1000 },
      { name: "mobile", width: 390, height: 844 }
    ]) {
      const page = await browser.newPage({ viewport });
      await page.goto(PREVIEW_URL, { waitUntil: "networkidle" });
      await page.screenshot({
        path: `${OUTPUT_ROOT}/invoice-${viewport.name}.png`,
        fullPage: true
      });
      await page.close();
    }
  } finally {
    await browser.close();
  }
} finally {
  for (const processId of [preview.pid, api.pid]) {
    if (!processId) continue;
    try {
      execSync(`taskkill /PID ${processId} /T /F`, { shell: "cmd.exe", stdio: "ignore" });
    } catch {
      // The child already exited.
    }
  }
}
