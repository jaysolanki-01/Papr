"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

export function RouteProgress() {
  const pathname = usePathname();
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);
  const prevPath = useRef(pathname);
  const safetyRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const completeRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  const start = () => {
    clearTimeout(safetyRef.current);
    clearTimeout(completeRef.current);
    setVisible(true);
    setProgress(0);
    requestAnimationFrame(() => setProgress(85));
    // Safety: complete after 8 s even if pathname never changes
    safetyRef.current = setTimeout(() => complete(), 8000);
  };

  const complete = () => {
    clearTimeout(safetyRef.current);
    setProgress(100);
    completeRef.current = setTimeout(() => {
      setVisible(false);
      setProgress(0);
    }, 180);
  };

  // Start bar immediately when any internal link is clicked
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const link = (e.target as HTMLElement).closest("a");
      if (!link) return;
      const href = link.getAttribute("href");
      if (!href || !href.startsWith("/") || href.startsWith("//")) return;
      if (link.target === "_blank" || link.hasAttribute("download")) return;
      // Skip if navigating to the current path (no change will happen)
      if (href.split("?")[0] === pathname) return;
      start();
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  // Complete when pathname changes (page loaded)
  useEffect(() => {
    if (pathname === prevPath.current) return;
    prevPath.current = pathname;
    complete();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  useEffect(() => () => {
    clearTimeout(safetyRef.current);
    clearTimeout(completeRef.current);
  }, []);

  if (!visible && progress === 0) return null;

  return (
    <div
      className="fixed inset-x-0 top-0 z-[100] h-[2.5px]"
      style={{ opacity: visible ? 1 : 0, transition: "opacity 180ms" }}
    >
      <div
        className="h-full bg-primary"
        style={{
          width: `${progress}%`,
          transition:
            progress === 0
              ? "none"
              : progress === 100
              ? "width 180ms ease-out"
              : "width 400ms cubic-bezier(0.4, 0, 0.2, 1)",
        }}
      />
    </div>
  );
}
