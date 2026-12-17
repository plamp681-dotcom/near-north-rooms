// Rotating recovery quote beside the day buttons (computers only).
// Fellowship slogans and short, widely quoted phrases; no long passages from copyrighted books.
// The best-known, most-loved passages of the fellowship, the ones people know by heart.
const QUOTES = [
  ["God, grant me the serenity to accept the things I cannot change, courage to change the things I can, and wisdom to know the difference.", "The Serenity Prayer"],
  ["We admitted we were powerless over alcohol—that our lives had become unmanageable.", "Step One"],
  ["Rarely have we seen a person fail who has thoroughly followed our path.", "Alcoholics Anonymous · How It Works"],
  ["We are going to know a new freedom and a new happiness.", "The Promises"],
  ["We will suddenly realize that God is doing for us what we could not do for ourselves.", "The Promises"],
  ["God, I offer myself to Thee—to build with me and to do with me as Thou wilt.", "The Third Step Prayer"],
  ["My Creator, I am now willing that you should have all of me, good and bad.", "The Seventh Step Prayer"],
  ["Acceptance is the answer to all my problems today.", "Alcoholics Anonymous · Acceptance Was the Answer"],
  ["I am responsible. When anyone, anywhere, reaches out for help, I want the hand of A.A. always to be there.", "The Responsibility Statement"],
  ["Selfishness—self-centeredness! That, we think, is the root of our troubles.", "Alcoholics Anonymous · How It Works"],
  ["We claim spiritual progress rather than spiritual perfection.", "Alcoholics Anonymous · How It Works"],
  ["Half measures availed us nothing. We stood at the turning point.", "Alcoholics Anonymous · How It Works"],
  ["Our real purpose is to fit ourselves to be of maximum service to God and the people about us.", "Alcoholics Anonymous · Into Action"],
  ["We will intuitively know how to handle situations which used to baffle us.", "The Promises"],
  ["Abandon yourself to God as you understand God. May God bless you and keep you until then.", "Alcoholics Anonymous · A Vision for You"],
  ["Let's not louse this thing up. Let's keep it simple.", "Dr. Bob, co-founder"],
];

export function startQuotes(el, reduce) {
  if (!el) return;
  let i = Math.floor(Date.now() / 864e5) % QUOTES.length;   // start on today's quote
  const show = () => {
    const [q, who] = QUOTES[i];
    el.classList.remove("in");
    setTimeout(() => {
      el.innerHTML = `<blockquote>${q}</blockquote><figcaption>${who}</figcaption>`;
      el.classList.add("in");
    }, reduce ? 0 : 450);
    i = (i + 1) % QUOTES.length;
  };
  show();
  setInterval(show, 25000);
}
