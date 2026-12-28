"use client";

/** Nói chuyện với extension NetSuite Supporter qua netsuite-supporter/extension/bridge.js (window.postMessage) */

export interface NsExtension {
  version: string;
  on: boolean;
  /** Tài khoản LeoEdu đã bật công cụ trên trình duyệt này */
  userId: string | null;
  deviceId: string;
  mode: string;
  /** Đã bật "Allow User Scripts" */
  scripts: boolean;
}

type Req = "status" | "on" | "off" | "settings" | "openSide";
let seq = 0;

/** Rejects với "missing" khi chưa cài extension (không ai trả lời) */
export function nsBridge<T = NsExtension>(type: Req, extra: { token?: string; userId?: string } = {}, timeout = 1500): Promise<T> {
  return new Promise((resolve, reject) => {
    const id = `${Date.now()}-${++seq}`;
    const done = () => {
      clearTimeout(timer);
      window.removeEventListener("message", on);
    };
    const timer = setTimeout(() => {
      done();
      reject(new Error("missing"));
    }, timeout);
    const on = (e: MessageEvent) => {
      const m = e.data;
      if (e.source !== window || m?.ns !== "leo-ns" || m.dir !== "res" || m.id !== id) return;
      done();
      if (m.error) reject(new Error(m.error));
      else resolve(m.result as T);
    };
    window.addEventListener("message", on);
    window.postMessage({ ns: "leo-ns", dir: "req", id, type, ...extra }, window.location.origin);
  });
}

/** Gọi lại khi extension vừa sẵn sàng trên trang này (vd. vừa cài xong) */
export function onNsHello(cb: () => void) {
  const on = (e: MessageEvent) => {
    if (e.source === window && e.data?.ns === "leo-ns" && e.data.dir === "hello") cb();
  };
  window.addEventListener("message", on);
  return () => window.removeEventListener("message", on);
}
