// Rotating recovery quote beside the day buttons (computers only).
// Fellowship slogans and short, widely quoted phrases; no long passages from copyrighted books.
const QUOTES = [
  ["One day at a time.", "Slogan"],
  ["Easy does it.", "Slogan"],
  ["First things first.", "Slogan"],
  ["Live and let live.", "Slogan"],
  ["Keep it simple.", "Slogan"],
  ["Progress, not perfection.", "Fellowship saying"],
  ["Keep coming back. It works if you work it.", "Fellowship saying"],
  ["You are not alone.", "Fellowship saying"],
  ["Meeting makers make it.", "Fellowship saying"],
  ["Do the next right thing.", "Fellowship saying"],
  ["This too shall pass.", "Fellowship saying"],
  ["Just for today.", "Fellowship saying"],
  ["Stick with the winners.", "Fellowship saying"],
  ["Principles before personalities.", "Fellowship saying"],
  ["Attitude of gratitude.", "Fellowship saying"],
  ["Let go.", "Slogan"],
  ["Think the drink through.", "Fellowship saying"],
  ["Don't quit before the miracle happens.", "Fellowship saying"],
  ["Nothing is so bad that a drink won't make it worse.", "Fellowship saying"],
  ["Show up. Sit down. Listen.", "Fellowship saying"],
  ["We are not saints.", "Big Book"],
  ["Trust God, clean house, help others.", "Fellowship saying"],
  ["Pass it on.", "Bill W."],
  ["I am responsible.", "AA Responsibility Statement"],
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
