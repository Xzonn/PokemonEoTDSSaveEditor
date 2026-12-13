import { useRef } from "react";
import { exportSave } from "../save/save";
import type { Sample } from "../save/types";

interface HeaderProps {
  sample: Sample | null;
  invalid: boolean;
  onError: (message: string) => void;
  onUpload: (file: File) => void;
  onDownload: (sample: Sample) => void;
}

export function downloadFile(file: string, bytes: Uint8Array<ArrayBuffer>) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([bytes], { type: "application/octet-stream" }));
  link.download = file;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function Header({ sample, invalid, onUpload, onDownload, onError }: HeaderProps) {
  const input = useRef<HTMLInputElement>(null);

  function download() {
    if (!sample) return;
    const bytes = exportSave(sample);
    if (typeof bytes === "string") return onError(bytes);
    downloadFile(sample.file, bytes);
    onDownload(sample);
  }

  return (
    <header className="se-header">
      <div className="se-wrap se-nav">
        <h1 className="se-brand">探险队存档编辑器</h1>
        {sample && <strong className="se-edition">{sample.title}</strong>}
        <span
          className="se-filename"
          title={sample?.file}
        >
          {sample?.file}
        </span>
        <div className="se-file-controls">
          <input
            id="save-file"
            ref={input}
            type="file"
            accept=".sav,.dsv"
            hidden
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              if (file) onUpload(file);
              event.currentTarget.value = "";
            }}
          />
          {sample && (
            <>
              <button
                className="se-button se-secondary"
                onClick={() => input.current!.click()}
              >
                上传存档
              </button>
              <button
                className="se-button se-primary"
                disabled={invalid}
                onClick={download}
              >
                下载存档
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
