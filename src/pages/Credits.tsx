import { useEffect, useState } from 'preact/hooks';
import { L } from '../components/Bi';
import { Wordmark } from '../components/Nav';
import { tx } from '../lang';

interface Source {
  name: string;
  by: string;
  url?: string;
  extra?: { label: string; url: string };
  license: string;
  licenseUrl?: string;
  /** what it is used for: Japanese, English */
  use: [string, string];
  note?: string;
  key: string;
}
interface Meta {
  version: string;
  entries: number;
  sources: Record<string, string>;
}

const SOURCES: Source[] = [
  {
    name: 'EJDict-hand',
    by: 'kujirahand',
    url: 'https://github.com/kujirahand/EJDict',
    license: 'Public domain (CC0)',
    use: ['日本語の意味', 'Japanese meanings'],
    key: 'ejdict',
  },
  {
    name: 'JMdict',
    by: 'Electronic Dictionary Research and Development Group (EDRDG), via jmdict-simplified by scriptin',
    url: 'https://www.edrdg.org/wiki/index.php/JMdict-EDICT_Dictionary_Project',
    extra: { label: 'jmdict-simplified', url: 'https://github.com/scriptin/jmdict-simplified' },
    license: 'Creative Commons Attribution-ShareAlike 4.0 (CC BY-SA 4.0)',
    licenseUrl: 'https://www.edrdg.org/edrdg/licence.html',
    use: ['関連する日本語・一部の句動詞', 'Related Japanese words and some phrasal verbs'],
    note: 'This publication has included material from the JMdict dictionary files in accordance with the licence provisions of the Electronic Dictionaries Research Group.',
    key: 'jmdict',
  },
  {
    name: 'CMU Pronouncing Dictionary',
    by: 'Carnegie Mellon University',
    url: 'https://github.com/cmusphinx/cmudict',
    license: 'BSD-style licence (Copyright © 1993–2015 Carnegie Mellon University)',
    use: ['発音記号（IPA に変換）', 'Pronunciation, converted to IPA'],
    key: 'cmudict',
  },
  {
    name: 'CEFR-J Wordlist Version 1.5',
    by: 'Compiled by Yukio Tono, Tokyo University of Foreign Studies',
    url: 'https://github.com/openlanguageprofiles/olp-en-cefrj',
    license: 'Free for research and commercial use with citation',
    use: ['A1からB2のレベル', 'Word levels A1 to B2'],
    note: 'The CEFR-J Wordlist Version 1.5. Compiled by Yukio Tono, Tokyo University of Foreign Studies. Retrieved from http://www.cefr-j.org/download.html',
    key: 'cefrj',
  },
  {
    name: 'Octanove Vocabulary Profile C1/C2 (ver 1.0)',
    by: 'Octanove Labs',
    url: 'https://github.com/openlanguageprofiles/olp-en-cefrj',
    license: 'Creative Commons Attribution-ShareAlike 4.0 (CC BY-SA 4.0)',
    use: ['C1とC2のレベル', 'Word levels C1 and C2'],
    key: 'cefrj',
  },
  {
    name: 'WordNet 3.0',
    by: 'Princeton University (exception lists via npm wndb-with-exceptions)',
    url: 'https://wordnet.princeton.edu/',
    license: 'WordNet 3.0 licence',
    licenseUrl: 'https://wordnet.princeton.edu/license-and-commercial-use',
    use: ['不規則変化（go と went など）・品詞', 'Irregular forms and parts of speech'],
    note: 'Princeton University "About WordNet." WordNet. Princeton University. 2010.',
    key: 'wordnet',
  },
  {
    name: 'いらすとや',
    by: 'みふねたかし',
    url: 'https://www.irasutoya.com/',
    license: 'いらすとや ご利用規定',
    licenseUrl: 'https://www.irasutoya.com/p/terms.html',
    use: ['イラスト', 'Illustrations'],
    note: 'The pictures are not part of this project’s open-source licence. Please get them from いらすとや.',
    key: '',
  },
  {
    name: 'Zen Maru Gothic, Klee One',
    by: 'Yoshimichi Ohira; Fontworks Inc.',
    url: 'https://fonts.google.com/specimen/Zen+Maru+Gothic',
    license: 'SIL Open Font License 1.1',
    licenseUrl: 'https://openfontlicense.org/',
    use: ['文字', 'Fonts'],
    key: '',
  },
  {
    name: 'Biku Biku Learn phrase list and irregular verb table',
    by: 'Written for this app',
    license: 'CC0',
    use: ['句動詞・熟語（look up など）', 'Phrasal verbs and expressions'],
    key: '',
  },
];

export function Credits() {
  const [meta, setMeta] = useState<Meta | null>(null);
  useEffect(() => {
    fetch('/dict/meta.json')
      .then((r) => r.json())
      .then(setMeta)
      .catch(() => {});
  }, []);
  return (
    <main class="page credits">
      <p class="credits-brand">
        <a href="/" aria-label="Biku Biku Learn">
          <Wordmark />
        </a>
      </p>
      <h1 class="page-title">
        <L k="creditsTitle" inline />
      </h1>
      <p>
        <L k="creditsLead" />
      </p>
      <ul class="credit-list">
        {SOURCES.map((s) => (
          <li key={s.name} class="credit">
            <h2>{s.url ? <a href={s.url} target="_blank" rel="noopener noreferrer">{s.name}</a> : s.name}</h2>
            <p class="muted">{s.by}</p>
            <p>
              <b>{tx('ライセンス', 'Licence')}:</b>{' '}
              {s.licenseUrl ? (
                <a href={s.licenseUrl} target="_blank" rel="noopener noreferrer">
                  {s.license}
                </a>
              ) : (
                s.license
              )}
            </p>
            <p>
              <b>{tx('使っているところ', 'Used for')}:</b> {tx(...s.use)}
            </p>
            {s.extra && (
              <p>
                <b>{tx('経由', 'Via')}:</b>{' '}
                <a href={s.extra.url} target="_blank" rel="noopener noreferrer">
                  {s.extra.label}
                </a>
              </p>
            )}
            {s.note && <p class="credit-note">{s.note}</p>}
            {meta && s.key && meta.sources[s.key] && <p class="muted small mono">version {meta.sources[s.key]}</p>}
          </li>
        ))}
      </ul>
      <p>
        The generated dictionary files (<code>/dict/</code>) contain material derived from JMdict and the Octanove profile, so they are shared under{' '}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">
          CC BY-SA 4.0
        </a>
        . See <a href="/dict/LICENSE.txt">/dict/LICENSE.txt</a>.
      </p>
      {meta && (
        <p class="muted small">
          Dictionary version {meta.version}, {meta.entries.toLocaleString()} entries
        </p>
      )}
      <p class="muted small">Pronunciation audio uses your browser's built-in speech voices. Links open Weblio and 英辞郎 on the WEB (ALC) in a new tab.</p>
      <p class="muted small">
        Reading text from photos uses{' '}
        <a href="https://github.com/naptha/tesseract.js" target="_blank" rel="noopener noreferrer">
          Tesseract.js
        </a>{' '}
        with the Tesseract engine and English model (Apache License 2.0). It runs on your own device. Japanese line breaks use{' '}
        <a href="https://github.com/google/budoux" target="_blank" rel="noopener noreferrer">
          BudouX
        </a>{' '}
        (Apache License 2.0).
      </p>
    </main>
  );
}
