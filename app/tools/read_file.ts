export function readFile(filePath: string): string {
  const fs = require("fs");
  try {
    const data = fs.readFileSync(filePath, "utf8");
    return data;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Error reading file: ${message}`);
  }
}
