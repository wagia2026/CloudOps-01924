import { globSync, readFileSync } from "node:fs";
import { resolve, dirname, relative } from "node:path";
import ts from "typescript";
const paths = globSync("src/**/*.ts*").map((x) => resolve(x));
const done = new Set<string>();
function visit(p: string, stack: string[]) {
  if (stack.includes(p)) throw Error("cycle " + p);
  if (done.has(p)) return;
  const [layer, feature] = relative("src", p).split(/[\\/]/);
  const allowed: Record<string, string[]> = {
    domain: [],
    application: ["domain"],
    infrastructure: ["domain"],
    features: ["shared", "application", "domain"],
    shared: ["domain", "application"],
  };
  for (const { fileName: f } of ts.preProcessFile(readFileSync(p, "utf8"))
    .importedFiles) {
    if (!f.startsWith(".")) {
      if (layer === "domain") throw Error(f);
      continue;
    }
    if (f.endsWith(".css") && layer === "app") {
      readFileSync(resolve(dirname(p), f));
      continue;
    }
    const q = paths.find(
      (x) => x.replace(/\.tsx?$/, "") === resolve(dirname(p), f),
    );
    if (!q) throw Error(f);
    const [other, sub] = relative("src", q).split(/[\\/]/);
    if (
      layer !== "app" &&
      ((other !== layer && !allowed[layer].includes(other)) ||
        (layer === "features" &&
          other === layer &&
          feature.includes(".") === false &&
          feature !== sub))
    )
      throw Error(p + " -> " + q);
    visit(q, [...stack, p]);
  }
  done.add(p);
}
paths.forEach((p) => visit(p, []));
