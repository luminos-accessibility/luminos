import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import {
  collectDefinitions,
  findBrokenLinks,
  findUnknownIds,
  headingAnchors,
} from './check-docs.ts';

const BRD = `#### A11Y-01 — The panel
1. first
2. second

| NFR-01 | Smooth |
| R1  | Risk |

### 9.5 E5 — Lens
**US-5.1 — Dock.**

1. one

**US-11.3 — Stop.** One shortcut.
`;
const PLAN = `| P-01 | decision |
**ST-1 Steady** (US-5.1)
`;

describe('identifiers', () => {
  const { definitions, duplicates } = collectDefinitions([
    { file: 'docs/BRD.md', text: BRD },
    { file: 'docs/plans/one.md', text: PLAN },
  ]);
  const unknownIn = (text: string): readonly string[] =>
    findUnknownIds('doc.md', text, definitions).map(({ message }) =>
      message.replace('unknown identifier ', '')
    );

  it('collects definitions with their numbered items', () => {
    assert.deepEqual(
      [...definitions],
      [
        ['A11Y-01', 2],
        ['NFR-01', 0],
        ['R1', 0],
        ['E5', 0],
        ['US-5.1', 1],
        ['US-11.3', 0],
        ['P-01', 0],
        ['ST-1', 0],
      ]
    );
  });

  it('takes a definition only from the document it belongs to', () => {
    const elsewhere = collectDefinitions([
      { file: 'docs/BRD.md', text: BRD },
      { file: 'docs/plans/one.md', text: '| NFR-01 | how it is checked |\n' },
    ]);
    assert.deepEqual(elsewhere.duplicates, []);
    assert.equal(elsewhere.definitions.has('ST-1'), false);
  });

  it('reports an identifier that is defined twice', () => {
    assert.deepEqual(duplicates, []);
    const twice = collectDefinitions([
      { file: 'docs/plans/one.md', text: PLAN },
      { file: 'docs/plans/two.md', text: 'x\n**ST-1 Another**\n' },
    ]);
    assert.deepEqual(twice.duplicates, [
      {
        file: 'docs/plans/two.md',
        line: 2,
        message: 'ST-1 is already defined in docs/plans/one.md',
      },
    ]);
  });

  it('accepts defined identifiers and items', () => {
    assert.deepEqual(
      unknownIn('A11Y-01.2, US-5.1.1 (US-11.3), NFR-01, R1, E5, P-01, ST-1; E2E and S3.md'),
      ['S3']
    );
  });

  it('reports unknown identifiers and items with their line', () => {
    assert.deepEqual(unknownIn('A11Y-01.3 US-5.2 R2 E05 D-01'), [
      'A11Y-01.3',
      'US-5.2',
      'R2',
      'E05',
      'D-01',
    ]);
    assert.deepEqual(findUnknownIds('doc.md', 'fine\nNFR-09', definitions), [
      { file: 'doc.md', line: 2, message: 'unknown identifier NFR-09' },
    ]);
  });
});

describe('links', () => {
  it('gives headings the anchors GitHub gives them', () => {
    const anchors = headingAnchors(
      '# A, b & c\n## `code` (x)\n## Same\n## Same\n```\n# not one\n```\n'
    );
    assert.deepEqual([...anchors], ['a-b--c', 'code-x', 'same', 'same-1']);
  });

  it('reports missing files and headings only', () => {
    const root = mkdtempSync(join(tmpdir(), 'check-docs-'));
    try {
      writeFileSync(join(root, 'other.md'), '# Title here\n');
      const text = [
        '[a](other.md) [b](other.md#title-here) [c](https://example.org/x)',
        '`[d](missing.md)`',
        '[e](missing.md) [f](other.md#nope)',
      ].join('\n');
      assert.deepEqual(findBrokenLinks(root, 'doc.md', text), [
        { file: 'doc.md', line: 3, message: 'broken link missing.md' },
        { file: 'doc.md', line: 3, message: 'broken link other.md#nope' },
      ]);
    } finally {
      rmSync(root, { recursive: true });
    }
  });
});
