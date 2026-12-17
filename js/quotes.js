// Rotating recovery quote beside the day buttons (computers only).
// Fellowship slogans and short, widely quoted phrases; no long passages from copyrighted books.
const QUOTES = [
  ["God, grant me the serenity to accept the things I cannot change, courage to change the things I can, and wisdom to know the difference.", "The Serenity Prayer"],
  ["Rarely have we seen a person fail who has thoroughly followed our path.", "Alcoholics Anonymous · How It Works"],
  ["We are going to know a new freedom and a new happiness.", "The Promises"],
  ["We will not regret the past nor wish to shut the door on it.", "The Promises"],
  ["We will comprehend the word serenity and we will know peace.", "The Promises"],
  ["No matter how far down the scale we have gone, we will see how our experience can benefit others.", "The Promises"],
  ["Fear of people and of economic insecurity will leave us.", "The Promises"],
  ["We will suddenly realize that God is doing for us what we could not do for ourselves.", "The Promises"],
  ["We claim spiritual progress rather than spiritual perfection.", "Alcoholics Anonymous · How It Works"],
  ["Half measures availed us nothing.", "Alcoholics Anonymous · How It Works"],
  ["Love and tolerance of others is our code.", "Alcoholics Anonymous · Into Action"],
  ["Faith without works is dead.", "Alcoholics Anonymous · Into Action"],
  ["We are not saints. The point is, that we are willing to grow along spiritual lines.", "Alcoholics Anonymous · How It Works"],
  ["Our very lives, as ex-problem drinkers, depend upon our constant thought of others and how we may help meet their needs.", "Alcoholics Anonymous · Working With Others"],
  ["Abandon yourself to God as you understand God. Admit your faults to Him and to your fellows.", "Alcoholics Anonymous · A Vision For You"],
  ["We have ceased fighting anything or anyone.", "Alcoholics Anonymous · Into Action"],
  ["You are not alone.", "The Fellowship"],
  ["One day at a time.", "The Fellowship"],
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
