const counted = (count: number, unit: string): string =>
  `${count} ${unit}${count === 1 ? "" : "s"}`;

export const formatWait = (seconds: number): string => {
  const whole = Math.max(1, Math.ceil(seconds));
  return whole < 60 ? counted(whole, "second") : counted(Math.ceil(whole / 60), "minute");
};
