"use client";

import { useEffect, useState } from "react";
import { DEFAULT_YEAR, YEARS } from "./years";

/**
 * The income year a calculator shows. Starts at the newest year in the data (the same on the
 * server and in the browser), then switches to the current calendar year if there is data for
 * it and the user has not chosen one.
 */
export function useYear(): [number, (year: number) => void] {
  const [year, setYear] = useState(DEFAULT_YEAR);
  const [chosen, setChosen] = useState(false);
  useEffect(() => {
    const now = new Date().getFullYear();
    if (!chosen && YEARS.includes(now)) setYear(now);
  }, [chosen]);
  return [
    year,
    (next) => {
      setChosen(true);
      setYear(next);
    },
  ];
}
