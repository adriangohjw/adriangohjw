import { useEffect, useState } from "react";

const getPercentage = (): string => {
  const read = window.scrollY + window.innerHeight;
  const total = document.documentElement.scrollHeight;
  return `${Math.min(100, Math.round((read / total) * 100))}%`;
};

/** Reading progress: a bar and a percentage at the bottom, and in the tab title. */
export const Progress = () => {
  const [percentage, setPercentage] = useState<string>();

  useEffect(() => {
    const { title } = document;
    const update = (): void => {
      const current = getPercentage();
      setPercentage(current);
      if (window.scrollY > 0) {
        document.title = `${current} • ${title}`;
      }
    };
    update();
    window.addEventListener("load", update);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      window.removeEventListener("load", update);
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update);
    };
  }, []);

  return (
    <div className="progress" aria-hidden="true">
      <div
        style={percentage === undefined ? undefined : { width: percentage }}
      />
      <span>{percentage}</span>
    </div>
  );
};
