import path from "path";

// resolve files in tests/data relative to this file, not the current working directory
export const dataPath = (fileName: string) => path.join(__dirname, "../data", fileName);
