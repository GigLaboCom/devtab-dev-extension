/**
 * The languages offered for highlighting as plain data (./languages.ts says what each is); no import that runs.
 */
export interface LanguageOption {
  id: string;
  readonly label: string;
  extensions: readonly string[];
}

/**
 * The list as data, with no word of the pages': the service worker says it to the companion (`hello.languages`,
 * src/background/companion/languages.ts) and cannot load the pages' catalogues. «Plain text» (`text`) is the one entry
 * whose name is a word: here in English, read in the page's language by `LANGUAGES`.
 */
export const LANGUAGE_DATA: readonly LanguageOption[] = [
  { id: 'text', label: 'Plain text', extensions: ['txt', 'text', 'log'] },
  { id: 'bash', label: 'Shell', extensions: ['sh', 'bash', 'zsh'] },
  { id: 'c', label: 'C', extensions: ['c', 'h'] },
  { id: 'cpp', label: 'C++', extensions: ['cpp', 'cc', 'cxx', 'hpp', 'hh', 'hxx'] },
  { id: 'csharp', label: 'C#', extensions: ['cs'] },
  { id: 'css', label: 'CSS', extensions: ['css', 'scss'] },
  { id: 'go', label: 'Go', extensions: ['go'] },
  { id: 'html', label: 'HTML', extensions: ['html', 'htm'] },
  { id: 'java', label: 'Java', extensions: ['java'] },
  { id: 'javascript', label: 'JavaScript', extensions: ['js', 'mjs', 'cjs'] },
  { id: 'json', label: 'JSON', extensions: ['json', 'jsonc'] },
  { id: 'kotlin', label: 'Kotlin', extensions: ['kt', 'kts'] },
  { id: 'markdown', label: 'Markdown', extensions: ['md', 'markdown'] },
  { id: 'php', label: 'PHP', extensions: ['php'] },
  { id: 'python', label: 'Python', extensions: ['py', 'pyi'] },
  { id: 'ruby', label: 'Ruby', extensions: ['rb'] },
  { id: 'rust', label: 'Rust', extensions: ['rs'] },
  { id: 'sql', label: 'SQL', extensions: ['sql'] },
  { id: 'swift', label: 'Swift', extensions: ['swift'] },
  { id: 'toml', label: 'TOML', extensions: ['toml'] },
  { id: 'tsx', label: 'TSX / JSX', extensions: ['tsx', 'jsx'] },
  { id: 'typescript', label: 'TypeScript', extensions: ['ts', 'mts', 'cts'] },
  { id: 'yaml', label: 'YAML', extensions: ['yaml', 'yml'] },
];
