"use strict";
// The portable ZIP stores model files as classic scripts so file:// works without CORS flags.
globalThis.IPOOfflineAssets = (() => {
  const pending = new Map();
  const cached = new Map();
  const portable = globalThis.IPO_PORTABLE;
  let modelFile;

  function decode(encoded) {
    const binary = atob(encoded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  function receive(path, encoded) {
    pending.get(path)?.resolve(decode(encoded));
  }

  async function select(file) {
    const sign = portable.signature;
    if (!file || file.size !== portable.size || await file.slice(0, sign.length).text() !== sign) {
      throw new Error("请选择与本页配套的「IPO午间预测_模型权重.bin」。");
    }
    modelFile = file;
  }

  async function readPortable(path) {
    if (Object.hasOwn(portable.inline, path)) return decode(portable.inline[path]);
    if (!modelFile) throw new Error("请先选择模型权重文件。");
    const {offset, length, sha256} = portable.assets[path];
    const stream = modelFile.slice(offset, offset + length).stream().pipeThrough(new DecompressionStream("gzip"));
    const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    const hex = Array.from(digest, byte => byte.toString(16).padStart(2, "0")).join("");
    if (hex !== sha256) throw new Error("模型文件校验失败，请重新获取与本页配套的模型权重。");
    return bytes;
  }

  function read(path) {
    if (portable) return readPortable(path);
    if (!cached.has(path)) {
      const resource = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        const complete = callback => value => {
          pending.delete(path);
          script.remove();
          callback(value);
        };
        pending.set(path, {resolve: complete(resolve)});
        const fail = complete(reject);
        script.onload = script.onerror = () => fail(new Error("找不到演示包中的模型文件。请完整解压后重新打开网页。"));
        script.src = path + ".js";
        document.head.append(script);
      }).catch(error => {
        cached.delete(path);
        throw error;
      });
      cached.set(path, resource);
    }
    return cached.get(path);
  }

  function release(path) {
    cached.delete(path);
  }

  return {read, receive, release, select};
})();
