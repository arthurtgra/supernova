import {
  EVENT_DECAY,
  EVENT_FIELDS,
  EVENT_FUSION,
  EVENT_GAME_OVER,
  EVENT_SUPERNOVA,
  KIND_SILICON,
  loadSimulation,
  type Simulation,
} from "./bridge.ts";
import { FramePacer } from "./pacer.ts";
import { Field } from "./render/field.ts";
import { STRINGS } from "./strings.ts";
import { DebugPanel } from "./ui/debug.ts";
import { hideCard, showCard, showEra } from "./ui/cards.ts";
import { hideMessage, onSupernova, showGameOver, showLoadError, updateHud } from "./ui/hud.ts";

const newSeed = (): number => crypto.getRandomValues(new Uint32Array(1))[0]!;

function start(sim: Simulation, field: Field, canvas: HTMLCanvasElement): void {
  let request = 0;
  let lastFrame = 0;
  const pacer = new FramePacer();
  let angle = -Math.PI / 2;
  let aiming = false;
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
    if (sim.core.supernova_value() > 0) showCard("supernova");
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
          if (floats[at + 2] === KIND_SILICON) showCard("iron");
          break;
        case EVENT_SUPERNOVA:
          field.supernova(now);
          showEra(floats[at + 3]!);
          break;
        case EVENT_DECAY:
          field.effects.decay(floats[at + 1]!, floats[at + 2]!, now);
          break;
        case EVENT_GAME_OVER:
          field.effects.gameOver();
          hideCard();
          showGameOver(sim.core, restart);
          break;
      }
    }
  }

  function restart(): void {
    sim.core.restart(newSeed());
    aiming = false;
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

  onSupernova(() => {
    sim.core.supernova();
    wake();
  });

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
    start(sim, await Field.create(sim, canvas, new URLSearchParams(location.search).has("graos")), canvas);
  } catch (error) {
    console.error(error);
    showLoadError();
  }
}

void boot();
