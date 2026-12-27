/** Snow falls from 1 December to the end of February, by the visitor's own calendar. */
export function isSnowSeason(date: Date): boolean {
  const month = date.getMonth(); // 0 = January
  return month === 11 || month <= 1;
}
