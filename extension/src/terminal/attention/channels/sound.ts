/**
 * The sound (step 25, §5.9): two short sine tones, 880 and 660 Hz, 120 ms each at a volume of 0.15, made by Web
 * Audio in the terminal page — no file (the CSP is not touched). Chrome's autoplay rule: an `AudioContext` starts
 * `suspended` until the person acted in the frame, so the page makes and wakes it at the first key or click in the
 * terminal (`wake`, which is such an act); while it sleeps nothing plays, and Settings says why. «For notifications»:
 * at each event told; «For notifications and the bell»: at a bell too.
 */
import type { AttentionChannel } from './types';

export const TONES_HZ: readonly number[] = [880, 660];
export const TONE_S = 0.12;
export const TONE_GAIN = 0.15;

/** What the channel needs of Web Audio. */
export interface AudioApi {
  new (): Pick<AudioContext, 'state' | 'resume' | 'currentTime' | 'destination' | 'createOscillator' | 'createGain'>;
}

export interface SoundChannel extends AttentionChannel {
  /** The person typed or clicked in the terminal: the context is made (when the sound is on) and woken. */
  wake(): void;
}

export const soundChannel = (
  api: AudioApi | undefined,
  setting: () => 'off' | 'notifications' | 'notifications-and-bell',
  warn: (what: string, error: unknown) => void,
): SoundChannel => {
  let context: InstanceType<AudioApi> | null = null;

  const play = (): void => {
    if (!context || context.state !== 'running') return;
    try {
      const start = context.currentTime;
      TONES_HZ.forEach((hz, i) => {
        const oscillator = context!.createOscillator();
        const gain = context!.createGain();
        oscillator.type = 'sine';
        oscillator.frequency.value = hz;
        gain.gain.value = TONE_GAIN;
        oscillator.connect(gain);
        gain.connect(context!.destination);
        oscillator.start(start + i * TONE_S);
        oscillator.stop(start + (i + 1) * TONE_S);
      });
    } catch (error) {
      warn('play the sound', error);
    }
  };

  return {
    wake() {
      if (!api || setting() === 'off') return;
      try {
        context ??= new api();
        if (context.state === 'suspended') context.resume().catch(error => warn('wake the sound', error));
      } catch (error) {
        warn('make the sound', error);
      }
    },
    tell: play,
    bell() {
      if (setting() === 'notifications-and-bell') play();
    },
  };
};
