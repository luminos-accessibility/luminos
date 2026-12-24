import { existsSync, globSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, matchesGlob, relative, resolve } from 'node:path';

/** A reference that names nothing: an unknown identifier or a broken relative link. */
export interface Problem {
  readonly file: string;
  readonly line: number;
  readonly message: string;
}

/** A file and its content. */
export interface Source {
  readonly file: string;
  readonly text: string;
}

/** Where each kind of identifier is defined, and nowhere else. */
const DEFINING_DOCUMENTS = [
  { files: 'docs/BRD.md', ids: /^(?:(?:A11Y|SEC|NFR|OQ|BO|US)-|[RGE]\d)/ },
  { files: 'docs/TECH_STACK.md', ids: /^(?:D-|S\d)/ },
  { files: 'docs/plans/*.md', ids: /^(?:P|ST)-/ },
] as const;

/** The documents whose identifiers and links are checked. */
const CHECKED_DOCUMENTS = ['*.md', 'docs/**/*.md'];

/** The sources whose requirement identifiers are checked. */
const CHECKED_SOURCES = [
  'crates/**/*.{rs,toml,wgsl,json}',
  'ui/src/**/*.{ts,tsx,css}',
  'ui/*.{ts,js}',
  'e2e/*.ts',
  'e2e/{support,tests}/**/*.ts',
  '.github/workflows/*.yml',
  '*.toml',
];

const HEADING_DEFINITION = /^#{2,4} (?:\d+\.\d+ )?((?:A11Y|SEC)-\d\d|E\d+) /;
const TABLE_DEFINITION = /^\| ((?:NFR|OQ|BO|D|P)-\d+|[RSG]\d+) +\|/;
const STORY_DEFINITION = /^\*\*((?:US-\d+\.\d+|ST-\d+)) /;
const NUMBERED_ITEM = /^\d+\. /;

const DOCUMENT_REFERENCE =
  /(?<![\w/.-])((?:A11Y|SEC|NFR|OQ|BO|D|P|ST)-\d+|US-\d+\.\d+|[RSGE]\d+)(?:\.(\d+))?(?![\w-])/g;
const SOURCE_REFERENCE = /(?<![\w/.-])((?:A11Y|SEC|NFR)-\d+|US-\d+\.\d+)(?:\.(\d+))?(?![\w-])/g;
const LINK = /\]\(([^)\s]+)\)/g;

/**
 * Collects the identifiers that the documents define, each with the count of numbered items below
 * it, and reports those that are defined twice.
 */
export const collectDefinitions = (
  documents: readonly Source[]
): {
  readonly definitions: ReadonlyMap<string, number>;
  readonly duplicates: readonly Problem[];
} => {
  const definitions = new Map<string, number>();
  const definedIn = new Map<string, string>();
  const duplicates: Problem[] = [];
  for (const { file, text } of documents) {
    const own = DEFINING_DOCUMENTS.find(({ files }) => matchesGlob(file, files))?.ids;
    let current: string | undefined;
    text.split('\n').forEach((line, index) => {
      const id = (HEADING_DEFINITION.exec(line) ??
        TABLE_DEFINITION.exec(line) ??
        STORY_DEFINITION.exec(line))?.[1];
      if (id !== undefined && own?.test(id)) {
        const first = definedIn.get(id);
        if (first !== undefined) {
          duplicates.push({
            file,
            line: index + 1,
            message: `${id} is already defined in ${first}`,
          });
        }
        current = id;
        definedIn.set(id, first ?? file);
        definitions.set(id, 0);
      } else if (line.startsWith('#')) {
        current = undefined;
      } else if (current !== undefined && NUMBERED_ITEM.test(line)) {
        definitions.set(current, (definitions.get(current) ?? 0) + 1);
      }
    });
  }
  return { definitions, duplicates };
};

