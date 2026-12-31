import { PYODIDE_VERSION, type PythonPackage } from '@library/courseArtifacts';

export const PYTHON_TIMEOUT_MS = 90_000;
export interface PythonJob {
  id: string;
  code: string;
  packages: PythonPackage[];
  indexURL: string;
}
export interface PythonResult { id: string; ok: boolean; text: string; textEn?: string }

let nextRun = 0;

// One fresh interpreter per attempt. Late callbacks are ignored even if termination races delivery.
export function startCoursePython(
  snippetKey: string,
  code: string,
  packages: PythonPackage[],
  onResult: (result: PythonResult) => void,
  createWorker = () => new Worker(new URL('../workers/coursePython.worker.ts', import.meta.url))
): () => void {
  const id = `${snippetKey}:${++nextRun}`;
  let worker: Worker | undefined;
  let timer: ReturnType<typeof setTimeout>;
  let closed = false;
  const stop = () => {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    worker?.terminate();
  };
  const finish = (result: PythonResult) => {
    if (closed || result.id !== id) return;
    stop();
    onResult(result);
  };
  const fail = (text: string, textEn: string) => finish({ id, ok: false, text, textEn });
  try {
    worker = createWorker();
    worker.onmessage = ({ data }: MessageEvent<PythonResult>) => finish(data);
    worker.onmessageerror = () => fail('无法读取运行结果，请重新运行。', 'Could not read the result. Run the script again.');
    worker.onerror = (event) => {
      event.preventDefault();
      fail(`无法启动或继续运行独立 Worker。请检查浏览器权限及网络。 ${event.message}`,
        `Worker failed. Check your browser permissions and network. ${event.message}`);
    };
    timer = setTimeout(() => fail(`超过 ${PYTHON_TIMEOUT_MS / 1000} 秒，已终止运行与依赖下载。可重试。`,
      `Stopped execution and downloads after ${PYTHON_TIMEOUT_MS / 1000} seconds. Try again.`), PYTHON_TIMEOUT_MS);
    const job: PythonJob = {
      id, code, packages, indexURL: `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`,
    };
    worker.postMessage(job);
  } catch (error) {
    fail(`无法启动独立 Worker，请检查浏览器支持及权限。 ${String(error)}`,
      `Could not start a worker. Check browser support and permissions. ${String(error)}`);
  }
  return stop;
}
