/**
 * Counts how many times the signed-in user changed in this tab. A private request
 * remembers the number it started with: if it is another one when the answer arrives,
 * the answer belongs to somebody who already left. Token refreshes do not count.
 */
let sessionEpoch = 0;

export const getSessionEpoch = (): number => sessionEpoch;

export const markSessionChanged = (): void => {
  sessionEpoch += 1;
};
