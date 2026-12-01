import { useEffect, useState } from "react";

// Défilement des images de la bannière : ordre aléatoire, et la direction alterne
// à chaque image (gauche vers droite, puis droite vers gauche, etc.), toutes les 2 secondes.
export default function HeroSlides({ urls }: { urls: string[] }) {
  const [state, setState] = useState<{ cur: number; prev: number | null; dir: 1 | -1; tick: number }>({
    cur: 0,
    prev: null,
    dir: -1,
    tick: 0,
  });

  useEffect(() => {
    if (urls.length < 2) return;
    const t = setInterval(() => {
      setState((s) => {
        let next = s.cur;
        while (next === s.cur) next = Math.floor(Math.random() * urls.length);
        return { cur: next, prev: s.cur, dir: s.dir === 1 ? -1 : 1, tick: s.tick + 1 };
      });
    }, 2000);
    return () => clearInterval(t);
  }, [urls.length]);

  if (urls.length === 0) return null;
  const { cur, prev, dir, tick } = state;
  // dir = 1 : la nouvelle image entre par la gauche et pousse l'ancienne vers la droite.
  const inClass = tick === 0 ? "" : dir === 1 ? "animate-inLeft" : "animate-inRight";
  const outClass = dir === 1 ? "animate-outRight" : "animate-outLeft";

  return (
    <>
      {prev !== null && urls[prev] && (
        <img key={`p${tick}`} src={urls[prev]} alt="" className={`absolute inset-0 h-full w-full object-cover ${outClass}`} />
      )}
      <img key={`c${tick}`} src={urls[cur]} alt="" className={`absolute inset-0 h-full w-full object-cover ${inClass}`} />
    </>
  );
}
