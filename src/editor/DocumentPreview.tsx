import { useEffect, useState } from 'react';
import { readFileAsDataURL } from '@/lib/files';
import type { ImageData } from '@/types';

export async function readDocument(file: File): Promise<ImageData> {
  if (!(await file.slice(0, 5).text()).startsWith('%PDF-')) throw new Error('PDF inválido');
  const pdf = await readFileAsDataURL(new File([file], file.name, { type: 'application/pdf' }));
  return { src: '', pdf, filename: file.name, caption: '' };
}

export function DocumentPreview({ pdf, name }: { pdf: string; name: string }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let src = '';
    try {
      if (!pdf.startsWith('data:application/pdf;base64,')) throw new Error();
      const bytes = atob(pdf.slice(pdf.indexOf(',') + 1));
      if (!bytes.startsWith('%PDF-')) throw new Error();
      const blob = new Blob([Uint8Array.from(bytes, (c) => c.charCodeAt(0))], { type: 'application/pdf' });
      src = URL.createObjectURL(blob);
      setUrl(src);
    } catch {
      setUrl('');
    }
    return () => {
      if (src) URL.revokeObjectURL(src);
    };
  }, [pdf]);
  if (!url) return <p role="status">Prévia do documento indisponível.</p>;
  return (
    <div className="pdf-frame">
      <object data={url} type="application/pdf" aria-label={name}>
        <p>O navegador não exibe PDF aqui. Use o botão abaixo para baixar o arquivo.</p>
      </object>
      <a href={url} download={name}>
        Baixar {name}
      </a>
    </div>
  );
}
