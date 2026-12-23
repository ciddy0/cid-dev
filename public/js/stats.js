// The stats screen: for the day picked, how many trains were out, hour by hour, a block a line, or
// the share of stops made late, day by day. Every line together, or the one picked.
// The numbers come from /stats: stats/latest.json in R2, which the daily job in worker/lake.js writes.
import { onArrows } from "./dom.js";
import { onLang, t } from "./lang.js";
import { lineColor, lineInk } from "./network.js";
import { prefs } from "./prefs.js";
import { chime } from "./sound.js";

const DAY_MINUTES = 1440;
const ENOUGH = 0.5;
const WEEK = 7;
const LATE_TOP = 0.2;
const TIP_GAP = 8;
const CHIME_UP = [74, 81];
const CHIME_DOWN = [74, 69];

const locale = () => (prefs.lang === "es" ? "es-MX" : "en-US");
const day = (date) =>
  new Date(`${date}T12:00`).toLocaleDateString(locale(), {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
const hour = (date, h) =>
  new Date(`${date}T${String(h).padStart(2, "0")}:00`).toLocaleTimeString(
    locale(),
    { hour: "numeric" },
  );

const weekday = (date) =>
  new Date(`${date}T12:00`).toLocaleDateString(locale(), { weekday: "short" });
const percent = (share) => `${Math.round(share * 100)}%`;
// Off days and untimed lines have no share, which isn't the same as none late.
const lateShare = (d, lines) => {
  const timed = lines
    .map((line) => d.late?.[line.route])
    .filter((l) => l && !l.off && l.arrivals);
  const sum = (key) => timed.reduce((n, l) => n + l[key], 0);
  return timed.length ? sum("late") / sum("arrivals") : null;
};

function node(tag, className, text) {
  const made = document.createElement(tag);
  if (className) made.className = className;
  if (text != null) made.textContent = text;
  return made;
}

export async function stats(map) {
  const root = document.querySelector(".stats"),
    stepper = root.querySelector(".stepper"),
    shown = stepper.querySelector("output"),
    tabs = [...root.querySelectorAll("[data-tab]")],
    [number, words] = root.querySelector(".headline p").children,
    info = root.querySelector(".info"),
    tip = root.querySelector(".tip"),
    chart = root.querySelector(".chart"),
    axis = root.querySelector(".axis"),
    picks = root.querySelector(".picks"),
    note = root.querySelector(".note");

  const days = await fetch("/stats")
    .then((res) => (res.ok ? res.json() : {}))
    .then((json) => json.days ?? [])
    .catch(() => []);
  const full = days.findLastIndex((d) => d.minutes >= ENOUGH * DAY_MINUTES);
  let at = full < 0 ? days.length - 1 : full,
    tab = "trains",
    only = null;

  const buttons = map.lines.map((line) => {
    const button = node("button"),
      chip = node("span", "chip", line.id);
    chip.style.background = lineColor(line);
    chip.style.color = lineInk(line);
    button.append(chip, node("b"));
    button.addEventListener("click", () => {
      only = only === line ? null : line;
      show();
      chime(...(only ? CHIME_UP : CHIME_DOWN));
    });
    return button;
  });
  picks.append(...buttons);

  // What a tab shows: a value a column, the column it opens on, and how to say one.
  function trains(d, lines) {
    const count = (line, h) => d.lines[line.route][h];
    const chosen = only ? [only] : lines;
    const values = Array.from({ length: 24 }, (_, h) =>
      chosen.some((line) => count(line, h) == null)
        ? null
        : chosen.reduce((sum, line) => sum + count(line, h), 0),
    );
    const top = Math.max(...values, 1);
    return {
      values,
      top,
      start: Math.max(0, values.indexOf(top)),
      blocks: (h) => chosen.map((line) => [lineColor(line), count(line, h)]),
      figure: String,
      say: (h, picked) =>
        values[h] == null
          ? t("statsMissing", hour(d.date, h))
          : t("statsTrainsAt", values[h], hour(d.date, h), only?.id, !picked),
      each: (line, h) => count(line, h),
      labels: [0, 6, 12, 18].map((h) => hour(d.date, h)),
      title: t("statsTrainsChart"),
      notes: [t("statsTrainsNote")],
    };
  }
  function late(d, lines) {
    const from = Math.max(0, Math.min(at - 3, days.length - WEEK)),
      week = days.slice(from, from + WEEK);
    const values = week.map((w) => lateShare(w, only ? [only] : lines));
    const off = lines.filter((line) => d.late?.[line.route]?.off),
      missing = lines.filter((line) => d.late && !d.late[line.route]),
      ever = (line) => days.some((w) => w.late?.[line.route]);
    const untimed = missing.filter((line) => !ever(line)),
      unlisted = missing.filter(ever);
    const ids = (which) => which.map((line) => line.id);
    return {
      values,
      top: Math.max(LATE_TOP, ...values),
      start: week.indexOf(d),
      blocks: (i) => [[only ? lineColor(only) : "currentColor", values[i]]],
      figure: percent,
      say: (i, picked) =>
        values[i] != null
          ? t("statsLateOn", only?.id, picked && weekday(week[i].date))
          : only && week[i].late?.[only.route]?.off
            ? t("statsOff", only.id)
            : t("statsNotTimed"),
      each: (line, i) => lateShare(week[i], [line]),
      timed: (line) => week.some((w) => w.late?.[line.route]),
      labels: week.map((w) => weekday(w.date)),
      title: t("statsLateChart"),
      notes: [
        t("statsLateNote"),
        untimed.length && t("statsUntimedNote", ids(untimed)),
        unlisted.length && t("statsNoTimetableNote", ids(unlisted)),
        off.length && t("statsOffNote", ids(off)),
      ],
    };
  }

  function show() {
    const d = days[at];
    root.classList.toggle("empty", !d);
    if (!d) return (note.textContent = t("statsNone"));

    const lines = map.lines.filter((line) => d.lines[line.route]);
    if (!lines.includes(only)) only = null;
    if (tab === "late" && only && !late(d, lines).timed(only)) only = null;
    const view = tab === "late" ? late(d, lines) : trains(d, lines);
    const { values, top, start } = view;

    shown.textContent = day(d.date);
    for (const arrow of stepper.querySelectorAll("[data-by]"))
      arrow.setAttribute("aria-disabled", !(at + +arrow.dataset.by in days));
    for (const button of tabs)
      button.setAttribute("aria-pressed", button.dataset.tab === tab);
    tip.replaceChildren(
      ...[
        ...view.notes,
        t(
          "statsRecorded",
          Math.min(100, Math.round((d.minutes / DAY_MINUTES) * 100)),
        ),
      ]
        .filter(Boolean)
        .map((text) => node("p", "", text)),
    );

    chart.className = `chart ${tab}`;
    chart.setAttribute("aria-label", view.title);
    chart.replaceChildren(
      ...values.map((value, i) => {
        const column = node("div", "column");
        for (const [color, n] of value == null ? [] : view.blocks(i)) {
          if (!n) continue;
          const block = node("i");
          block.style.height = `${(n / top) * 100}%`;
          block.style.background = color;
          column.append(block);
        }
        return column;
      }),
    );
    axis.className = `axis ${tab}`;
    axis.replaceChildren(...view.labels.map((text) => node("span", "", text)));

    const say = (picked) => {
      const i = picked ?? start;
      number.textContent = values[i] == null ? "–" : view.figure(values[i]);
      words.textContent = view.say(i, picked != null && picked !== start);
      for (const [k, column] of [...chart.children].entries())
        column.classList.toggle(
          "dim",
          k !== i && (picked != null || tab === "late"),
        );
      if (tab === "late")
        for (const [k, label] of [...axis.children].entries())
          label.classList.toggle("on", k === i);
      for (const [k, line] of map.lines.entries()) {
        const button = buttons[k];
        button.hidden = !lines.includes(line);
        if (button.hidden) continue;
        const n = view.each(line, i),
          text = n == null ? "–" : view.figure(n);
        button.lastChild.textContent = text;
        button.disabled = view.timed ? !view.timed(line) : false;
        button.setAttribute("aria-pressed", only === line);
        button.setAttribute(
          "aria-label",
          `${t("statsLine", line.id)}, ${text}`,
        );
      }
    };
    chart.onpointermove = chart.onpointerdown = (e) => {
      const { left, width } = chart.getBoundingClientRect(),
        i = Math.floor(((e.clientX - left) / width) * values.length);
      say(Math.max(0, Math.min(values.length - 1, i)));
    };
    chart.onpointerleave = (e) => {
      if (e.pointerType === "mouse") say(); // a finger's pick stays up
    };
    say();
  }

  for (const button of tabs)
    button.addEventListener("click", () => {
      if (button.dataset.tab === tab) return;
      tab = button.dataset.tab;
      show();
      chime(...(tab === "late" ? CHIME_UP : CHIME_DOWN));
    });
  const step = (by) => {
    if (!(at + by in days)) return;
    at += by;
    show();
    chime(...(by > 0 ? CHIME_UP : CHIME_DOWN));
  };
  stepper.addEventListener("click", (e) =>
    step(+e.target.closest("[data-by]")?.dataset.by),
  );
  onArrows(root, step);

  const open = () => tip.matches(":popover-open"),
    close = () => open() && tip.hidePopover();
  tip.addEventListener("beforetoggle", () => {
    const { top, bottom } = info.getBoundingClientRect();
    tip.style.inset =
      top > innerHeight / 2
        ? `auto 0 ${innerHeight - top + TIP_GAP}px`
        : `${bottom + TIP_GAP}px 0 auto`;
  });
  const hovers = (e) =>
    e.pointerType === "mouse" && matchMedia("(hover: hover)").matches;
  info.addEventListener("pointerenter", (e) => {
    if (hovers(e) && !open()) tip.showPopover();
  });
  info.addEventListener("pointerleave", (e) => {
    if (hovers(e)) close();
  });
  // A mouse's hover has it open already, and the click would shut it. Safari calls a tap's click
  // a mouse's too, so the press before it says which it was.
  let moused = false;
  info.addEventListener("pointerdown", (e) => (moused = hovers(e)));
  info.addEventListener("click", (e) => {
    if (moused) e.preventDefault();
    moused = false;
  });
  info.addEventListener("blur", close);
  root.addEventListener("scroll", close);
  // Escape shuts the tip, not the whole screen (menu.js).
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && open()) e.stopPropagation();
  });

  onLang(show);
}
