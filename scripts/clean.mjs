import { rmSync } from "node:fs";
import { resolve } from "node:path";

for (const target of ["dist"]) {
  rmSync(resolve(process.cwd(), target), { recursive: true, force: true });
}
