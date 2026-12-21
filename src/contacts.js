export const command = 'contacts';

export function run({ workdir, outputDir }) {
  console.log(`Команда: ${command}, рабочая папка: ${workdir}, результат: ${outputDir}`);
}