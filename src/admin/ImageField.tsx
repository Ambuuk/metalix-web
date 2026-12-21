import { useEffect, useId, useState, type DragEvent } from 'react';
import { checkImage, IMAGE_TYPES } from '../lib/image-check';

export interface ChosenImage {
  file: File;
  width: number;
  height: number;
  /** An object URL for the preview; revoked when the image is replaced or dropped. */
  preview: string;
}

async function measure(file: File): Promise<ChosenImage> {
  const { width, height } = await checkImage(file);
  return { file, width, height, preview: URL.createObjectURL(file) };
}

const fileSize = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

/** The product's picture: the current one, or a newly chosen file (shown before it is uploaded). */
export default function ImageField({
  current,
  chosen,
  onChoose,
  error,
}: {
  current: { url: string; width: number; height: number } | null;
  chosen: ChosenImage | null;
  onChoose: (image: ChosenImage | null) => void;
  error?: string;
}) {
  const id = useId();
  const [problem, setProblem] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => () => { if (chosen) URL.revokeObjectURL(chosen.preview); }, [chosen]);

  const take = async (file: File | undefined) => {
    if (!file) return;
    try {
      onChoose(await measure(file));
      setProblem(null);
    } catch (err) {
      setProblem((err as Error).message);
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    void take(e.dataTransfer.files[0]);
  };

  const shown = chosen ? { url: chosen.preview, width: chosen.width, height: chosen.height } : current;
  const message = problem ?? error;

  return (
    <div className="adm-field">
      <span className="pdp-label">Зураг</span>
      <label
        className={'adm-drop' + (dragging ? ' over' : '') + (shown ? ' has-image' : '')}
        htmlFor={id}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        {shown && <img src={shown.url} alt="" />}
        <span className="adm-drop-copy">
          <b>{shown ? 'Зураг солих' : 'Зураг сонгох'}</b>
          <span>Чирж оруулах эсвэл дарж сонгох · JPEG, PNG, WebP · 20 MB хүртэл</span>
        </span>
      </label>
      <input
        className="sr-only"
        id={id}
        type="file"
        accept={IMAGE_TYPES.join(',')}
        onChange={(e) => { void take(e.target.files?.[0]); e.target.value = ''; }}
      />
      {shown && (
        <p className="adm-hint">
          {shown.width}×{shown.height}px · {shown.width > shown.height ? 'Хэвтээ' : 'Босоо'}
          {chosen && <> · {fileSize(chosen.file.size)} · <b>хадгалахад байршуулна</b></>}
          {chosen && (
            <> · <button className="adm-link" type="button" onClick={() => onChoose(null)}>болих</button></>
          )}
        </p>
      )}
      {message && <p className="adm-error" role="alert">{message}</p>}
    </div>
  );
}
