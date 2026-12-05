/**
 * Background music: a recorded file for each moment of a party, played through
 * the engine's music bus so the volume slider and the ducking under effects
 * apply. A file loads only when its track first plays.
 */

export type Track = "lobby" | "question" | "podium";

/** The file each track plays, or null while it has none and stays silent. */
const FILES: Record<Track, string | null> = {
	lobby: "/audio/lobby.mp3",
	question: "/audio/question.mp3",
	podium: null,
};

/** Seconds a track takes to fade in or out. */
const FADE = 0.8;

interface Voice {
	audio: HTMLAudioElement;
	gain: GainNode;
	/** Pending pause once a fade out ends. */
	timer: number;
}

export class Music {
	private voices = new Map<string, Voice>();
	private file: string | null = null;

	constructor(
		private ctx: AudioContext,
		private out: AudioNode,
	) {
		document.addEventListener("visibilitychange", this.onVisibility);
	}

	/** Fade out what plays and fade in `track` from its start; the same track carries on. */
	play(track: Track | null) {
		const file = track ? FILES[track] : null;
		if (file === this.file) return;
		if (this.file) this.fadeOut(this.voice(this.file));
		this.file = file;
		if (file) this.fadeIn(this.voice(file));
	}

	/** Retry a start the browser refused before the page had a gesture. */
	resume() {
		const voice = this.file ? this.voices.get(this.file) : null;
		if (voice?.audio.paused && !document.hidden) void voice.audio.play().catch(() => undefined);
	}

	stop() {
		document.removeEventListener("visibilitychange", this.onVisibility);
		for (const { audio, gain, timer } of this.voices.values()) {
			window.clearTimeout(timer);
			audio.pause();
			audio.removeAttribute("src");
			gain.disconnect();
		}
		this.voices.clear();
		this.file = null;
	}

	private voice(file: string): Voice {
		let voice = this.voices.get(file);
		if (!voice) {
			const audio = new Audio(file);
			audio.loop = true;
			const gain = this.ctx.createGain();
			gain.gain.value = 0;
			this.ctx.createMediaElementSource(audio).connect(gain).connect(this.out);
			voice = { audio, gain, timer: 0 };
			this.voices.set(file, voice);
		}
		return voice;
	}

	private fadeIn(voice: Voice) {
		window.clearTimeout(voice.timer);
		const now = this.ctx.currentTime;
		voice.gain.gain.cancelScheduledValues(now);
		voice.gain.gain.setValueAtTime(0, now);
		voice.gain.gain.linearRampToValueAtTime(1, now + FADE);
		voice.audio.currentTime = 0;
		if (!document.hidden) void voice.audio.play().catch(() => undefined);
	}

	private fadeOut(voice: Voice) {
		const now = this.ctx.currentTime;
		const gain = voice.gain.gain;
		gain.cancelScheduledValues(now);
		gain.setValueAtTime(gain.value, now);
		gain.linearRampToValueAtTime(0, now + FADE);
		window.clearTimeout(voice.timer);
		voice.timer = window.setTimeout(() => voice.audio.pause(), FADE * 1000 + 50);
	}

	private onVisibility = () => {
		const voice = this.file ? this.voices.get(this.file) : null;
		if (!voice) return;
		if (document.hidden) voice.audio.pause();
		else void voice.audio.play().catch(() => undefined);
	};
}
