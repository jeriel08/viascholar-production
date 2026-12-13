"use client";

import { useEffect, useState } from "react";

/**
 * Returns the current Date aligned cleanly to wall-clock minute transitions (:00),
 * and refreshes immediately when the browser tab becomes visible or regains focus.
 */
export function useMinuteClock(): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let timerId: ReturnType<typeof setTimeout> | null = null;

    const scheduleNextMinute = () => {
      const current = new Date();
      const msUntilNextMinute =
        60_000 - (current.getSeconds() * 1000 + current.getMilliseconds()) + 50;
      timerId = setTimeout(() => {
        setNow(new Date());
        scheduleNextMinute();
      }, msUntilNextMinute);
    };

    const syncNow = () => {
      if (timerId !== null) clearTimeout(timerId);
      setNow(new Date());
      scheduleNextMinute();
    };

    const handleVisibilityChange = () => {
      if (!document.hidden) syncNow();
    };

    scheduleNextMinute();
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", syncNow);

    return () => {
      if (timerId !== null) clearTimeout(timerId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", syncNow);
    };
  }, []);

  return now;
}
