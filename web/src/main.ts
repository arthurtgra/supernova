import {
  EVENT_DECAY,
  EVENT_FIELDS,
  EVENT_FUSION,
  EVENT_GAME_OVER,
  EVENT_LAUNCH,
  EVENT_SUPERNOVA,
  KIND_IRON,
  KIND_XENON,
  loadSimulation,
  type Simulation,
} from "./bridge.ts";
import { Sound, vibrate } from "./audio.ts";
import { EFFECTS, ELEMENTS } from "./config.ts";
import { FramePacer } from "./pacer.ts";
import { Field } from "./render/field.ts";
import { readNumber, writeNumber } from "./save.ts";
import { STRINGS } from "./strings.ts";
import { DebugPanel } from "./ui/debug.ts";
import { hideCard, showCard, showEra } from "./ui/cards.ts";
import { hideMessage, onMute, showGameOver, showLoadError, showRecord, updateHud } from "./ui/hud.ts";
import {
  bestElement,
  floatPoints,
  reach,
  reachSupernova,
  resetRewards,
  showPraise,
} from "./ui/rewards.ts";

const RECORD = "supernova:recorde";
const GOLD = "#ffd75e";

const newSeed = (): number => crypto.getRandomValues(new Uint32Array(1))[0]!;

function start(sim: Simulation, field: Field, canvas: HTMLCanvasElement): void {
  let request = 0;
  let lastFrame = 0;
  const pacer = new FramePacer();
  let angle = -Math.PI / 2;
  let aiming = false;
  const sound = new Sound();
  /** Recorde de antes desta partida. */
  let record = readNumber(RECORD);
  let beaten = false;
  const debug = new URLSearchParams(location.search).has("debug")
    ? new DebugPanel(sim, canvas, wake)
    : null;

  /** Pede um quadro. Sem nada em movimento, é a única coisa que faz o jogo desenhar. */
  function wake(): void {
    if (request === 0 && !document.hidden) request = requestAnimationFrame(frame);
  }

  function frame(now: number): void {
    request = 0;
    if (!pacer.shouldDraw(now)) {
      wake();
      return;
    }
    const elapsed = lastFrame === 0 ? pacer.frameMs : now - lastFrame;

    const before = debug ? performance.now() : 0;
    const active = sim.core.advance(elapsed);
    const between = debug ? performance.now() : 0;
    readEvents(now);
    updateHud(sim.core);
    const danger = sim.core.danger();
    if (danger > 0 && !sim.core.is_over()) sound.danger(danger, now);
    const animating = field.draw(now, angle, aiming);
    const awake = active || animating;
    debug?.frame(now, between - before, performance.now() - between, !awake);

    lastFrame = awake ? now : 0;
    if (awake) wake();
    else {
      pacer.pause();
      field.effects.pause();
    }
  }

  function readEvents(now: number): void {
    const { floats, eventsStart, eventsEnd } = sim;
    for (let at = eventsStart; at < eventsEnd; at += EVENT_FIELDS) {
      switch (floats[at]) {
        case EVENT_FUSION:
          field.addFusion(floats, at);
          field.effects.fusion(floats, at, now);
          celebrateFusion(floats, at, now);
          break;
        case EVENT_SUPERNOVA:
          field.supernova(now);
          reachSupernova();
          sound.supernova(EFFECTS.supernova.implosion);
          vibrate(sound, [40, 220, 180]);
          showPraise(`${STRINGS.supernova} +${STRINGS.points(floats[at + 1]!)}`, GOLD, 99, now);
          showEra(floats[at + 2]!);
          break;
        case EVENT_DECAY:
          field.effects.decay(floats[at + 1]!, floats[at + 2]!, now);
          sound.decay();
          break;
        case EVENT_LAUNCH:
          sound.launch();
          showCard("start");
          break;
        case EVENT_GAME_OVER:
          field.effects.gameOver();
          hideCard();
          sound.gameOver();
          vibrate(sound, 250);
          showGameOver(sim.core, record, bestElement(), restart);
          saveRecord();
          break;
      }
    }
  }

  function celebrateFusion(floats: Float32Array, at: number, now: number): void {
    const kind = floats[at + 2]! + 1;
    const multiplier = floats[at + 9]!;
    const { color } = ELEMENTS[kind]!;
    sound.fusion(kind, multiplier);
    if (kind >= KIND_IRON || multiplier > 2) vibrate(sound, 6 + kind * 5);
    const x = (floats[at + 4]! + floats[at + 6]!) / 2;
    const y = (floats[at + 5]! + floats[at + 7]!) / 2;
    floatPoints(...field.toScreen(x, y), floats[at + 8]!, multiplier, color);

    const combo = sim.core.combo();
    if (combo > 1) showCard("combo");
    if (combo > 2) showPraise(STRINGS.combo[combo]!, GOLD, combo, now);
    if (reach(kind) && kind >= KIND_IRON) {
      showPraise(STRINGS.newElement(STRINGS.elements[kind]!), color, 10 + kind, now);
    }
    if (kind === KIND_XENON) showCard("xenon");
    if (!beaten && record > 0 && sim.core.score() > record) {
      beaten = true;
      sound.record();
      showPraise(STRINGS.newRecord, GOLD, 30, now);
    }
  }

  function saveRecord(): void {
    const score = sim.core.score();
    if (score <= record) return;
    record = score;
    writeNumber(RECORD, score);
    showRecord(record);
  }

  function restart(): void {
    sim.core.restart(newSeed());
    aiming = false;
    beaten = false;
    resetRewards();
    field.reset();
    hideCard();
    hideMessage();
    wake();
  }

  function aim(event: PointerEvent): void {
    angle = field.angleAt(event.clientX, event.clientY) ?? angle;
    aiming = true;
    wake();
  }
  function stopAiming(): void {
    aiming = false;
    wake();
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    sound.unlock();
    canvas.setPointerCapture(event.pointerId);
    aim(event);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (event.isPrimary) aim(event);
  });
  canvas.addEventListener("pointerup", (event) => {
    if (!event.isPrimary || event.button !== 0 || !aiming) return;
    aim(event);
    sim.core.launch(angle);
    aiming = event.pointerType === "mouse";
  });
  canvas.addEventListener("pointercancel", stopAiming);
  canvas.addEventListener("pointerleave", stopAiming);

  onMute(sound.muted, () => sound.toggle());
  showRecord(record);
  resetRewards();

  addEventListener("resize", () => {
    field.resize();
    wake();
  });
  document.addEventListener("visibilitychange", () => {
    cancelAnimationFrame(request);
    request = 0;
    lastFrame = 0;
    pacer.pause();
    field.effects.pause();
    if (document.hidden) {
      sound.hide();
      // A pessoa pode não voltar: garante o recorde, sem encerrar a partida.
      if (sim.core.score() > record) writeNumber(RECORD, sim.core.score());
    }
    wake();
  });
  canvas.addEventListener("webglcontextrestored", wake);

  hideMessage();
  wake();
}

async function boot(): Promise<void> {
  const canvas = document.getElementById("field") as HTMLCanvasElement;
  canvas.setAttribute("aria-label", STRINGS.fieldLabel);
  try {
    const sim = await loadSimulation(newSeed());
    start(sim, await Field.create(sim, canvas, new URLSearchParams(location.search).get("graos") !== "0"), canvas);
  } catch (error) {
    console.error(error);
    showLoadError();
  }
}

void boot();
