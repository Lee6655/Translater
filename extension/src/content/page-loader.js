// 内容脚本不能静态 import，这个经典脚本只负责把模块版的内容脚本加载进来。
import(chrome.runtime.getURL('src/content/page.js'));
