import { findFiles } from './directory.js';
import { createHash } from 'node:crypto';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { basename, extname, join, relative } from 'node:path';
import { parse } from 'csv-parse/sync';
import { stringify } from 'csv-stringify/sync';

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
  const outDir = params.outputDir || './out';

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

  const headers = [
    'путь',
    'имя',
    'тип',
    'размер',
    'хеш',
    'статус',
    'основная копия',
    'строк',
    'колонки',
  ];

  const registryRows = classifiedFiles.map((file) => {
    let rowCount = '';
    let columnNames = '';

    if (file.type === 'табличный документ' && file.status === 'документ') {
      const content = readFileSync(file.path, 'utf8');
      const { columns, rows } = parseTable(content, file.extension);
      rowCount = rows.length;
      columnNames = columns.join('; ');
    }

    return [
      file.path,
      file.name,
      file.type,
      file.size,
      file.hash,
      file.status,
      file.duplicateOf ?? '',
      rowCount,
      columnNames,
    ];
  });

  const csvContent = stringify([headers, ...registryRows]);
  mkdirSync(outDir, { recursive: true });
  const registryPath = join(outDir, 'registry.csv');
  writeFileSync(registryPath, csvContent);

  const manualReviewFiles = classifiedFiles
    .filter((file) => file.status === 'требует ручного разбора')
    .map((file) => relative(folderPath, file.path));

  const junkFilePaths = classifiedFiles
    .filter((file) => file.status === 'постороннее')
    .map((file) => relative(folderPath, file.path));

  const duplicateGroupsMap = new Map();
  for (const file of classifiedFiles) {
    const groupKey = file.duplicateOf ?? (groups.has(file.path) ? file.path : null);
    if (!groupKey) {
      continue;
    }

    if (!duplicateGroupsMap.has(groupKey)) {
      duplicateGroupsMap.set(groupKey, []);
    }
    duplicateGroupsMap.get(groupKey).push(file);
  }

  const duplicateGroups = [...duplicateGroupsMap.values()].map((group) => {
    const totalSize = group.reduce((sum, file) => sum + file.size, 0);
    const wastedBytes = totalSize - group[0].size;
    return {
      files: group.map((file) => relative(folderPath, file.path)),
      wastedBytes,
    };
  });

  const reportData = {
    totalFiles: classifiedFiles.length,
    byType: {
      tabular: tableCount,
      text: textCount,
      unparseable: unparseableCount,
    },
    byStatus: {
      documents: documentCount,
      manualReview: manualCount,
      junk: junkCount,
    },
    duplicatesCount,
    duplicateGroupsCount: groups.size,
    manualReviewFiles,
    junkFiles: junkFilePaths,
    duplicateGroups,
  };

  const reportLines = [
    `Файлов найдено: ${classifiedFiles.length}`,
    `Табличных документов: ${tableCount}, текстовых: ${textCount}, непарсимых: ${unparseableCount}`,
    `Документов: ${documentCount}, требуют ручного разбора: ${manualCount}, посторонних: ${junkCount}`,
    `Дубликатов найдено: ${duplicatesCount} в ${groups.size} группах`,
    '',
    `Требуют ручного разбора (${manualReviewFiles.length})`,
    'Программа эти файлы не прочитала, содержимое придётся посмотреть человеку.',
    ...manualReviewFiles.map((filePath) => `  ${filePath}`),
    '',
    `Посторонние файлы (${junkFilePaths.length})`,
    'Эти файлы можно удалить.',
    ...junkFilePaths.map((filePath) => `  ${filePath}`),
    '',
    `Группы дубликатов (${duplicateGroups.length})`,
    ...duplicateGroups.flatMap((group, index) => [
      `  Группа ${index + 1} (лишний размер: ${group.wastedBytes} байт):`,
      ...group.files.map((filePath) => `    ${filePath}`),
    ]),
  ];

  const reportTxtPath = join(outDir, 'report.txt');
  const reportJsonPath = join(outDir, 'report.json');
  writeFileSync(reportTxtPath, reportLines.join('\n'));
  writeFileSync(reportJsonPath, JSON.stringify(reportData, null, 2));

  console.log(`Файлов найдено: ${classifiedFiles.length}`);
  console.log(`Табличных документов: ${tableCount}, текстовых: ${textCount}, непарсимых: ${unparseableCount}`);
  console.log(`Документов: ${documentCount}, требуют ручного разбора: ${manualCount}, посторонних: ${junkCount}`);
  console.log(`Дубликатов найдено: ${duplicatesCount} в ${groups.size} группах`);
  console.log(`Реестр: ${registryPath}`);
  console.log(`Отчёт: ${reportTxtPath}`);
  console.log(`Отчёт для программ: ${reportJsonPath}`);
};

export const parseTable = (content, extension) => {
  const ext = extension.toLowerCase();

  if (ext === '.csv') {
    const [columns = [], ...rows] = parse(content, {
      bom: true,
      delimiter: [',', ';'],
      skip_empty_lines: true,
      relax_column_count: true,
    });
    return { columns, rows };
  }

  if (ext === '.json') {
    const data = JSON.parse(content);
    const columns = data.length > 0 ? Object.keys(data[0]) : [];
    return { columns, rows: data };
  }

  return { columns: [], rows: [] };
};