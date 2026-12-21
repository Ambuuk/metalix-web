import { CONTACT, PICKUP_MAP } from '../data/content';

/** The pickup address with a Google map of it, and a link that opens the place in Maps (the app on phones). */
export default function PickupMap({ note }: { note?: string }) {
  return (
    <div className="pickup">
      <div className="pickup-head">
        <span className="pickup-label">Авах хаяг</span>
        <b>{CONTACT.address}</b>
        {note && <span className="pickup-note">{note}</span>}
      </div>
      <iframe
        className="pickup-map"
        src={PICKUP_MAP.embed}
        title={`Газрын зураг: ${CONTACT.address}`}
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
      />
      <a className="pickup-link" href={PICKUP_MAP.link} target="_blank" rel="noreferrer">Google Maps-ээр нээх ↗</a>
    </div>
  );
}
