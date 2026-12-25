import { readFileSync } from 'node:fs';
import { findFiles } from './directory.js';
import { parseTable } from './files.js';

export const command = 'contacts';

const columnMap = {
  имя: ['имя', 'фио', 'name'],
  телефон: ['телефон', 'моб. телефон', 'phone'],
  почта: ['почта', 'e-mail', 'email'],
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

      allContacts.push(contact);
    }

    console.log(`${file.name}: записей ${rows.length}`);
  }

  console.log(`Выгрузок прочитано: ${sourcesCount}, записей: ${allContacts.length}`);
  if (unknownColumns.length > 0) {
    console.log(`Колонки без соответствия: ${unknownColumns.join(', ')}`);
  }
}