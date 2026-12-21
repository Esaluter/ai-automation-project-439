import { findFiles } from './directory.js';

export const command = 'files';

export function run(params) {
  const folderPath = params.workdir;

  if (!folderPath) {
    console.error('Укажите путь к папке');
    return;
  }

  const files = findFiles(folderPath);
  console.log(`Файлов найдено: ${files.length}`);

}