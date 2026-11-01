// 内容脚本不能直接写成 ES 模块，由这个经典脚本动态加载。
import(chrome.runtime.getURL('src/content/selection.js')).catch((error) => {
  console.error('[对照翻译] 划线翻译脚本加载失败', error);
  throw error;
});
