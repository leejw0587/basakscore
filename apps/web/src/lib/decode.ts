export const SAMPLE_RATE = 22_050;
const MAX_SEC = 15;
const MIN_SEC = 1;
const SILENT_DBFS = -60;
// 단일 스레드판 core만 사용 (ARCHITECTURE.md §4). 버전은 @ffmpeg/ffmpeg 0.12.x와 짝
const FFMPEG_CORE_URL = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm';

export type DecodePath = 'webaudio' | 'ffmpeg' | 'failed';
export type DecodeFail = 'DECODE_FAILED' | 'TOO_SHORT' | 'SILENT';

export type DecodeResult =
  | { ok: true; samples: Float32Array; decodePath: DecodePath; ffmpegUsed: boolean; decodeMs: number }
  | { ok: false; code: DecodeFail; decodePath: DecodePath };

/** 1단계: Web Audio. OfflineAudioContext가 22,050Hz로 리샘플해 주고, 모노 변환(채널 평균)은 직접 한다 */
async function viaWebAudio(buf: ArrayBuffer): Promise<Float32Array> {
  const ctx = new OfflineAudioContext(1, 1, SAMPLE_RATE);
  const audio = await ctx.decodeAudioData(buf);
  const n = Math.min(audio.length, MAX_SEC * SAMPLE_RATE);
  const out = new Float32Array(n);
  const ch = audio.numberOfChannels;
  for (let c = 0; c < ch; c++) {
    const data = audio.getChannelData(c);
    for (let i = 0; i < n; i++) out[i] = out[i]! + data[i]! / ch;
  }
  return out;
}

/** 2단계: ffmpeg.wasm을 이때 처음 로드한다. 모노 22,050Hz raw float32로 바로 뽑는다 */
async function viaFfmpeg(buf: ArrayBuffer): Promise<Float32Array> {
  const [{ FFmpeg }, { toBlobURL }] = await Promise.all([import('@ffmpeg/ffmpeg'), import('@ffmpeg/util')]);
  const ff = new FFmpeg();
  await ff.load({
    coreURL: await toBlobURL(`${FFMPEG_CORE_URL}/ffmpeg-core.js`, 'text/javascript'),
    wasmURL: await toBlobURL(`${FFMPEG_CORE_URL}/ffmpeg-core.wasm`, 'application/wasm'),
  });
  await ff.writeFile('in', new Uint8Array(buf));
  const code = await ff.exec(['-i', 'in', '-vn', '-ac', '1', '-ar', String(SAMPLE_RATE), '-t', String(MAX_SEC), '-f', 'f32le', 'out.raw']);
  if (code !== 0) throw new Error(`ffmpeg exit ${code}`);
  const raw = (await ff.readFile('out.raw')) as Uint8Array;
  ff.terminate();
  // 바이트 오프셋이 4의 배수가 아닐 수 있어 복사해서 해석
  return new Float32Array(raw.slice().buffer);
}

function rmsDbfs(x: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < x.length; i++) sum += x[i]! * x[i]!;
  return 10 * Math.log10(sum / Math.max(x.length, 1) + 1e-20);
}

/** onFallback: 1단계(Web Audio)가 실패해 ffmpeg.wasm으로 넘어가는 순간 호출 (분석 화면의 보조 디코더 줄) */
export async function decodeVideo(file: File, onFallback?: () => void): Promise<DecodeResult> {
  const t0 = performance.now();
  let buf: ArrayBuffer | null = await file.arrayBuffer();
  let samples: Float32Array | null = null;
  let decodePath: DecodePath = 'webaudio';
  try {
    // decodeAudioData가 버퍼를 detach하므로 ffmpeg 폴백용으로 복사본을 남긴다
    samples = await viaWebAudio(buf.slice(0));
  } catch (e) {
    console.info('[decode] webaudio failed', e);
  }
  if (!samples) {
    decodePath = 'ffmpeg';
    onFallback?.();
    try {
      samples = await viaFfmpeg(buf);
    } catch (e) {
      console.info('[decode] ffmpeg failed', e);
    }
  }
  // eslint-disable-next-line no-useless-assignment -- 원본 참조를 일부러 끊는다 (메모리)
  buf = null; // 원본 참조 해제 (ARCHITECTURE.md §4)
  const decodeMs = Math.round(performance.now() - t0);
  if (!samples) {
    console.info('[decode] path=failed', { decodeMs });
    return { ok: false, code: 'DECODE_FAILED', decodePath: 'failed' };
  }
  console.info('[decode]', { path: decodePath, samples: samples.length, sec: +(samples.length / SAMPLE_RATE).toFixed(2), decodeMs });
  if (samples.length < MIN_SEC * SAMPLE_RATE) return { ok: false, code: 'TOO_SHORT', decodePath };
  if (rmsDbfs(samples) < SILENT_DBFS) return { ok: false, code: 'SILENT', decodePath };
  return { ok: true, samples, decodePath, ffmpegUsed: decodePath === 'ffmpeg', decodeMs };
}
