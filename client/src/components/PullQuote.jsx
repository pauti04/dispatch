export default function PullQuote({ text }) {
  if (!text) return null;
  return (
    <figure className="pull-quote">
      <blockquote className="pull-quote-text">{text}</blockquote>
    </figure>
  );
}
