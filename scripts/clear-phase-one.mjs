import { lstatSync, rmSync } from "node:fs";
import { join } from "node:path";

const directory = ".e2e-results";
const stat = lstatSync(directory, { throwIfNoEntry: false });
if (stat && !stat.isDirectory()) throw new Error("Unsafe results directory");
if (stat) rmSync(join(directory, "report.json"), { force: true });
