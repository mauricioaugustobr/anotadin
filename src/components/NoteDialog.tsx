import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export function NoteDialog({
  title,
  close,
  side,
  children,
}: {
  title: string;
  close: () => void;
  side?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return createPortal(
    <dialog
      ref={ref}
      className={side ? 'note-dialog side-preview' : 'note-dialog'}
      aria-label={title}
      onCancel={close}
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="note-dialog-inner">
        <div className="note-dialog-head">
          <strong>{title}</strong>
          <button aria-label="Fechar" onClick={close}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </dialog>,
    document.body
  );
}
