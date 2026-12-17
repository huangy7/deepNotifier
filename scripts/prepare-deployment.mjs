import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const [deploymentDir, outputFile] = process.argv.slice(2);

if (!deploymentDir || !outputFile) {
  console.error(
    "Usage: node scripts/prepare-deployment.mjs <deployment-directory> <output-file>",
  );
  process.exit(2);
}

const updaterPath = path.join(deploymentDir, "updater.json");
let updater;

try {
  updater = JSON.parse(await readFile(updaterPath, "utf8"));
} catch (error) {
  console.error(`Cannot read ${updaterPath}: ${error.message}`);
  process.exit(1);
}

if (!updater || typeof updater !== "object" || Array.isArray(updater)) {
  console.error(`${updaterPath} must contain a JSON object`);
  process.exit(1);
}

if (
  !Array.isArray(updater.endpoints) ||
  updater.endpoints.length === 0 ||
  updater.endpoints.some((endpoint) => typeof endpoint !== "string" || !endpoint.trim())
) {
  console.error(`${updaterPath}: endpoints must be a non-empty string array`);
  process.exit(1);
}

for (const endpoint of updater.endpoints) {
  let url;
  try {
    url = new URL(endpoint);
  } catch {
    console.error(`${updaterPath}: invalid updater endpoint URL`);
    process.exit(1);
  }
  const allowHttp = updater.dangerousInsecureTransportProtocol === true;
  if (url.protocol !== "https:" && !(allowHttp && url.protocol === "http:")) {
    console.error(
      `${updaterPath}: updater endpoints must use HTTPS, or set dangerousInsecureTransportProtocol to true for HTTP`,
    );
    process.exit(1);
  }
  if (url.protocol === "http:") {
    console.warn(`WARNING: insecure HTTP updater endpoint enabled: ${endpoint}`);
  }
}

const createUpdaterArtifacts = Boolean(
  process.env.TAURI_SIGNING_PRIVATE_KEY || process.env.TAURI_SIGNING_PRIVATE_KEY_PATH,
);
const tauriConfig = {
  plugins: { updater },
  ...(createUpdaterArtifacts ? { bundle: { createUpdaterArtifacts: true } } : {}),
};
await mkdir(path.dirname(outputFile), { recursive: true });
await writeFile(outputFile, `${JSON.stringify(tauriConfig, null, 2)}\n`, "utf8");
console.log(`Prepared updater build config: ${outputFile}`);
