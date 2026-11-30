// 音声・振動・通知ユーティリティ (Web Audio API & Notification)

let audioCtx: AudioContext | null = null;

/**
 * ユーザー操作時にAudioContextを初期化またはアンロック
 */
export function ensureAudioContext(): AudioContext | null {
  try {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioContextClass) {
        audioCtx = new AudioContextClass();
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    return audioCtx;
  } catch (err) {
    console.warn('AudioContext初期化エラー:', err);
    return null;
  }
}

/**
 * Web Audio API を用いたシンセサイザー音の再生
 */
export function playNotificationSound(soundId: string = 'chime_soft', volume: number = 0.8) {
  const ctx = ensureAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(Math.max(0, Math.min(1, volume)), now);
  masterGain.connect(ctx.destination);

  switch (soundId) {
    case 'bell': {
      // ベル音 (高音の倍音と減衰)
      const freqs = [880, 1760, 2640];
      freqs.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);

        const decay = 1.2 / (idx + 1);
        gain.gain.setValueAtTime(0.4 / (idx + 1), now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + decay);

        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(now);
        osc.stop(now + decay);
      });
      break;
    }
    case 'marimba': {
      // マリンバ風の短いポコポコ音（ド・ミ・ソ）
      const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.1);

        gain.gain.setValueAtTime(0, now);
        gain.gain.setValueAtTime(0.3, now + idx * 0.1);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.1 + 0.3);

        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(now + idx * 0.1);
        osc.stop(now + idx * 0.1 + 0.35);
      });
      break;
    }
    case 'beep': {
      // シンプルなビープ音（ピピッ）
      for (let i = 0; i < 2; i++) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(1000, now + i * 0.15);

        gain.gain.setValueAtTime(0.15, now + i * 0.15);
        gain.gain.setValueAtTime(0, now + i * 0.15 + 0.08);

        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(now + i * 0.15);
        osc.stop(now + i * 0.15 + 0.09);
      }
      break;
    }
    case 'chime_soft':
    default: {
      // 優しいチャイム音 (ファ・ラ・ド・ファの美しいコード進行)
      const pitches = [587.33, 739.99, 880.0, 1174.66]; // D5, F#5, A5, D6
      pitches.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.12);

        gain.gain.setValueAtTime(0, now);
        gain.gain.setValueAtTime(0.25, now + i * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.12 + 1.2);

        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(now + i * 0.12);
        osc.stop(now + i * 0.12 + 1.25);
      });
      break;
    }
  }
}

/**
 * バイブレーション実行（対応環境のみ）
 */
export function triggerVibration(pattern: number[] = [200, 100, 200, 100, 300]) {
  if (typeof window !== 'undefined' && 'navigator' in window && 'vibrate' in navigator) {
    try {
      navigator.vibrate(pattern);
    } catch {
      // 非対応または権限なし時は無視
    }
  }
}

/**
 * ブラウザ通知リクエスト
 */
export async function requestNotificationPermission(): Promise<boolean> {
  if (!('Notification' in window)) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission !== 'denied') {
    const res = await Notification.requestPermission();
    return res === 'granted';
  }
  return false;
}

/**
 * デスクトップ通知を表示
 */
export function sendBrowserNotification(title: string, body: string) {
  if (!('Notification' in window)) return;
  if (Notification.permission === 'granted') {
    try {
      new Notification(title, {
        body,
        icon: '/favicon.svg',
      });
    } catch (err) {
      console.warn('通知表示エラー:', err);
    }
  }
}
