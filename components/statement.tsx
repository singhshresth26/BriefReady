import { stages, type Scope, type Receipt } from "@/lib/proposal";

export function Statement({ scope, receipt }: { scope: Scope; receipt?: Receipt }) {
  const amount = Math.round(Number(scope.amount) * 100);
  const first = Math.round((amount * scope.split[0]) / 100);
  const second = Math.round((amount * (scope.split[0] + scope.split[1])) / 100);
  const payments = [first, second - first, amount - second];
  const money = (n: number) =>
    new Intl.NumberFormat(undefined, { style: "currency", currency: scope.currency }).format(n);
  return (
    <article className="paper">
      <small>{scope.provider || "Project proposal"}</small>
      <h1>Statement of work</h1>
      <h2>{scope.title}</h2>
      {scope.client && <p>Prepared for {scope.client}</p>}
      <p>
        Issued {scope.issued} · Valid until {scope.validUntil}
      </p>
      <h3>Work included</h3>
      {scope.work.length ? (
        <ul>
          {scope.work.map((v, i) => (
            <li key={i}>{v}</li>
          ))}
        </ul>
      ) : (
        <p>To be agreed</p>
      )}
      <div className="outside">
        <h3>Out of scope · Confirmed exclusions</h3>
        {scope.exclusions.length ? (
          scope.exclusions.map((v, i) => <p key={i}>{v}</p>)
        ) : (
          <p>No exclusions confirmed.</p>
        )}
      </div>
      <h3>Timeline</h3>
      <p>{scope.timing || "To be agreed"}</p>
      <h3>Assumptions and responsibilities</h3>
      <p>{scope.assumptions || "To be agreed"}</p>
      <h3>Approval criteria</h3>
      <p>{scope.approval || "To be agreed"}</p>
      <h3>Changes to scope</h3>
      <p>{scope.changes || "To be agreed"}</p>
      <h3>Payment schedule</h3>
      <p>Total fee · {scope.amount ? money(amount / 100) : "To be agreed"}</p>
      {stages.map((stage, i) => (
        <div className="payment" key={stage}>
          <span>{stage}</span>
          <b>{scope.split[i]}%</b>
          {scope.amount && <span>{money(payments[i] / 100)}</span>}
        </div>
      ))}
      <section className="signature">
        {receipt ? (
          <>
            <h3>Scope locked</h3>
            <p>
              Approved by {receipt.signer} on {new Date(receipt.signedAt).toLocaleString()}
            </p>
            <small>
              Approval reference · {receipt.fingerprint.slice(0, 12).match(/.{4}/g)?.join("-")}
            </small>
          </>
        ) : (
          <>
            <h3>Client approval</h3>
            <p>Signature ____________________ &nbsp; Date ____________</p>
          </>
        )}
      </section>
    </article>
  );
}
