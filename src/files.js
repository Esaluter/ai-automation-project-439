import { findFiles } from './directory.js';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { basename, extname } from 'node:path';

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

const getFileHash = (filePath) => {
  const content = readFileSync(filePath);
  return createHash('sha256').update(content).digest('hex');
}

const normalizeFileName = (fileName) => {
  const lowerName = fileName.toLowerCase();
  const ext = extname(lowerName);
  let name = basename(lowerName, ext);

  if (name.startsWith('копия ')) {
    name = name.slice(6)
  }
  name = name.replace(/ \(\d+\)$/, '');

  return name + ext;
};

const getFileType = (extension) => {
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
};

const getFileStatus = (file, type) => {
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

export const run = (params) => {
  const folderPath = params.workdir;

  if (!folderPath) {
    console.error('Укажите путь к папке');
    return;
  }

  const files = findFiles(folderPath);

  const classifiedFiles = files.map((file) => {
    const type = getFileType(file.extension);
    const status = getFileStatus(file, type);
    const hash = getFileHash(file.path);
    const normalizedName = normalizeFileName(file.name);
    return { ...file, type, status, hash, normalizedName };
  });

  const tableCount = classifiedFiles.filter((file) => file.type === 'табличный документ').length;
  const textCount = classifiedFiles.filter((file) => file.type === 'текстовый документ').length;
  const unparseableCount = classifiedFiles.filter((file) => file.type === 'непарсимый').length;
  const documentCount = classifiedFiles.filter((file) => file.status === 'документ').length;
  const manualCount = classifiedFiles.filter((file) => file.status === 'требует ручного разбора').length;
  const junkCount = classifiedFiles.filter((file) => file.status === 'постороннее').length;

  classifiedFiles.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  const byHash = {};
  const byName = {};
  const groups = new Set();
  let duplicatesCount = 0;

  for (const file of classifiedFiles) {
  const originalPath = byHash[file.hash] ?? byName[file.normalizedName];

  if (originalPath) {
    file.duplicateOf = originalPath;
    duplicatesCount += 1;
    groups.add(originalPath);
  } else {
    file.duplicateOf = null;
    byHash[file.hash] = file.path;
    byName[file.normalizedName] = file.path;
  }
}

  console.log(`Файлов найдено: ${classifiedFiles.length}`);
  console.log(`Табличных документов: ${tableCount}, текстовых: ${textCount}, непарсимых: ${unparseableCount}`);
  console.log(`Документов: ${documentCount}, требуют ручного разбора: ${manualCount}, посторонних: ${junkCount}`);
  console.log(`Дубликатов найдено: ${duplicatesCount} в ${groups.size} группах`);
}