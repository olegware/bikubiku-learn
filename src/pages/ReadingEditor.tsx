import { useEffect, useMemo, useState } from 'preact/hooks';
import { del, get, post, put } from '../api';
import { L } from '../components/Bi';
import { ErrorBox, Loading } from '../components/Status';
import { both, ja } from '../i18n';
import { navigate } from '../router';
import { MAX_TEXT_CHARS, parseText } from '../../shared/textformat';
import { suggestTitle } from '../ocr/clean';
import type { ScanProgress } from '../ocr/scan';

type ScanResult = '' | 'done' | 'nothing' | 'failed';

/** Add or edit one of "My readings": paste, open a .txt file, or scan photos. */
export function ReadingEditor({ id }: { id?: string }) {
  const isNew = !id;
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [ready, setReady] = useState(isNew);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [scan, setScan] = useState<ScanProgress | null>(null);
  const [scanResult, setScanResult] = useState<ScanResult>('');

  useEffect(() => {
    if (!id) return;
    get<{ text: { title: string; body: string } }>(`/my-texts/${encodeURIComponent(id)}`)
      .then((r) => {
        setTitle(r.text.title);
        setBody(r.text.body);
        setReady(true);
      })
      .catch((e) => setError(e.message));
  }, [id]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty || scan) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, scan]);

  const plainLength = useMemo(() => parseText(body).plain.length, [body]);
  const tooLong = plainLength > MAX_TEXT_CHARS;

  /** Add new text below what is already there, and fill in a title if there is none. */
  function addText(text: string) {
    setBody((b) => (b.trim() ? `${b.replace(/\s+$/, '')}\n\n${text}` : text));
    setTitle((t) => (t.trim() ? t : suggestTitle(text)));
    setDirty(true);
  }

  async function onPhotos(e: Event) {
    const input = e.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (files.length === 0) return;
    setError('');
    setScanResult('');
    setScan({ file: 0, files: files.length, stage: 'preparing', progress: 0 });
    try {
      const { scanImages } = await import('../ocr/scan');
      const pages = (await scanImages(files, setScan)).filter((p) => p.trim());
      if (pages.length === 0) {
        setScanResult('nothing');
      } else {
        addText(pages.join('\n\n'));
        setScanResult('done');
      }
    } catch (err) {
      console.error(err);
      setScanResult('failed');
    } finally {
      setScan(null);
    }
  }

  async function onFile(e: Event) {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!/\.(txt|md|markdown)$/i.test(file.name) && file.type !== 'text/plain') {
      setError('.txt のファイルを選んでください。 / Please choose a .txt file.');
      return;
    }
    const text = (await file.text()).replace(/^﻿/, '');
    addText(text);
    setTitle((t) => (t.trim() && t !== suggestTitle(text) ? t : file.name.replace(/\.[^.]+$/, '')));
  }

  async function save(e: Event) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const payload = { title: title.trim() || suggestTitle(body) || 'Untitled', body };
      let textId = id;
      if (isNew) textId = String((await post<{ id: number }>('/my-texts', payload)).id);
      else await put(`/my-texts/${id}`, payload);
      setDirty(false);
      navigate(`/read/${textId}`, isNew);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm(both('confirmDeleteReading'))) return;
    setBusy(true);
    try {
      await del(`/my-texts/${id}`);
      setDirty(false);
      navigate('/', true);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  if (!ready) return <main class="page">{error ? <ErrorBox message={error} /> : <Loading />}</main>;

  const scanning = scan !== null;
  const pct = scan ? Math.round(scan.progress * 100) : 0;

  return (
    <main class="page reading-editor">
      <p class="crumbs">
        <a href="/">
          ← <L k="back" inline />
        </a>
      </p>
      <h1 class="page-title">
        <L k={isNew ? 'addReading' : 'editReading'} inline />
      </h1>
      <p class="muted small">
        <L k="teacherCanSeeReadings" inline />
      </p>
      {error && <ErrorBox message={error} />}

      <form class="form" onSubmit={save}>
        <div class="scan-box">
          <div class="btn-group">
            <label class={`btn btn-primary upload${scanning ? ' disabled' : ''}`}>
              <L k="scanPhoto" inline />
              <input type="file" accept="image/*" multiple disabled={scanning} onChange={onPhotos} aria-label={both('scanPhoto')} />
            </label>
            <label class={`btn upload${scanning ? ' disabled' : ''}`}>
              <L k="openFile" inline />
              <input type="file" accept=".txt,.md,text/plain" disabled={scanning} onChange={onFile} aria-label={both('openFile')} />
            </label>
          </div>
          <p class="field-hint">
            <L k="scanHint" />
          </p>
          {scan && (
            <div class="scan-progress" role="status" aria-live="polite">
              <span lang="ja">
                {scan.stage === 'preparing' ? (
                  ja('scanPreparing')
                ) : (
                  <>
                    {ja('scanReading')} {scan.files > 1 && `${scan.file + 1} / ${scan.files} 枚目`}
                  </>
                )}
              </span>
              <progress max={100} value={pct} />
            </div>
          )}
          {scanResult && !scan && (
            <p class={scanResult === 'done' ? 'notice' : 'form-error'} role="status">
              <L k={scanResult === 'done' ? 'scanDone' : scanResult === 'nothing' ? 'scanNothing' : 'scanFailed'} />
            </p>
          )}
        </div>

        <label class="field">
          <L k="readingTitle" inline />
          <input
            name="title"
            value={title}
            maxLength={200}
            onInput={(e) => {
              setTitle((e.target as HTMLInputElement).value);
              setDirty(true);
            }}
            lang="en"
          />
        </label>
        <div class="field">
          <label for="reading-body">
            <L k="readingBody" inline />
          </label>
          <textarea
            id="reading-body"
            class="reading-body"
            rows={14}
            value={body}
            onInput={(e) => {
              setBody((e.target as HTMLTextAreaElement).value);
              setDirty(true);
            }}
            spellcheck={false}
            lang="en"
          />
          <div class="editor-help">
            <span>
              <L k="paragraphHelp" inline />
            </span>
            <span class={tooLong ? 'over' : ''}>
              {plainLength.toLocaleString()} / {MAX_TEXT_CHARS.toLocaleString()} <L k="characters" inline />
            </span>
          </div>
          <p class="field-hint">
            <L k="liveTextTip" />
          </p>
        </div>
        <div class="btn-group">
          <button class="btn btn-primary" type="submit" disabled={busy || scanning || tooLong || !body.trim()}>
            <L k="saveAndRead" inline />
          </button>
          {dirty && (
            <span class="muted small">
              <L k="unsavedChanges" inline />
            </span>
          )}
          {!isNew && (
            <button class="btn btn-danger push-right" type="button" disabled={busy} onClick={remove}>
              <L k="deleteReading" inline />
            </button>
          )}
        </div>
      </form>
    </main>
  );
}
