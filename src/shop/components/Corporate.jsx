import { CONTACT } from '../data/content';
import { UploadIcon } from '../icons';

export default function Corporate() {
  return (
    <section className="shop-section" id="corporate">
      <div className="wrap corp-grid">
        <div className="corp-card custom">
          <h2>Өөрийн дизайнаар захиал</h2>
          <p>Зураг, лого, бичвэрээ оруулаад хэмжээгээ сонгоно уу. Хэвлэхээс өмнө урьдчилсан харагдацыг танд илгээнэ.</p>
          <input className="sr-only" id="shop-upload" type="file" />
          <label className="dropzone" htmlFor="shop-upload">
            <UploadIcon width="28" height="28" />
            <span className="t">Файлаа энд чирж оруулах эсвэл сонгох</span>
            <span className="d">JPG · PNG · PDF</span>
          </label>
        </div>
        <div className="corp-card branding">
          <div className="corp-plate brushed"></div>
          <div className="corp-copy">
            <span className="kicker">Байгууллагад</span>
            <h2>Брэндийн өнгөөр, их хэмжээгээр</h2>
            <p>Оффис, дэлгүүр, ресторан, зочид буудлынхаа хананд зориулсан металл зургуудыг нэгэн жигд чанартай захиалаарай.</p>
          </div>
          <div className="shop-actions">
            <a className="shop-btn shop-btn-primary" href="#corporate">Үнийн санал авах</a>
            <a className="shop-btn shop-btn-outline" href="#corporate">{CONTACT.phone}</a>
          </div>
        </div>
      </div>
    </section>
  );
}
