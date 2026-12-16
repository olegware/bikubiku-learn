import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { del, get, post, put } from '../api';
import { J, L } from '../components/Bi';
import { Pic } from '../components/Pic';
import { ErrorBox, Loading, PageHead } from '../components/Status';
import { t, both } from '../i18n';
import { navigate } from '../router';
import { MAX_TEXT_CHARS, parseText } from '../../shared/textformat';
import { crop, loadPhoto, rotate, Scanner, type Box, type ScanProgress } from '../ocr/scan';
import { PhotoCropper } from './PhotoCropper';
import { tx } from '../lang';

type ScanResult = '' | 'done' | 'nothing' | 'failed';

/**
 * Add or edit one of "My readings". The student types a title, then adds the
 * text by scanning photos (rotate + choose the part for each photo), opening a
 * .txt file, or pasting/typing.
 */
export function ReadingEditor({ id }: { id?: string }) {
  const isNew = !id;
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [ready, setReady] = useState(isNew);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [scanResult, setScanResult] = useState<ScanResult>('');

  // photo scanning: the chosen photos, the one on screen, its rotation
  const [files, setFiles] = useState<File[]>([]);
  const [fileIndex, setFileIndex] = useState(0);
  const [photo, setPhoto] = useState<HTMLCanvasElement | null>(null);
  const [turns, setTurns] = useState(0);
  const [progress, setProgress] = useState<ScanProgress | null>(null);
  const [partEmpty, setPartEmpty] = useState(false);
  const scanner = useRef<Scanner | null>(null);
  const found = useRef(0);
  const rotated = useMemo(() => (photo ? rotate(photo, turns) : null), [photo, turns]);
  const scanning = files.length > 0;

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

  useEffect(() => () => scanner.current?.close(), []);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty || scanning) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, scanning]);

  const plainLength = useMemo(() => parseText(body).plain.length, [body]);
  const tooLong = plainLength > MAX_TEXT_CHARS;

  /** Add new text below what is already there. */
  function addText(text: string) {
    setBody((b) => (b.trim() ? `${b.replace(/\s+$/, '')}\n\n${text}` : text));
    setDirty(true);
  }

  // ---------- photos ----------

  function finishScan(result: ScanResult) {
    setFiles([]);
    setPhoto(null);
    setFileIndex(0);
    setProgress(null);
    setPartEmpty(false);
    scanner.current?.close();
    scanner.current = null;
    setScanResult(result);
  }

  async function openPhoto(list: File[], i: number) {
    setPartEmpty(false);
    try {
      setPhoto(await loadPhoto(list[i]));
      setFileIndex(i);
    } catch (err) {
      console.error(err);
      finishScan('failed');
    }
  }

  async function onPhotos(e: Event) {
    const input = e.target as HTMLInputElement;
    const list = Array.from(input.files ?? []);
    input.value = '';
    if (list.length === 0) return;
    setError('');
    setScanResult('');
    found.current = 0;
    setFiles(list);
    scanner.current ??= new Scanner(setProgress);
    scanner.current.warmUp(); // load the engine while the student chooses the part
    await openPhoto(list, 0);
  }

  function nextPhoto() {
    if (fileIndex + 1 < files.length) void openPhoto(files, fileIndex + 1);
    else finishScan(found.current > 0 ? 'done' : 'nothing');
  }

  async function readPart(box: Box) {
    if (!rotated || !scanner.current) return;
    setPartEmpty(false);
    try {
      const text = await scanner.current.read(crop(rotated, box));
      setProgress(null);
      if (!text.trim()) {
        setPartEmpty(true); // stay on this photo so they can rotate or choose again
        return;
      }
      found.current += 1;
      addText(text);
      nextPhoto();
    } catch (err) {
      console.error(err);
      finishScan('failed');
    }
  }

  // ---------- .txt files ----------

  async function onFile(e: Event) {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!/\.(txt|md|markdown)$/i.test(file.name) && file.type !== 'text/plain') {
      setError(tx('テキストファイル（.txt）を選んでください。', 'Please choose a .txt file.'));
      return;
    }
    addText((await file.text()).replace(/^﻿/, ''));
  }

  // ---------- save / delete ----------

  async function save(e: Event) {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    setBusy(true);
    setError('');
    try {
      const payload = { title: title.trim(), body };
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

  return (
    <main class="reading-editor">
      <PageHead>
        <L k={isNew ? 'addReading' : 'editReading'} inline />
      </PageHead>
      <div class="page">
      {error && <ErrorBox message={error} />}

      <form class="form" onSubmit={save}>
        <label class="field">
          <L k="readingTitle" inline />
          <input
            name="title"
            value={title}
            maxLength={200}
            required
            placeholder={t('titlePlaceholder')}
            onInput={(e) => {
              setTitle((e.target as HTMLInputElement).value);
              setDirty(true);
            }}
          />
        </label>

        <div class="scan-box">
          {!scanning && (
            <div class="scan-start">
              <Pic name="scan" h={124} />
              <div>
                <p>
                  <J k="scanHint" />
                </p>
                <div class="btn-group">
                  <label class="btn btn-primary upload">
                    <J k="scanPhoto" />
                    <input type="file" accept="image/*" multiple onChange={onPhotos} aria-label={t('scanPhoto')} />
                  </label>
                  <label class="link-btn upload">
                    <J k="openFile" />
                    <input type="file" accept=".txt,.md,text/plain" onChange={onFile} aria-label={t('openFile')} />
                  </label>
                </div>
              </div>
            </div>
          )}
          {scanning && !rotated && <Loading />}
          {scanning && rotated && (
            <PhotoCropper
              photo={rotated}
              index={fileIndex}
              total={files.length}
              progress={progress}
              onRotate={(q) => {
                setPartEmpty(false);
                setTurns((t) => (((t + q) % 4) + 4) % 4);
              }}
              onRead={readPart}
              onSkip={nextPhoto}
              onStop={() => finishScan(found.current > 0 ? 'done' : '')}
            />
          )}
          {partEmpty && (
            <p class="form-error" role="status">
              <J k="scanNothing" />
            </p>
          )}
          {scanResult && !scanning && (
            <p class={scanResult === 'done' ? 'notice' : 'form-error'} role="status">
              <J k={scanResult === 'done' ? 'scanDone' : scanResult === 'nothing' ? 'scanNothing' : 'scanFailed'} />
            </p>
          )}
        </div>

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
              <J k="paragraphHelp" />
            </span>
            <span class={tooLong ? 'over' : ''}>
              {plainLength.toLocaleString()} / {MAX_TEXT_CHARS.toLocaleString()} <J k="characters" />
            </span>
          </div>
          <p class="field-hint">
            <J k="liveTextTip" />
            <br />
            <J k="teacherCanSeeReadings" />
          </p>
        </div>
        <div class="btn-group">
          <button class="btn btn-primary btn-large" type="submit" disabled={busy || scanning || tooLong || !title.trim() || !body.trim()}>
            <J k="saveAndRead" />
          </button>
          {dirty && (
            <span class="muted small">
              <J k="unsavedChanges" />
            </span>
          )}
          {!isNew && (
            <button class="link-btn danger push-right" type="button" disabled={busy || scanning} onClick={remove}>
              <J k="deleteReading" />
            </button>
          )}
        </div>
      </form>
      </div>
    </main>
  );
}
