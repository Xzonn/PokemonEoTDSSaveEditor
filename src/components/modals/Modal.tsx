import { useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";
import { X } from "lucide-react";

interface ModalProps {
  title: string;
  children: ReactNode;
  action: string;
  disabled?: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function Modal({ title, children, action, disabled, onClose, onConfirm }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      className="se-dialog"
      ref={ref}
      aria-labelledby="se-dialog-title"
      onCancel={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="se-modal">
        <div className="se-heading">
          <h2 id="se-dialog-title">{title}</h2>
          <button
            className="se-button se-icon"
            title="关闭"
            onClick={onClose}
          >
            <X />
          </button>
        </div>
        <div className="se-content">{children}</div>
        <div className="se-modal-actions">
          <button
            className="se-button se-secondary"
            onClick={onClose}
          >
            取消
          </button>
          <button
            className="se-button se-primary"
            disabled={disabled}
            onClick={onConfirm}
          >
            {action}
          </button>
        </div>
      </div>
    </dialog>
  );
}
