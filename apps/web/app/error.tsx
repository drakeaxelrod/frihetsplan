"use client";

/**
 * Shown when a page throws while it is drawn. A draft that the page cannot read would throw
 * again on every reload, so the way out clears it.
 */
export default function Fel(props: { error: Error; reset: () => void }) {
  return (
    <article className="prose">
      <h1>Något gick fel på sidan</h1>
      <p className="lead">
        Sidan kunde inte visas. Felet är hos oss, inte i något du har gjort. Dina sparade planer är
        inte ändrade.
      </p>
      <p>
        <button type="button" className="button" onClick={props.reset}>
          Försök igen
        </button>
      </p>
      <p>
        Hjälper det inte kan utkastet i den här fliken vara det som sidan inte kan läsa.{" "}
        <button
          type="button"
          className="link"
          onClick={() => {
            try {
              window.sessionStorage.clear();
            } catch {
              // Nothing was stored.
            }
            window.location.assign(window.location.pathname);
          }}
        >
          Rensa utkastet och ladda om
        </button>
        . <a href="/kontakt/">Berätta gärna vad som hände</a>, så rättar vi det.
      </p>
    </article>
  );
}
