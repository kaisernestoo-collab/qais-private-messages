"use client";

const EMOJIS = [
  "😀","😁","😂","🤣","😊","😍","😘","😎","🤔","😅","😉","🙂",
  "🥹","😢","😭","😡","😴","🤯","🥳","🤗","🙄","😬","😇","🤩",
  "👍","👎","👏","🙌","🙏","💪","👋","🤝","👀","🔥","✨","🎉",
  "❤️","💙","🖤","💔","💯","✅","❌","⚡","🌟","☕","🍕","🎵",
];

export function EmojiPicker({ onPick }: { onPick: (emoji: string) => void }) {
  return (
    <div role="listbox" aria-label="Emoji" className="animate-pop absolute bottom-full left-0 z-10 mb-2 grid w-[280px] grid-cols-8 gap-0.5 rounded-2xl border border-neutral-200 bg-white p-2 shadow-xl">
      {EMOJIS.map((e) => (
        <button key={e} type="button" onClick={() => onPick(e)} className="rounded-lg p-1.5 text-xl transition hover:bg-neutral-100">
          {e}
        </button>
      ))}
    </div>
  );
}