/** Finds the identifiers in a text that are not defined, or whose numbered item does not exist. */
export const findUnknownIds = (
  file: string,
  text: string,
  definitions: ReadonlyMap<string, number>,
  pattern: RegExp = DOCUMENT_REFERENCE
): readonly Problem[] =>
  text.split('\n').flatMap((content, index) =>
    [...content.matchAll(pattern)]
      .filter(([, id = '', item]) => {
        const items = definitions.get(id);
        return (
          items === undefined || (item !== undefined && (Number(item) < 1 || Number(item) > items))
        );
      })
      .map(([reference]) => ({
        file,
        line: index + 1,
        message: `unknown identifier ${reference}`,
      }))
  );

/** The anchors GitHub gives the headings of a Markdown text. */
export const headingAnchors = (text: string): ReadonlySet<string> => {
  const anchors = new Set<string>();
  for (const [, title = ''] of withoutCode(text).matchAll(/^#{1,6} (.+)$/gm)) {
    const slug = title
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s_-]/gu, '')
      .trim()
      .replace(/\s/g, '-');
    let anchor = slug;
    for (let count = 1; anchors.has(anchor); count += 1) {
      anchor = `${slug}-${count}`;
    }
    anchors.add(anchor);
  }
  return anchors;
};

/** Finds the relative links in a Markdown file that lead to no file or to no heading. */
export const findBrokenLinks = (root: string, file: string, text: string): readonly Problem[] =>
  withoutCode(text)
    .split('\n')
    .flatMap((content, index) =>
      [...content.matchAll(LINK)].flatMap(([, target = '']) => {
        if (/^[a-z][a-z+.-]*:/i.test(target) || /^(\.\.\/){2}(issues|discussions)$/.test(target)) {
          return [];
        }
        const [path = '', anchor] = target.split('#');
        const linked =
          path === ''
            ? resolve(root, file)
            : resolve(root, dirname(file), decodeURIComponent(path));
        const isBroken =
          !existsSync(linked) ||
          (anchor !== undefined &&
            statSync(linked).isFile() &&
            linked.endsWith('.md') &&
            !headingAnchors(readFileSync(linked, 'utf8')).has(anchor));
        return isBroken ? [{ file, line: index + 1, message: `broken link ${target}` }] : [];
      })
    );

/** Checks the repository at the given root. */
export const checkRepository = (root: string): readonly Problem[] => {
  const read = (file: string): string => readFileSync(join(root, file), 'utf8');
  const list = (patterns: readonly string[]): readonly string[] =>
    [
      ...globSync(patterns, {
        cwd: root,
        exclude: ['**/node_modules/**', '**/target/**', '**/gen/**'],
      }),
    ]
      .map((file) => relative(root, resolve(root, file)))
      .toSorted();
  const { definitions, duplicates } = collectDefinitions(
    list(DEFINING_DOCUMENTS.map(({ files }) => files)).map((file) => ({ file, text: read(file) }))
  );
  return [
    ...duplicates,
    ...list(CHECKED_DOCUMENTS).flatMap((file) => [
      ...findUnknownIds(file, read(file), definitions),
      ...findBrokenLinks(root, file, read(file)),
    ]),
    ...list(CHECKED_SOURCES).flatMap((file) =>
      findUnknownIds(file, read(file), definitions, SOURCE_REFERENCE)
    ),
  ];
};

/** Blanks fenced code blocks and inline code, keeping the line numbers. */
const withoutCode = (text: string): string =>
  text
    .replace(/^```[\s\S]*?^```/gm, (block) => block.replace(/[^\n]/g, ''))
    .replace(/`[^`\n]*`/g, (code) => code.replace(/[[\]()#]/g, ' '));

if (import.meta.main) {
  const problems = checkRepository(process.cwd());
  for (const { file, line, message } of problems) {
    console.error(`${file}:${line}: ${message}`);
  }
  process.exitCode = problems.length === 0 ? 0 : 1;
}
