import type { PythonJob, PythonResult } from '../utils/coursePython';

// Classic Web Worker, bundled without importing the DOM or the catalog at runtime.
const scope = globalThis as unknown as {
  onmessage: (event: MessageEvent<PythonJob>) => void;
  postMessage: (reply: PythonResult) => void;
  importScripts: (url: string) => void;
  loadPyodide: (options: { indexURL: string }) => Promise<{
    globals: { set: (name: string, value: string) => void };
    loadPackage: (names: string[]) => Promise<void>;
    runPythonAsync: (code: string) => Promise<string>;
  }>;
};

scope.onmessage = async ({ data: { id, packages, code, indexURL } }) => {
  let stage = '无法从 jsDelivr 加载 Pyodide，请检查网络和浏览器策略';
  try {
    scope.importScripts(indexURL + 'pyodide.js');
    const python = await scope.loadPyodide({ indexURL });
    if (packages.length) {
      stage = `无法加载依赖 ${packages.join('、')}，请检查网络`;
      await python.loadPackage(packages);
    }
    stage = 'Python 运行失败，请核对输入字段和依赖';
    python.globals.set('course_source', code);
    const output = await python.runPythonAsync(`
import contextlib, io
capture = io.StringIO()
with contextlib.redirect_stdout(capture), contextlib.redirect_stderr(capture):
    exec(compile(course_source, "<course>", "exec"), {"__name__": "__main__"})
capture.getvalue()
`);
    scope.postMessage({ id, ok: true, text: output.trim() || '执行完成，没有控制台输出。' });
  } catch (error) {
    scope.postMessage({ id, ok: false, text: `${stage}。\n${String(error)}` });
  }
};
