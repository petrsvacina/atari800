import { Effects } from './sound.mjs';
import { Wave } from './wave.mjs';

/** Original OPTION choice switches between the composition and effect driver. */
export class SharkAudio {
  constructor(data) {
    this.data = data;
    this.mode = true;
    this.muted = false;
    this.paused = false;
    this.pending = [];
  }

  async unlock() {
    if (!this.context) {
      const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Audio) return;
      this.context = new Audio();
      this.gain = this.context.createGain();
      this.gain.gain.value = 0.8;
      this.gain.connect(this.context.destination);
      this.ready = this.prepare();
    }
    await this.context.resume();
    await this.ready;
    this.sync();
    if (this.paused) await this.context.suspend();
  }

  async prepare() {
    if (this.context.audioWorklet && location.protocol !== 'file:') {
      try {
        await this.context.audioWorklet.addModule(new URL('./sound-worklet.mjs', import.meta.url));
        this.node = new AudioWorkletNode(this.context, 'shark-sound', {
          processorOptions: { data: { timing: this.data.timing, envelopes: this.data.envelopes } },
          outputChannelCount: [1],
        });
      } catch { /* The native generator below also supports direct file opening. */ }
    }
    if (!this.node) this.prepareFallback();
    this.node.connect(this.gain);
    for (const command of this.pending.splice(0)) this.request(command);
    const raw = Uint8Array.from(atob(this.data.music.data), character => character.charCodeAt(0));
    this.buffer = await this.context.decodeAudioData(raw.buffer);
    if (this.buffer.duration <= this.data.music.loopEnd) throw new Error('Original music loop exceeds decoded recording');
    this.sync();
  }

  prepareFallback() {
    this.effects = new Effects(this.data);
    this.wave = new Wave(this.context.sampleRate);
    this.node = this.context.createScriptProcessor(1024, 0, 1);
    let until = 0;
    this.node.onaudioprocess = event => {
      const output = event.outputBuffer.getChannelData(0);
      if (this.mode || this.paused) { output.fill(0); return; }
      let cursor = 0;
      while (cursor < output.length) {
        if (until <= 0) {
          this.wave.set(this.effects.tick());
          until += this.context.sampleRate / this.data.vbiHz;
        }
        const length = Math.min(output.length - cursor, Math.ceil(until));
        this.wave.process(output.subarray(cursor, cursor + length));
        cursor += length;
        until -= length;
      }
    };
  }

  sync() {
    if (!this.context) return;
    if (this.gain) this.gain.gain.value = this.muted ? 0 : 0.8;
    if (this.mode && this.buffer) {
      if (!this.music) {
        const source = this.context.createBufferSource();
        source.buffer = this.buffer;
        source.loop = true;
        source.loopStart = this.data.music.loopStart;
        source.loopEnd = this.data.music.loopEnd;
        source.connect(this.gain);
        source.start();
        this.music = source;
      }
    } else {
      this.music?.stop();
      this.music = null;
    }
    this.node?.port?.postMessage({ active: !this.mode && !this.paused });
  }

  request(command) {
    if (this.mode) return;
    if (!this.node) { this.pending.push(command); return; }
    if (this.effects) {
      this.effects.request(command);
      if (command & 128) this.wave.set(this.effects.registers);
    } else this.node.port.postMessage({ request: command });
  }

  setMode(music) {
    music = !!music;
    if (this.mode !== music) {
      this.mode = music;
      if (!music) this.request(128);
      this.sync();
    }
  }

  mute() {
    this.muted = !this.muted;
    this.sync();
  }

  pause(value) {
    this.paused = !!value;
    this.sync();
    if (this.context) (this.paused ? this.context.suspend() : this.context.resume()).catch(() => {});
  }
}
