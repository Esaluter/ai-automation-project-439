import { readFileSync } from 'node:fs';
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

export function run({ workdir }) {
  if (!workdir) {
    console.error('Укажите путь к папке');
    return;
  }

  const files = findFiles(workdir);
  const tableFiles = files.filter(
    (file) => file.size > 0 && ['.csv', '.json'].includes(file.extension.toLowerCase()),
  );

  const allContacts = [];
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
  }

  console.log(`Выгрузок прочитано: ${sourcesCount}, записей: ${allContacts.length}`);
  console.log(`Отбраковано значений: ${rejectedCount}`);
  if (unknownColumns.length > 0) {
    console.log(`Колонки без соответствия: ${unknownColumns.join(', ')}`);
  }
}