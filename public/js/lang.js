import { prefs } from "./prefs.js";

const TEXT = {
  en: {
    map: "Schematic map of the LA Metro rail network",
    menu: "Menu",
    back: "Back to the menu",
    view: "Map",
    resume: "Resume",
    docs: "How It Works",
    stats: "Stats",
    settings: "Settings",
    jobs: {
      csulb: {
        kind: "Contract",
        blurb: `Helped students in digital logic and assembly, intro to programming, and intro to
          computer science.`,
        stat: ["3", "courses"],
      },
      csu: {
        kind: "Full-time",
        blurb: `Building data pipelines for the California State University system in PySpark.`,
        stat: ["Now", "current job"],
      },
      latech: {
        kind: "Internship",
        blurb: `Built the backend and rewards system of LAMO, an app that pays drivers in points
          to take less congested routes.`,
        stat: ["1st", "of 7 teams at Demo Day"],
      },
      unite: {
        kind: "Internship",
        blurb: `Studied clean energy and environmental policy, and researched the effects of climate
          change on the city of Watts.`,
        stat: ["4", "energy sources studied"],
      },
    },
    present: "Present",
    docsCard: `<h2>What This Is</h2>
      <p>A map of the LA Metro rail network, with the live trains.
        Just wanted to make some sort of artwork of the data inspired by Mini Metro :3</p>
      <h2>Getting Around</h2>
      <p><b>Map</b> opens the map and the trains.</p>
      <p><b>Drag</b> to move, <b>pinch or scroll</b> to zoom.</p>
      <p><b>Tap or hover</b> a station for its name and lines.</p>
      <p>The <b>chart button</b> in the corner of the map opens the stats: how many trains were
        out each day, and how often they ran late.</p>
      <p><b>Tab</b> steps through the stations, <b>← →</b> through jobs and days.</p>
      <p>The arrow up top (or <b>Esc</b>) brings you back.</p>
      <h2>The Map</h2>
      <p>The lines and stations come from Metro's GTFS feed.</p>
      <p>A script turns that into lines and stations, then snaps every segment to 45° and 90°
        bends and spreads the stations out. The ones that still looked bad got moved by hand.</p>
      <h2>The Trains</h2>
      <p>Metro streams where every train is. One small server on Cloudflare keeps the only
        connection to it and sends everyone a snapshot every few seconds, so Metro sees one
        visitor no matter how many of you there are.</p>
      <p>It also saves a snapshot every minute. When you open the map you see the last hour
        played back in half a minute, every train stopping at its stations, then it settles
        into live.</p>
      <p>Once a day it counts up the day before, and that's where the stats come from :D</p>
      <p>I also tried to make the sound feel immersive, so I hope you enjoy.</p>
      <h2>Limitations</h2>
      <p>It's a schematic, not to scale. Distances are squished and stretched to fit.</p>
      <p>Trains are only as live as Metro's reports, which can be a few minutes old. Trains on a
        layover or with a dead tracker just sit there.</p>
      <p>The J Line isn't drawn yet, and neither is anything under construction.</p>
      <p>Not affiliated with LA Metro. Please don't plan a trip with it XD</p>
      <h2>Credits</h2>
      <p>Made by cid</p>
      <p>Data from LA Metro</p>
      <p>Colorblind palette by Okabe &amp; Ito</p>
      <p>Inspired by Beck, Vignelli and Mini Metro</p>`,
    statsShow: "What to show",
    statsTrains: "Trains",
    statsLate: "Late",
    statsPick: "Pick a line",
    statsInfo: "About these numbers",
    statsLine: (id) => `${id} Line`,
    statsNone: "No numbers yet.",
    statsTrainsChart: "Trains out, hour by hour",
    statsTrainsAt: (n, hour, id, peak) =>
      `${id ? `${id} Line ` : ""}${n === 1 ? "train" : "trains"} at ${hour}${peak ? ", the peak" : ""}`,
    statsMissing: (hour) => `missing data at ${hour}`,
    statsLateChart: "Share of stops 5+ minutes late, day by day",
    statsLateOn: (id, day) =>
      `of ${id ? `${id} Line ` : ""}stops 5+ min late${day ? `, ${day}` : ""}`,
    statsNotTimed: "not timed",
    statsOff: (id) => `${id} Line, off timetable`,
    statsTrainsNote: "Trains out in a typical minute of each hour.",
    statsLateNote: "Share of stops made 5+ minutes behind the timetable.",
    statsUntimedNote: (ids) =>
      `Not timed: ${new Intl.ListFormat("en-US").format(ids)}. The timetable says how often these trains come, not when.`,
    statsNoTimetableNote: (ids) =>
      `No timetable for this day: ${new Intl.ListFormat("en-US").format(ids)}.`,
    statsOffNote: (ids) =>
      `Off timetable: ${new Intl.ListFormat("en-US").format(ids)}. Most trains ran 10+ minutes off it, so it likely wasn't the one in use.`,
    statsRecorded: (share) => `${share}% of this day was recorded.`,
    lang: "Language",
    night: "Night Mode",
    colorblind: "Colorblind Mode",
    coast: "Coastline",
    motion: "Motion",
    sound: "Sound",
    volume: "Volume",
    low: "Low",
    medium: "Medium",
    high: "High",
    previous: "Previous",
    next: "Next",
    quieter: "Quieter",
    louder: "Louder",
    station: (name, lines) =>
      `${name}, ${lines.join(", ")} ${lines.length > 1 ? "lines" : "line"}`,
    failed: "The map couldn't be loaded. Try refreshing.",
  },
  es: {
    map: "Mapa esquemático de la red de trenes de LA Metro",
    menu: "Menú",
    back: "Volver al menú",
    view: "Mapa",
    resume: "Currículum",
    docs: "Cómo funciona",
    stats: "Estadísticas",
    settings: "Configuración",
    jobs: {
      csulb: {
        kind: "Contrato",
        blurb: `Ayudé a estudiantes en lógica digital y ensamblador, programación y fundamentos de
          computación.`,
        stat: ["3", "materias"],
      },
      csu: {
        kind: "Tiempo completo",
        blurb: `Construyo pipelines de datos para el sistema de la California State University en
          PySpark.`,
        stat: ["Hoy", "trabajo actual"],
      },
      latech: {
        kind: "Prácticas",
        blurb: `Construí el backend y las recompensas de LAMO, una app que da puntos por tomar
          rutas menos congestionadas.`,
        stat: ["1.º", "de 7 equipos en el Demo Day"],
      },
      unite: {
        kind: "Prácticas",
        blurb: `Estudié energía limpia y política ambiental, e investigué los efectos del cambio
          climático en Watts.`,
        stat: ["4", "fuentes de energía estudiadas"],
      },
    },
    // The skills that are words rather than names: the rest read the same in every language.
    skills: { "Clean Energy": "Energía limpia", Research: "Investigación" },
    present: "Presente",
    docsCard: `<h2>Qué es esto</h2>
      <p>Un mapa de la red de trenes de LA Metro, con los trenes en vivo.
        Solo quería hacer una especie de arte con los datos, inspirado en Mini Metro :3</p>
      <h2>Cómo moverte</h2>
      <p><b>Mapa</b> abre el mapa y los trenes.</p>
      <p><b>Arrastra</b> para moverte, <b>pellizca o desplaza</b> para acercar o alejar.</p>
      <p><b>Toca una estación o pasa el cursor</b> sobre ella para ver su nombre y sus
        líneas.</p>
      <p>El <b>botón de la gráfica</b> en la esquina del mapa abre las estadísticas: cuántos
        trenes hubo cada día y qué tan seguido llegaron tarde.</p>
      <p><b>Tab</b> recorre las estaciones, <b>← →</b> los trabajos y los días.</p>
      <p>La flecha de arriba (o <b>Esc</b>) te regresa.</p>
      <h2>El mapa</h2>
      <p>Las líneas y las estaciones salen del feed GTFS de Metro.</p>
      <p>Un script los convierte en líneas y estaciones, endereza cada tramo en ángulos de 45° y
        90° y separa las estaciones. Las que todavía se veían mal las acomodé a mano.</p>
      <h2>Los trenes</h2>
      <p>Metro transmite dónde está cada tren. Un servidor chiquito en Cloudflare tiene la única
        conexión y le manda a todos una foto cada pocos segundos, así Metro ve un solo visitante
        sin importar cuántos sean.</p>
      <p>También guarda una foto cada minuto. Al abrir el mapa ves la última hora en medio
        minuto, cada tren parando en sus estaciones, y luego se queda en vivo.</p>
      <p>Una vez al día cuenta los datos del día anterior, y de ahí salen las estadísticas :D</p>
      <p>También intenté que el sonido se sintiera inmersivo, ojalá lo disfrutes.</p>
      <h2>Limitaciones</h2>
      <p>Es un esquema, no está a escala. Las distancias se aprietan y se estiran para que
        quepa.</p>
      <p>Los trenes son tan en vivo como los reportes de Metro, que pueden tener unos minutos.
        Los trenes en descanso o con el rastreador apagado se quedan quietos.</p>
      <p>La Línea J todavía no está dibujada, ni nada de lo que está en construcción.</p>
      <p>No tiene nada que ver con LA Metro. Porfa no planees un viaje con esto XD</p>
      <h2>Créditos</h2>
      <p>Hecho por cid</p>
      <p>Datos de LA Metro</p>
      <p>Paleta para daltónicos de Okabe e Ito</p>
      <p>Inspirado en Beck, Vignelli y Mini Metro</p>`,
    statsShow: "Qué mostrar",
    statsTrains: "Trenes",
    statsLate: "Retrasos",
    statsPick: "Elige una línea",
    statsInfo: "Sobre estos números",
    statsLine: (id) => `Línea ${id}`,
    statsNone: "Todavía no hay números.",
    statsTrainsChart: "Trenes en servicio, hora por hora",
    statsTrainsAt: (n, hour, id, peak) =>
      `${n === 1 ? "tren" : "trenes"}${id ? ` de la ${id}` : ""}${peak ? " en hora pico" : ""}, ${hour}`,
    statsMissing: (hour) => `faltan datos, ${hour}`,
    statsLateChart:
      "Parte de las paradas con 5+ minutos de retraso, día por día",
    statsLateOn: (id, day) =>
      `de paradas${id ? ` de la ${id}` : ""}, 5+ min tarde${day ? `, ${day}` : ""}`,
    statsNotTimed: "sin medir",
    statsOff: (id) => `Línea ${id}, fuera de horario`,
    statsTrainsNote: "Trenes en servicio en un minuto típico de cada hora.",
    statsLateNote:
      "Parte de las paradas con 5+ minutos de retraso frente al horario.",
    statsUntimedNote: (ids) =>
      `Sin medir: ${new Intl.ListFormat("es-MX").format(ids)}. El horario dice cada cuánto pasan estos trenes, no a qué hora.`,
    statsNoTimetableNote: (ids) =>
      `Sin horario para este día: ${new Intl.ListFormat("es-MX").format(ids)}.`,
    statsOffNote: (ids) =>
      `Fuera de horario: ${new Intl.ListFormat("es-MX").format(ids)}. La mayoría de los trenes iba a 10+ minutos de él, así que quizá no era el vigente.`,
    statsRecorded: (share) => `Se registró el ${share}% de este día.`,
    lang: "Idioma",
    night: "Modo nocturno",
    colorblind: "Modo daltónico",
    coast: "Costa",
    motion: "Movimiento",
    sound: "Sonido",
    volume: "Volumen",
    low: "Bajo",
    medium: "Medio",
    high: "Alto",
    previous: "Anterior",
    next: "Siguiente",
    quieter: "Más bajo",
    louder: "Más alto",
    station: (name, lines) =>
      `${name}, ${lines.length > 1 ? "líneas" : "línea"} ${lines.join(", ")}`,
    failed: "No se pudo cargar el mapa. Intenta actualizar la página.",
  },
};

export function t(key, ...args) {
  const words = (TEXT[prefs.lang] ?? TEXT.en)[key];
  return typeof words === "function" ? words(...args) : words;
}

const heard = [];
export function onLang(fn) {
  heard.push(fn);
  fn();
}

export function translate() {
  document.documentElement.lang = prefs.lang === "es" ? "es-MX" : "en";
  for (const node of document.querySelectorAll("[data-t]"))
    node.innerHTML = t(node.dataset.t);
  for (const node of document.querySelectorAll("[data-t-label]"))
    node.setAttribute("aria-label", t(node.dataset.tLabel));
  for (const fn of heard) fn();
}
