import { isAbsolute, resolve } from "node:path";
import { dts } from "rollup-plugin-dts";

const external = (id) =>
  !id.startsWith(".") && !isAbsolute(id) && !id.startsWith("\0");

export default {
  input: resolve("dist/index.d.ts"),
  output: {
    file: resolve("dist/index.bundled.d.ts"),
    format: "es"
  },
  plugins: [dts({ respectExternal: true })],
  external
};
