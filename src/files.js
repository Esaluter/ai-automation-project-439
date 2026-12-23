import { findFiles } from './directory.js';

export const command = 'files';

const tableExtensions = ['.csv', '.json'];
const textExtensions = ['.txt', '.md'];
const junkFiles = ['.DS_Store', 'Thumbs.db', 'desktop.ini'];
const allowedExtensions = ['.csv',
  '.json',
  '.txt',
  '.md',
  '.pdf',
  '.jpg',
  '.jpeg',
  '.xlsx',];

function getFileType(extension) {
  const ext = extension.toLowerCase();

  if (tableExtensions.includes(ext)) {
    return 'табличный документ';
  } else if (textExtensions.includes(ext)) {
    return 'текстовый документ';
  } else if (ext === '') {
    return 'текстовый документ';
  } else {
    return 'непарсимый';
  }
}

function getFileStatus(file, type) {
  const ext = file.extension.toLowerCase();

  if (junkFiles.includes(file.name)) {
    return 'постороннее';
  } 
  if (file.size === 0) {
    return 'постороннее';
  } 
  if (ext !== '' && !allowedExtensions.includes(ext)) {
    return 'постороннее';
  }
  if (type === 'непарсимый') {
    return 'требует ручного разбора';
  }

  return 'документ';
}

export function run(params) {
  const folderPath = params.workdir;

  if (!folderPath) {
    console.error('Укажите путь к папке');
    return;
  }

  const files = findFiles(folderPath);

  const classifiedFiles = files.map((file) => {
    const type = getFileType(file.extension);
    const status = getFileStatus(file, type);
    return { ...file, type, status };
  });

  const tableCount = classifiedFiles.filter((file) => file.type === 'табличный документ').length;
  const textCount = classifiedFiles.filter((file) => file.type === 'текстовый документ').length;
  const unparseableCount = classifiedFiles.filter((file) => file.type === 'непарсимый').length;
  const documentCount = classifiedFiles.filter((file) => file.status === 'документ').length;
  const manualCount = classifiedFiles.filter((file) => file.status === 'требует ручного разбора').length;
  const junkCount = classifiedFiles.filter((file) => file.status === 'постороннее').length;

  console.log(`Файлов найдено: ${classifiedFiles.length}`);
  console.log(`Табличных документов: ${tableCount}, текстовых: ${textCount}, непарсимых: ${unparseableCount}`);
  console.log(`Документов: ${documentCount}, требуют ручного разбора: ${manualCount}, посторонних: ${junkCount}`);
}