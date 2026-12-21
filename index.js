import { run as filesRun } from './src/files.js';
import { run as contactsRun } from './src/contacts.js';

export function run({ command, directory, out }) {
  if (command === 'files') {
    filesRun({ workdir: directory, outputDir: out });
  } else if (command === 'contacts') {
    contactsRun({ workdir: directory, outputDir: out });
  } else {
    console.log(`Неизвестная команда: ${command}`);
  }
}
