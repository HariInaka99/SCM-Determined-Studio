import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const explicitFiles = process.argv.slice(2);
const shotsDir = path.resolve("tests/e2e/__shots__");

const targetFiles =
  explicitFiles.length > 0
    ? explicitFiles
    : fs.existsSync(shotsDir)
      ? fs
          .readdirSync(shotsDir)
          .filter((name) => name.toLowerCase().endsWith(".png"))
          .sort()
          .map((name) => path.join(shotsDir, name))
      : [];

if (targetFiles.length === 0) {
  console.log(
    "check:color-share: belum ada tangkapan layar PNG di tests/e2e/__shots__/ (dibuat pada P1-05); uji sintetis berjalan di npm run test.",
  );
  process.exit(0);
}

const result = spawnSync(
  process.execPath,
  [path.resolve("scripts/check-color-share.mjs"), ...targetFiles],
  { stdio: "inherit" },
);

process.exit(result.status ?? 1);
