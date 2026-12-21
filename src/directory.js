import { readdirSync, statSync } from 'fs';
import { join, extname } from 'path';

export const findFiles = (folderPath) => {
  const entries = readdirSync(folderPath, { withFileTypes: true });
  const result = [];

  for (const entry of entries) {
    if (entry.isFile()) {
      const fullPath = join(folderPath, entry.name);
      const size = statSync(fullPath).size;
      const extension = extname(entry.name);

      result.push({
        path: fullPath,
        name: entry.name,
        extension,
        size,
      });
    }
  }

  return result;
};
