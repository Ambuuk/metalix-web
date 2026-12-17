import { Link } from 'react-router';
import { removeLine, setLineQty, useCart } from '../cart';
import { findProduct, ROUTES } from '../data/content';
import { money, priceOf, sizeText } from '../data/sizes';
import { CloseIcon, TrashIcon } from '../icons';

export default function CartDrawer({ ref }) {
  const lines = useCart();
  const total = lines.reduce((sum, l) => sum + priceOf(l) * l.qty, 0);
  const close = () => ref.current.close();

  return (
    <dialog
      className="cart"
      ref={ref}
      aria-label="Таны сагс"
      data-lenis-prevent
      onClick={(e) => { if (e.target === e.currentTarget) close(); }}
    >
      <div className="cart-in">
        <div className="cart-head">
          <h2>Таны сагс</h2>
          <button className="icon-btn" type="button" aria-label="Сагс хаах" onClick={close}><CloseIcon /></button>
        </div>

        {lines.length === 0 ? (
          <div className="cart-empty">
            <p>Таны сагс хоосон байна.</p>
            <Link className="shop-btn shop-btn-outline" to={ROUTES.category} onClick={close}>Бүтээгдэхүүн үзэх</Link>
          </div>
        ) : (
          <>
            <ul className="cart-lines">
              {lines.map((l) => {
                const { art, wide } = findProduct(l.id) ?? {}; // a print may leave the shop while it is in a cart
                return (
                  <li key={l.key}>
                    <span className="cart-thumb brushed">{art && !l.custom && <img src={art.src} alt="" />}</span>
                    <div className="cart-copy">
                      <span className="t">{l.custom ? 'Өөрийн зураг' : l.name}<b>{money(priceOf(l) * l.qty)}</b></span>
                      <span className="d">{sizeText({ size: l.size, wide })}</span>
                      <span className="d">{l.mount}</span>
                      <div className="cart-row">
                        <div className="qty" role="group" aria-label={`${l.name}: тоо ширхэг`}>
                          <button type="button" aria-label="Хасах" disabled={l.qty === 1} onClick={() => setLineQty(l.key, l.qty - 1)}>−</button>
                          <span aria-live="polite">{l.qty}</span>
                          <button type="button" aria-label="Нэмэх" onClick={() => setLineQty(l.key, l.qty + 1)}>+</button>
                        </div>
                        <button className="icon-btn" type="button" aria-label={`${l.name}: сагснаас хасах`} onClick={() => removeLine(l.key)}><TrashIcon /></button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="cart-foot">
              <div className="cart-total"><span>Нийт дүн</span><span>{money(total)}</span></div>
              <button className="shop-btn shop-btn-primary" type="button">Захиалах</button>
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
