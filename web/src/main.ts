import { EVENT_FIELDS, EVENT_GAME_OVER, loadSimulation, type Simulation } from "./bridge.ts";
import { MIN_FRAME_MS } from "./config.ts";
import { Field } from "./render/field.ts";
import { STRINGS } from "./strings.ts";
import { DebugPanel } from "./ui/debug.ts";
import { hideMessage, showGameOver, showLoadError, showNext } from "./ui/hud.ts";

const FRAME_60 = 1000 / 60;
const newSeed = (): number => crypto.getRandomValues(new Uint32Array(1))[0]!;

function start(sim: Simulation, field: Field, canvas: HTMLCanvasElement): void {
  let request = 0;
  let lastFrame = 0;
  let nextFrame = 0;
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
    if (now < nextFrame - 1) {
      wake();
      return;
    }
    nextFrame = nextFrame + MIN_FRAME_MS < now ? now + MIN_FRAME_MS : nextFrame + MIN_FRAME_MS;
    let elapsed = lastFrame === 0 ? FRAME_60 : now - lastFrame;
    // Arredonda a oscilação do relógio: dois passos por quadro a 60 Hz, sempre.
    if (Math.abs(elapsed - FRAME_60) < 1.5) elapsed = FRAME_60;

    const before = debug ? performance.now() : 0;
    const active = sim.core.advance(elapsed);
    const between = debug ? performance.now() : 0;
    readEvents();
    showNext(sim.core.next());
    field.draw(now, angle, aiming);
    debug?.frame(now, between - before, performance.now() - between, !active);

    lastFrame = active ? now : 0;
    if (active) wake();
  }

  function readEvents(): void {
    const { floats, eventsStart, eventsEnd } = sim;
    for (let at = eventsStart; at < eventsEnd; at += EVENT_FIELDS) {
      if (floats[at] === EVENT_GAME_OVER) showGameOver(restart);
    }
  }

  function restart(): void {
    sim.core.restart(newSeed());
    aiming = false;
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

  addEventListener("resize", () => {
    field.resize();
    wake();
  });
  document.addEventListener("visibilitychange", () => {
    cancelAnimationFrame(request);
    request = 0;
    lastFrame = 0;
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
    start(sim, await Field.create(sim, canvas), canvas);
  } catch (error) {
    console.error(error);
    showLoadError();
  }
}

void boot();
