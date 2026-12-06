/** A sentence with the chosen words in bold (or just the words, when the sentence doesn't contain them). */
export function InContext({ sentence, quote, max = 240 }: { sentence: string; quote: string; max?: number }) {
  const at = sentence && quote ? sentence.indexOf(quote) : -1;
  if (at < 0) {
    const text = sentence || quote;
    return <>{text.length > max ? `${text.slice(0, max)}…` : text}</>;
  }
  return (
    <>
      {sentence.slice(0, at)}
      <b>{quote}</b>
      {sentence.slice(at + quote.length)}
    </>
  );
}
