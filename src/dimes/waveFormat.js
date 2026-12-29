// Stage displays and animation need the timing grid even on the silent
// tour. Keep the format independent of the desktop waveform data.
export const BINS_PER_BEAT = 64
// Seventy-six beats span the 8-beat pickup, the audible 64 and the
// 4-beat release. Cue zero is at sample 512 in the display envelope.
export const BINS = 76 * BINS_PER_BEAT
export const STRIDE = 4
export const SIZE = BINS * STRIDE
