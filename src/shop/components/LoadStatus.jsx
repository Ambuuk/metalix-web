// What a list shows while its data comes from the server, or when it could not.
export default function LoadStatus({ status, what = 'Зургуудыг', onRetry }) {
  if (status === 'loading') return <p className="no-results" aria-busy="true">Ачаалж байна…</p>;
  return (
    <div className="no-results" role="alert">
      <p>{what} ачаалж чадсангүй.</p>
      <button className="clear-btn" type="button" onClick={onRetry}>Дахин оролдох</button>
    </div>
  );
}
