// Five rounded ridges run up the trunk. Their relief is greatest at
// the root collar and disappears at the last joint. Use the relative
// distance along the stem so a bent tree keeps its original profile.
export function fluteDepth(amount, t) {
  return amount * (1 - t) ** 1.35 * (0.72 + 0.28 * Math.exp(-t * 12))
}

export function fluteCrest(angle, t) {
  const drift = 0.48 * Math.sin(7 * t)
  return (0.5 + 0.5 * Math.cos(5 * angle + drift)) ** 1.65
}
