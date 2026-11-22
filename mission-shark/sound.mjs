/** Mission Shark's SOUND/PLAY effect driver, translated from the supplied XEX.
 * SOUND $7000, PLAY $70DE, sample data $71D7. CPU references stay offline. */
export class Effects {
  constructor(data, { trace = false } = {}) {
    this.timing = Uint8Array.from(data.timing);
    this.envelopes = Uint8Array.from(data.envelopes.flat());
    this.voices = Array.from({ length: 4 }, () => ({ value: 0, remaining: 0, period: 0 }));
    this.registers = new Uint8Array(9);
    this.writes = [];
    this.trace = trace;
  }

  write(register, value) {
    this.registers[register] = value & 255;
    if (this.trace) this.writes.push([register, value & 255]);
  }

  reset() {
    for (const voice of this.voices) Object.assign(voice, { value: 0, remaining: 0, period: 0 });
    for (let register = 7; register >= 0; register--) this.write(register, 0);
    this.write(8, 0);
  }

  stop(index) {
    Object.assign(this.voices[index], { value: 0, remaining: 1, period: 0 });
  }

  findRepeating(id) {
    for (let channel = 3; channel >= 0; channel--) {
      const voice = this.voices[channel];
      if ((voice.value >>> 4) === id && (voice.period & 128)) return channel;
    }
    return -1;
  }

  allocate(id) {
    const repeating = this.findRepeating(id);
    if (repeating >= 0) {
      this.stop(repeating);
      return repeating;
    }
    let channel = 3;
    while (channel >= 0 && ((this.voices[channel].period & 128) || this.voices[channel].value)) channel--;
    if (channel < 0) {
      let lowest = 15;
      for (let index = 3; index >= 0; index--) {
        const voice = this.voices[index];
        if (!(voice.period & 128) && (voice.value & 15) < lowest) {
          lowest = voice.value & 15;
          channel = index;
        }
      }
    }
    if (channel >= 0) Object.assign(this.voices[channel], {
      value: (id << 4) | 15, remaining: this.timing[id], period: this.timing[id],
    });
    return channel;
  }

  request(command) {
    command &= 255;
    if (command & 128) { this.reset(); return; }
    const id = command & 15;
    if (!(command & 16)) { this.allocate(id); return; }
    if (this.findRepeating(id) >= 0) return;
    const channel = this.allocate(id);
    if (channel >= 0) this.voices[channel].period |= 128;
    else {
      // The original indexed store retains X=$FF when all voices repeat.
      // Its target $72C2 aliases the semantic effect table at offset $EB.
      this.envelopes[0xeb] |= 128;
    }
  }

  repeat(voice) {
    voice.value |= 15;
    voice.remaining = voice.period & 15;
  }

  tick() {
    for (let channel = 3; channel >= 0; channel--) {
      const voice = this.voices[channel];
      let ended = !voice.remaining;
      if (!ended) {
        const position = voice.value * 2;
        const control = this.envelopes[position];
        ended = control === 255;
        if (!ended) {
          this.write(channel * 2 + 1, control);
          this.write(channel * 2, this.envelopes[position + 1]);
          voice.remaining--;
          if (!voice.remaining) {
            voice.remaining = voice.period & 15;
            if (voice.value & 15) voice.value--;
            else if (voice.period & 128) this.repeat(voice);
            else Object.assign(voice, { value: 0, remaining: 0, period: 0 });
          }
        }
      }
      if (ended) {
        if (voice.period & 128) this.repeat(voice);
        else {
          this.write(channel * 2, 0);
          this.write(channel * 2 + 1, 0);
          Object.assign(voice, { value: 0, remaining: 0, period: 0 });
        }
      }
    }
    return this.registers;
  }
}
