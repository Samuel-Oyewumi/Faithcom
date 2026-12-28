import { cleanVoice } from './cleanVoice';
import { encodeWav } from './wav';

const RATE = 44100;

/**
 * The made voice sometimes adds a knock or thump in a pause. Takes those out just before playing, so that
 * readings saved earlier are put right too. A reading without any is returned exactly as it came.
 */
export async function tidyReading(src: string): Promise<string> {
  try {
    const bytes = await (await fetch(src)).arrayBuffer();
    const audio = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(bytes);
    const mono = new Float32Array(audio.length);
    for (let c = 0; c < audio.numberOfChannels; c++) {
      audio.getChannelData(c).forEach((v, i) => { mono[i] += v / audio.numberOfChannels; });
    }
    const { samples, knocks } = cleanVoice(mono, audio.sampleRate);
    if (knocks === 0) return src;
    const blob = new Blob([encodeWav([samples], audio.sampleRate)], { type: 'audio/wav' });
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  } catch (e) {
    console.error('Could not tidy this reading; it plays as it is', e);
    return src;
  }
}
