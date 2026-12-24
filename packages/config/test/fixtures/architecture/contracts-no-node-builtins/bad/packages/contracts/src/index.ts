import { readFileSync } from "node:fs";
import { join } from "path";

export const read = (file: string): string => readFileSync(join(file), "utf8");
