// Large, readable display of the sentence currently being spoken.
// Renders nothing when there's no active sentence, so it's safe to
// always mount alongside a useSpeech consumer.

export default function CaptionBar({ sentence }) {
  if (!sentence) return null;

  return (
    <div className="rounded-xl bg-slate-900 px-5 py-4 text-center">
      <p className="text-lg font-medium leading-relaxed text-white">{sentence}</p>
    </div>
  );
}
