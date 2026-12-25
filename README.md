# Автоматизация разбора файлов
CLI-инструмент для разбора папки с файлами компании: построения реестра документов, поиска дубликатов, нормализации и склейки контактов, а также генерации отчётов для человека (`report.txt`) и программ (`report.json`).

[![hexlet-check](https://github.com/Esaluter/ai-automation-project-439/actions/workflows/hexlet-check.yml/badge.svg)](https://github.com/Esaluter/ai-automation-project-439/actions)

Учебный проект Хекслета: https://ru.hexlet.io/programs/ai-automation
Как это должно работать: https://files.hexlet.app/a/fjioad

## Стек

- JavaScript

## Установка

```bash
git clone https://github.com/Esaluter/ai-automation-project-439.git
cd ai-automation-project-439
npm install
npm link
```

## Использование

1. Реестр файлов и поиск дубликатов
file-automation files ./company-files --out ./out
Создаёт в папке out:
- registry.csv — реестр всех файлов (включая вложенные папки) с типами, статусами и дубликатами
- report.txt — текстовый отчёт со списком файлов под ручной разбор, посторонних файлов и групп дубликатов с лишним размером
- report.json — те же данные в структурированном виде для программ 

2. Сбор и очистка контактов
file-automation contacts ./company-files --out ./out
Создаёт в папке out:
- contacts.csv — объединённая и нормализованная таблица уникальных контактов;
- report.txt — отчёт по выгрузкам, склейке и отбраковке значений;
- report.json — те же данные в JSON.

---

<details>
<summary>Автоматические тесты Хекслета</summary>

Тесты запускаются на каждый коммит. За запуск отвечает файл `.github/workflows/hexlet-check.yml` — не удаляйте и не переименовывайте ни его, ни репозиторий.

</details>

## О Хекслете

[Хекслет](https://ru.hexlet.io/) — школа программирования: авторские программы обучения с практикой, поддержкой наставников и реальными проектами, которые остаются в резюме. Этот репозиторий — один из таких проектов.
