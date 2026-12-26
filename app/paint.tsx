import { useEffect, useRef } from "react";
import { DishPicture } from "./doodles";
import type { Dish, DishType } from "./plan";

const COLOURS: Record<DishType, string> = {
  main: "246, 168, 118",
  base: "247, 208, 98",
  side: "150, 200, 168",
  breakfast: "160, 192, 232",
  complete: "244, 160, 146",
};

/** The same dish always gets the same brush strokes. */
function strokesOf(text: string) {
  let seed = 7;
  for (const letter of text) seed = (seed * 31 + letter.charCodeAt(0)) % 2147483647;
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

/** A wide dry brush pulled from top to bottom, like the stripes on the tablecloth. */
function brush(canvas: HTMLCanvasElement, colour: string, random: () => number) {
  const { clientWidth: width, clientHeight: height } = canvas;
  const pen = canvas.getContext("2d");
  if (!width || !height || !pen) return;
  const sharpness = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = width * sharpness;
  canvas.height = height * sharpness;
  pen.scale(sharpness, sharpness);
  pen.lineCap = "round";

  pen.fillStyle = `rgba(${colour}, .6)`;
  pen.beginPath();
  pen.moveTo(3 + random() * 3, 3 + random() * 3);
  for (let x = 16; x < width - 6; x += 16) pen.lineTo(x, 2 + random() * 4);
  for (let y = 8; y < height - 4; y += 9) pen.lineTo(width - 3 - random() * 3, y);
  for (let x = width - 6; x > 6; x -= 16) pen.lineTo(x, height - 2 - random() * 4);
  for (let y = height - 6; y > 6; y -= 9) pen.lineTo(2 + random() * 3, y);
  pen.fill();

  for (let x = 2; x < width - 2;) {
    const pull = 20 + random() * 20;
    const strength = 0.1 + random() * 0.2;
    const top = 2 + random() * 5;
    const bottom = height - 2 - random() * 6;
    const lean = (random() - 0.5) * 5;
    for (let hair = x; hair < Math.min(x + pull, width - 2); hair += 1.8) {
      if (random() < 0.14) continue;
      pen.strokeStyle = `rgba(${colour}, ${strength + random() * 0.24})`;
      pen.lineWidth = 1.3 + random() * 1.7;
      pen.beginPath();
      pen.moveTo(hair, top + random() * 4);
      pen.quadraticCurveTo(hair + lean, (top + bottom) / 2, hair + lean * 0.4 + random(), bottom - random() * 4);
      pen.stroke();
    }
    x += pull * 0.86;
  }
}

/** Brushed colour behind whatever shares its parent, which needs the class "painted". */
export function Paint({ type, name = type }: { type: DishType; name?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const observer = new ResizeObserver(() => brush(canvas, COLOURS[type], strokesOf(name)));
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [type, name]);
  return <canvas ref={canvasRef} className="paint" aria-hidden="true" />;
}

/** A framed picture of the dish: its photo, or a drawing on brushed colour. */
export function DishFrame({ dish, className }: { dish: Pick<Dish, "name" | "type" | "image">; className: string }) {
  return (
    <span className={`${className} painted`}>
      {!dish.image && <Paint type={dish.type} name={dish.name} />}
      <DishPicture dish={dish} size="medium" />
    </span>
  );
}
