import { Link } from 'react-router';
import { formatDate } from '../../lib/dates';
import { ORDER_OWN } from '../data/content';
import { finished, type AiImage } from '../data/ai';
import DownloadButton from './DownloadButton';

/** The customer's AI images, each to download or to order as a print. */
export default function AiImageGrid({ images }: { images: AiImage[] }) {
  return (
    <ul className="ai-mine-grid">
      {images.map((image) => (
        <li key={image.id}>
          <span className="ai-mine-pic">
            {finished(image) ? <img src={image.upload.url} alt={image.title} loading="lazy" /> : <span className="ai-spinner" />}
          </span>
          <div>
            <div className="t">{image.title}</div>
            <div className="d">{finished(image) ? formatDate(image.createdAt) : 'Бүтээж байна…'}</div>
          </div>
          {finished(image) && (
            <div className="ai-mine-tools">
              <Link className="shop-btn shop-btn-outline" to={ORDER_OWN.to} state={{ upload: image.upload }}>Хэвлүүлэх</Link>
              <DownloadButton url={image.upload.url} name={`metalix-ai-${image.id.slice(0, 8)}`} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
