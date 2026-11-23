"use client";

import { useRef, useState, type FormEvent } from "react";
import { ArrowUpRight, Library, Plus, Upload, X } from "lucide-react";
import { uploadBookArchives, type BookUploadResult } from "@/services/import";
import { fetchJson, useSeriesList } from "@/services/library";
import type { ImportSeriesTarget } from "@/components/import-series-context";
import { SERIES_FORMATS, type SeriesFormat } from "@/types/library";

type Props = {
  scanning: boolean;
  initialSeries?: ImportSeriesTarget;
  onClose: () => void;
  onScanLibrary?: () => void;
  onImportComplete: (result: BookUploadResult) => Promise<void>;
};

function suggestedChapterNumber(name: string, fallback: number) {
  const match = name.match(/(?:chapter|ch|vol(?:ume)?)[ ._-]*(\d+)/i);
  return match ? Number(match[1]) : fallback;
}

function suggestedSeriesTitle(name: string) {
  const withoutExtension = name.replace(/\.(cbz|zip|cbr)$/i, "");
  const title = withoutExtension.replace(/(?:chapter|ch|vol(?:ume)?)[ ._-]*\d+.*$/i, "").replace(/[._-]+/g, " ").trim();
  return title || "New Series";
}

export function ImportDialog({ scanning, initialSeries, onClose, onScanLibrary, onImportComplete }: Props) {
  const [seriesMode, setSeriesMode] = useState<"new" | "existing">(initialSeries ? "existing" : "new");
  const [seriesTitle, setSeriesTitle] = useState("");
  const [seriesId, setSeriesId] = useState(initialSeries?.id ?? "");
  const [seriesFormat, setSeriesFormat] = useState<SeriesFormat>("Manga");
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [authorName, setAuthorName] = useState("");
  const [description, setDescription] = useState("");
  const [genres, setGenres] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [chapterNumbers, setChapterNumbers] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadJobId, setUploadJobId] = useState<string | null>(null);
  const [jobProgress, setJobProgress] = useState({ progress: 0, total: 0 });
  const [jobStatus, setJobStatus] = useState("queued");
  const [cancelRequested, setCancelRequested] = useState(false);
  const [error, setError] = useState("");
  const uploadController = useRef<AbortController | null>(null);
  const { data: library, isLoading: loadingSeries, error: seriesError } = useSeriesList({ limit: 500, sort: "title", enabled: !initialSeries });
  const existingSeries = library?.items ?? [];

  const selectFiles = (selectedFiles: File[]) => {
    if (selectedFiles.length > 100) {
      setFiles([]);
      setChapterNumbers([]);
      setError("Select no more than 100 chapter archives at a time.");
      return;
    }
    setError("");
    setFiles(selectedFiles);
    if (!seriesTitle && selectedFiles[0]) setSeriesTitle(suggestedSeriesTitle(selectedFiles[0].name));
    const usedNumbers = new Set<number>();
    setChapterNumbers(selectedFiles.map((file, index) => {
      let number = suggestedChapterNumber(file.name, index + 1);
      while (usedNumbers.has(number)) number += 1;
      usedNumbers.add(number);
      return String(number);
    }));
  };

  const submitUpload = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setUploading(true);
    setUploadProgress(0);
    setUploadJobId(null);
    setJobProgress({ progress: 0, total: 0 });
    setJobStatus("queued");
    setCancelRequested(false);
    const controller = new AbortController();
    uploadController.current = controller;
    try {
      const chapters = files.map((file, index) => ({
        file,
        chapterNumber: Number(chapterNumbers[index]),
      }));
      const result = await uploadBookArchives({
        ...(seriesMode === "existing" ? { seriesId } : { seriesTitle }),
        chapters,
        ...(seriesMode === "new" ? { authorName, description, genres, format: seriesFormat, cover: coverFile ?? undefined } : {}),
      }, setUploadProgress, setUploadJobId, (progress, total, status) => {
        setJobProgress({ progress, total });
        setJobStatus(status);
      }, controller.signal);
      await onImportComplete(result);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "The archives could not be uploaded.");
    } finally {
      uploadController.current = null;
      setUploading(false);
    }
  };

  const cancelUpload = async () => {
    if (!uploadJobId) {
      uploadController.current?.abort();
      return;
    }
    setCancelRequested(true);
    try {
      await fetchJson(`/api/library/uploads/${uploadJobId}/cancel`, { method: "POST", body: "{}" });
    } catch (cancelError) {
      setCancelRequested(false);
      setError(cancelError instanceof Error ? cancelError.message : "Could not cancel this upload.");
    }
  };

  return (
    <div className="overlay-backdrop" onMouseDown={(event) => event.target === event.currentTarget && !uploading && onClose()}>
      <div className="import-dialog import-dialog-upload" role="dialog" aria-modal="true" aria-labelledby="import-title">
        <button className="dialog-close import-close" onClick={onClose} aria-label="Close import dialog" disabled={uploading}><X size={17} /></button>
        <div className="dialog-icon"><Plus size={20} /></div>
        <p className="eyebrow">{initialSeries ? "CONTINUE READING" : "GROW YOUR COLLECTION"}</p>
        <h2 id="import-title">{initialSeries ? "Add chapters." : "Import chapters."}</h2>
        <p className="import-description">{initialSeries ? `Upload new chapters directly to ${initialSeries.title}.` : "Add one or more CBZ, ZIP, or CBR chapters to a new series or continue an existing one."}</p>

        <form className="import-upload-form" onSubmit={(event) => void submitUpload(event)}>
          {!initialSeries && <div className="import-series-mode" role="group" aria-label="Series destination">
            <button type="button" className={seriesMode === "new" ? "selected" : ""} onClick={() => { setSeriesMode("new"); setSeriesId(""); }}>
              <Plus size={14} /> New series
            </button>
            <button type="button" className={seriesMode === "existing" ? "selected" : ""} onClick={() => setSeriesMode("existing")}>
              <Library size={14} /> Existing series
            </button>
          </div>}
          {initialSeries ? (
            <label className="import-upload-field">
              <span>Series destination</span>
              <input value={initialSeries.title} readOnly />
            </label>
          ) : seriesMode === "new" ? (
            <label className="import-upload-field">
              <span>Series name <b>Required</b></span>
              <input value={seriesTitle} onChange={(event) => setSeriesTitle(event.target.value)} maxLength={100} required placeholder="e.g. The Moonlit Garden" />
            </label>
          ) : (
            <label className="import-upload-field">
              <span>Choose a series <b>Required</b></span>
              <select value={seriesId} onChange={(event) => setSeriesId(event.target.value)} required disabled={uploading || loadingSeries || existingSeries.length === 0}>
                <option value="">{loadingSeries ? "Loading your series…" : "Select an existing series"}</option>
                {existingSeries.map((series) => <option value={series.id} key={series.id}>{series.title} · {series.chapters} chapters</option>)}
              </select>
              {seriesError && <small role="alert">Could not load series: {seriesError.message}</small>}
              {!loadingSeries && !seriesError && existingSeries.length === 0 && <small>No series found yet. Create a new series or scan your library first.</small>}
            </label>
          )}
          {seriesMode === "new" && <>
            <label className="import-upload-field">
              <span>Series type</span>
              <select value={seriesFormat} onChange={(event) => setSeriesFormat(event.target.value as SeriesFormat)} disabled={uploading || scanning}>
                {SERIES_FORMATS.map((format) => <option value={format} key={format}>{format}</option>)}
              </select>
            </label>
            <label className="import-upload-field">
              <span>Cover image <b>Optional</b></span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                disabled={uploading || scanning}
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0] ?? null;
                  if (file && file.size > 20 * 1024 * 1024) {
                    setCoverFile(null);
                    setError("Cover images must be 20 MiB or smaller.");
                    event.currentTarget.value = "";
                    return;
                  }
                  setError("");
                  setCoverFile(file);
                }}
              />
              <small>{coverFile ? `${coverFile.name} selected` : "JPEG, PNG, WebP, AVIF, or GIF · 20 MiB maximum"}</small>
            </label>
          </>}
          <label className="import-upload-field">
            <span>Chapter archives <b>Required</b></span>
            <input type="file" accept=".cbz,.zip,.cbr,application/zip,application/vnd.rar,application/x-rar-compressed" multiple required disabled={uploading || scanning} onChange={(event) => selectFiles(Array.from(event.currentTarget.files ?? []))} />
            <small>Select up to 100 chapter archives at once (2 GiB per file, 4 GiB total).</small>
          </label>

          {files.length > 0 && <div className="import-chapter-list">
            {files.map((file, index) => <label className="import-chapter-row" key={`${file.name}-${index}`}>
              <span title={file.name}>{file.name}</span>
              <span>Chapter</span>
              <input aria-label={`Chapter number for ${file.name}`} type="number" min="1" step="1" required value={chapterNumbers[index] ?? ""} onChange={(event) => setChapterNumbers((numbers) => numbers.map((number, numberIndex) => numberIndex === index ? event.target.value : number))} />
            </label>)}
          </div>}

          {seriesMode === "new" && <details className="import-optional-details">
            <summary>Series details <span>Optional</span></summary>
            <label className="import-upload-field">
              <span>Author</span>
              <input value={authorName} onChange={(event) => setAuthorName(event.target.value)} maxLength={160} placeholder="Author or artist" />
            </label>
            <label className="import-upload-field">
              <span>Description</span>
              <textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={5000} rows={3} placeholder="A short series description" />
            </label>
            <label className="import-upload-field">
              <span>Genres <small>Comma-separated</small></span>
              <input value={genres} onChange={(event) => setGenres(event.target.value)} maxLength={1200} placeholder="Adventure, Fantasy" />
            </label>
          </details>}

          {uploading && <div className="upload-progress">
            <div>
              <span role="status">{uploadJobId
                ? cancelRequested ? "Cancellation requested…" : jobStatus === "queued" ? "Upload queued…" : `Processing archives · ${jobProgress.progress}/${jobProgress.total}`
                : "Uploading chapter archives…"}</span>
              <strong>{uploadJobId ? `${jobProgress.total ? Math.round(jobProgress.progress / jobProgress.total * 100) : 0}%` : `${uploadProgress}%`}</strong>
            </div>
            <progress aria-label={uploadJobId ? "Archive processing progress" : "Archive upload progress"} max="100" value={uploadJobId && jobProgress.total ? Math.round(jobProgress.progress / jobProgress.total * 100) : uploadProgress} />
            <button type="button" className="upload-cancel" onClick={() => void cancelUpload()} disabled={cancelRequested}>
              {cancelRequested ? "Cancelling…" : "Cancel upload"}
            </button>
          </div>}
          {error && <p className="import-upload-error" role="alert">{error}</p>}
          <button className="import-upload-submit" type="submit" disabled={uploading || scanning || files.length === 0 || (seriesMode === "existing" && !seriesId)}>
            <Upload size={15} />{uploading ? "Uploading…" : scanning ? "Library scan in progress…" : files.length ? `Upload ${files.length} chapter${files.length === 1 ? "" : "s"}` : "Upload chapters"}
          </button>
        </form>

        {onScanLibrary && <div className="import-existing">
          <span>Already have books in the folder?</span>
          <button onClick={onScanLibrary} disabled={scanning || uploading}><Library size={15} /><span>{scanning ? "Scan in progress" : "Scan existing books"}</span><ArrowUpRight size={14} /></button>
        </div>}
        <p className="import-footnote">Local-only · Archives stay on this device</p>
      </div>
    </div>
  );
}
