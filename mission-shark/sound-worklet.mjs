import { Effects } from './sound.mjs';
import { Wave } from './wave.mjs';

class SharkSoundProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.effects = new Effects(options.processorOptions.data);
    this.wave = new Wave(sampleRate);
    this.until = 0;
    this.active = false;
    this.port.onmessage = ({ data }) => {
      if (data.request !== undefined) {
        this.effects.request(data.request);
        if (data.request & 128) {
          this.wave.set(this.effects.registers);
          this.until = 0;
        }
      }
      if (data.active !== undefined) this.active = data.active;
    };
  }

  process(inputs, outputs) {
    const output = outputs[0][0];
    if (!this.active) { output.fill(0); return true; }
    let cursor = 0;
    while (cursor < output.length) {
      if (this.until <= 0) {
        this.wave.set(this.effects.tick());
        this.until += sampleRate / (1773447 / (312 * 114));
      }
      const length = Math.min(output.length - cursor, Math.ceil(this.until));
      this.wave.process(output.subarray(cursor, cursor + length));
      cursor += length;
      this.until -= length;
    }
    return true;
  }
}

registerProcessor('shark-sound', SharkSoundProcessor);
