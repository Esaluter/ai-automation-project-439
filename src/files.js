export const command = 'files';

export function run({ workdir, outputDir }) {
  console.log(`Команда: ${command}, рабочая папка: ${workdir}, результат: ${outputDir}`);
}