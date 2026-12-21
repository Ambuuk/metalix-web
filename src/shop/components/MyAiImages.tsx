import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { AI_EDIT } from '../data/content';
import { aiErrorMessage, listMyAiImages, type AiImage } from '../data/ai';
import AiImageGrid from './AiImageGrid';

/** The signed-in customer's AI images on the account page. */
export default function MyAiImages() {
  const [images, setImages] = useState<AiImage[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let gone = false;
    listMyAiImages().then(
      (r) => !gone && setImages(r.images),
      (err: unknown) => !gone && setError(aiErrorMessage(err)),
    );
    return () => { gone = true; };
  }, []);

  return (
    <section className="ai-mine" aria-labelledby="my-ai-title">
      <h2 id="my-ai-title" className="co-title">Миний AI зургууд</h2>
      {error && <p className="account-error" role="alert">{error}</p>}
      {!error && !images && <p className="account-note">Ачаалж байна…</p>}
      {images?.length === 0 && (
        <p className="account-note">Та одоогоор AI зураг бүтээгээгүй байна. <Link to={AI_EDIT.to}>{AI_EDIT.label} →</Link></p>
      )}
      {!!images?.length && <AiImageGrid images={images} />}
    </section>
  );
}
