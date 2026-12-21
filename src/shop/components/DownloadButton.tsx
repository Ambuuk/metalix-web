import { useState } from 'react';
import { downloadImage } from '../../lib/download';

/** Downloads an image at full size. */
export default function DownloadButton({ url, name, className = 'shop-btn shop-btn-outline' }: { url: string; name: string; className?: string }) {
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
  const save = async () => {
    setState('busy');
    try {
      await downloadImage(url, name);
      setState('idle');
    } catch {
      setState('failed');
    }
  };
  return (
    <button className={className} type="button" disabled={state === 'busy'} onClick={() => void save()}>
      {state === 'busy' ? 'Татаж байна…' : state === 'failed' ? 'Татаж чадсангүй, дахин' : 'Татах'}
    </button>
  );
}
