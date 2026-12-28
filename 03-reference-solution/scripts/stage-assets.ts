import { cpSync, mkdirSync } from "node:fs";
mkdirSync("public/data", { recursive: true });
for (const file of [
  "manifest",
  "servers",
  "metrics",
  "config",
  "alerts",
  "actions",
  "scenarios",
])
  cpSync(
    "../02-input-assets/data/" + file + ".json",
    "public/data/" + file + ".json",
  );
mkdirSync("public/service-data", { recursive: true });
for (const name of [
  "services",
  "service-alerts",
  "service-metrics",
  "service-manifest",
]) {
  cpSync(
    "../02-input-assets/service-data/" + name + ".json",
    "public/service-data/" + name + ".json",
  );
}
