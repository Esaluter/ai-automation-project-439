import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { stringify } from 'csv-stringify/sync';
import { findFiles } from './directory.js';
import { parseTable } from './files.js';

export const command = 'contacts';

const columnMap = {
  имя: ['имя', 'фио', 'name'],
  телефон: ['телефон', 'моб. телефон', 'phone'],
  почта: ['почта', 'e-mail', 'email'],
};

const emptyPlaceholders = ['-', '—', 'n/a', 'null'];

const isEmpty = (value) => {
  if (value === null || value === undefined) {
    return true;
  }

  const normalized = String(value).trim().toLowerCase();
  return normalized === '' || emptyPlaceholders.includes(normalized);
};

const normalizePhone = (value) => {
  if (isEmpty(value)) {
    return '';
  }

  const digits = [...String(value)]
    .filter((ch) => '0123456789'.includes(ch))
    .join('');

  if (digits.length === 10) {
    return `7${digits}`;
  }

  if (digits.length === 11) {
    return `7${digits.slice(1)}`;
  }

  return null;
};

const normalizeEmail = (value) => {
  if (isEmpty(value)) {
    return '';
  }

  const normalized = String(value).trim().toLowerCase();
  const parts = normalized.split('@');

  if (parts.length === 2 && parts[0].length > 0 && parts[1].length > 0) {
    return normalized;
  }

  return null;
};

const normalizeName = (value) => {
  if (isEmpty(value)) {
    return '';
  }

  return String(value)
    .trim()
    .split(' ')
    .filter((word) => word.length > 0)
    .map((word) => word[0].toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
};

const findField = (columnName) => {
  const normalized = columnName.trim().toLowerCase();

  for (const field of Object.keys(columnMap)) {
    if (columnMap[field].includes(normalized)) {
      return field;
    }
  }

  return null;
};

export function run({ workdir, outputDir }) {
  if (!workdir) {
    console.error('Укажите путь к папке');
    return;
  }

  const outDir = outputDir || './out';
  const files = findFiles(workdir);
  const tableFiles = files
    .filter((file) => file.size > 0 && ['.csv', '.json'].includes(file.extension.toLowerCase()))
    .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));

  const allContacts = [];
  const sourceStats = [];
  const unknownColumns = [];
  let sourcesCount = 0;
  let rejectedCount = 0;

  for (const file of tableFiles) {
    const content = readFileSync(file.path, 'utf8');
    const { columns, rows } = parseTable(content, file.extension);
    const fields = columns.map((col) => findField(col));

    if (!fields.includes('телефон') && !fields.includes('почта')) {
      continue;
    }

    sourcesCount += 1;

    columns.forEach((col, index) => {
      if (fields[index] === null) {
        unknownColumns.push(`${col} (${file.name})`);
      }
    });

    for (const row of rows) {
      const contact = {
        имя: '',
        телефон: '',
        почта: '',
        источник: file.name,
      };

      columns.forEach((col, index) => {
        const field = fields[index];
        if (field) {
          contact[field] = Array.isArray(row) ? row[index] : row[col];
        }
      });

      const phone = normalizePhone(contact.телефон);
      if (phone === null) {
        rejectedCount += 1;
        contact.телефон = '';
      } else {
        contact.телефон = phone;
      }

      const email = normalizeEmail(contact.почта);
      if (email === null) {
        rejectedCount += 1;
        contact.почта = '';
      } else {
        contact.почта = email;
      }

      contact.имя = normalizeName(contact.имя);

      allContacts.push(contact);
    }

    console.log(`${file.name}: записей ${rows.length}`);
    sourceStats.push({ file: file.name, records: rows.length });
  }

  const uniqueContacts = new Map();
  let skippedCount = 0;

  for (const contact of allContacts) {
    const key = contact.телефон || contact.почта;

    if (!key) {
      skippedCount += 1;
      continue;
    }

    if (uniqueContacts.has(key)) {
      const existing = uniqueContacts.get(key);
      existing.имя = existing.имя || contact.имя;
      existing.телефон = existing.телефон || contact.телефон;
      existing.почта = existing.почта || contact.почта;

      if (!existing.источники.includes(contact.источник)) {
        existing.источники.push(contact.источник);
      }
    } else {
      uniqueContacts.set(key, {
        имя: contact.имя,
        телефон: contact.телефон,
        почта: contact.почта,
        источники: [contact.источник],
      });
    }
  }

  const headers = ['имя', 'телефон', 'почта', 'источники'];
  const csvRows = [...uniqueContacts.values()].map((contact) => [
    contact.имя,
    contact.телефон,
    contact.почта,
    contact.источники.join('; '),
  ]);

  const csvContent = stringify([headers, ...csvRows]);
  mkdirSync(outDir, { recursive: true });
  const contactsPath = join(outDir, 'contacts.csv');
  writeFileSync(contactsPath, csvContent);

  const reportData = {
    sourcesCount,
    totalRecords: allContacts.length,
    uniqueContacts: uniqueContacts.size,
    rejectedValues: rejectedCount,
    skippedRecords: skippedCount,
    unknownColumns,
    sources: sourceStats,
  };

  const reportLines = [
    `Из ${sourcesCount} выгрузок прочитано ${allContacts.length} записей, после склейки осталось ${uniqueContacts.size} контактов.`,
    ...sourceStats.map((s) => `  ${s.file}: записей ${s.records}`),
    '',
    `Отбраковано значений: ${rejectedCount}`,
    `Записей без телефона и почты: ${skippedCount}`,
  ];

  if (unknownColumns.length > 0) {
    reportLines.push(`Колонки без соответствия: ${unknownColumns.join(', ')}`);
  }

  const reportTxtPath = join(outDir, 'report.txt');
  const reportJsonPath = join(outDir, 'report.json');
  writeFileSync(reportTxtPath, reportLines.join('\n'));
  writeFileSync(reportJsonPath, JSON.stringify(reportData, null, 2));

  console.log(`Выгрузок прочитано: ${sourcesCount}, записей: ${allContacts.length}`);
  console.log(`Уникальных контактов: ${uniqueContacts.size}`);
  console.log(`Отбраковано значений: ${rejectedCount}, записей без телефона и почты: ${skippedCount}`);
  if (unknownColumns.length > 0) {
    console.log(`Колонки без соответствия: ${unknownColumns.join(', ')}`);
  }
  console.log(`Таблица: ${contactsPath}`);

  console.log(`Отчёт: ${reportTxtPath}`);
  console.log(`Отчёт для программ: ${reportJsonPath}`);
}