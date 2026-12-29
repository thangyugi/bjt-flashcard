"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Files } from "@/lib/ns/dev/types";

/** Phần của File System Access API đang dùng (Chrome, Edge) */
interface FileHandle {
  kind: "file";
  name: string;
  getFile(): Promise<File>;
  createWritable(): Promise<{ write(s: string): Promise<void>; close(): Promise<void> }>;
}
interface DirHandle {
  kind: "directory";
  name: string;
  getDirectoryHandle(name: string, o?: { create: boolean }): Promise<DirHandle>;
  getFileHandle(name: string, o?: { create: boolean }): Promise<FileHandle>;
  values(): AsyncIterable<FileHandle | DirHandle>;
  queryPermission(o: { mode: "readwrite" }): Promise<PermissionState>;
  requestPermission(o: { mode: "readwrite" }): Promise<PermissionState>;
}
declare global {
  interface Window {
    showDirectoryPicker?: (o: { id?: string; mode: "readwrite" }) => Promise<DirHandle>;
  }
}
interface Saved {
  dir: DirHandle;
  /** Nội dung hai bên giống nhau ở lần đồng bộ gần nhất */
  base: Files;
}

const db = () =>
  new Promise<IDBDatabase>((ok, no) => {
    const r = indexedDB.open("ns-folders", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("f");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
const store = async <T,>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest): Promise<T> => {
  const d = await db();
  return new Promise<T>((ok, no) => {
    const r = run(d.transaction("f", mode).objectStore("f"));
    r.onsuccess = () => (ok(r.result as T), d.close());
    r.onerror = () => (no(r.error), d.close());
  });
};

const norm = (s: string) => s.replace(/\r\n/g, "\n");
async function write(dir: DirHandle, file: string, text: string) {
  const parts = file.split("/");
  let d = dir;
  for (const p of parts.slice(0, -1)) d = await d.getDirectoryHandle(p, { create: true });
  const w = await (await d.getFileHandle(parts.at(-1)!, { create: true })).createWritable();
  await w.write(text);
  await w.close();
}
/** Đọc src/ và tests/ trên máy */
async function readAll(dir: DirHandle): Promise<Files> {
  const out: Files = {};
  const walk = async (d: DirHandle, at: string) => {
    for await (const e of d.values()) {
      const path = `${at}/${e.name}`;
      if (e.kind === "directory") await walk(e, path);
      else if (/^(src|tests)\/[\w./-]+\.(js|json)$/.test(path)) out[path] = norm(await (await e.getFile()).text());
    }
  };
  for (const top of ["src", "tests"]) {
    const d = await dir.getDirectoryHandle(top).catch(() => null);
    if (d) await walk(d, top);
  }
  return out;
}

export type FolderState = "none" | "ask" | "on" | "error";

/**
 * Nối dự án với một thư mục trên máy để sửa bằng VS Code. Hai chiều, mỗi 2 giây:
 * bên nào đổi thì chép sang bên kia; cả hai cùng đổi một file thì hỏi, không tự ghi đè. Không bao giờ xóa file trên máy.
 */
export function useFolder(id: string, files: Files, onFiles: (patch: Files) => void) {
  const [state, setState] = useState<FolderState>("none");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [conflicts, setConflicts] = useState<string[]>([]);
  const link = useRef<Saved | null>(null);
  const running = useRef(false);
  const latest = useRef({ files, onFiles });
  useEffect(() => {
    latest.current = { files, onFiles };
  });

  const sync = useCallback(async () => {
    const l = link.current;
    if (!l || running.current) return;
    running.current = true;
    try {
      const disk = await readAll(l.dir);
      const app = latest.current.files; // đọc sau khi đọc đĩa để không ghi đè chữ vừa gõ
      const patch: Files = {}, clash: string[] = [], base = { ...l.base };
      for (const f of new Set([...Object.keys(app), ...Object.keys(disk)])) {
        const a = app[f], d = disk[f], b = base[f];
        if (a === d) base[f] = a;
        else if (a === undefined) {
          if (b === undefined) patch[f] = base[f] = d; // file mới tạo trong VS Code
        } else if (d === undefined || d === b) {
          await write(l.dir, f, a);
          base[f] = a;
        } else if (a === b) patch[f] = base[f] = d;
        else clash.push(f);
      }
      if (JSON.stringify(base) !== JSON.stringify(l.base)) {
        l.base = base;
        await store("readwrite", (s) => s.put(l, id));
      }
      if (Object.keys(patch).length) latest.current.onFiles(patch);
      setConflicts((c) => (c.join() === clash.join() ? c : clash));
      setError("");
      setState("on");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setState("error");
    } finally {
      running.current = false;
    }
  }, [id]);

  const start = useCallback(
    (l: Saved) => {
      link.current = l;
      setName(l.dir.name);
      void sync();
    },
    [sync]
  );

  useEffect(() => {
    let live = true;
    if (!window.showDirectoryPicker) return;
    store<Saved | undefined>("readonly", (s) => s.get(id)).then(async (l) => {
      if (!l || !live) return;
      if ((await l.dir.queryPermission({ mode: "readwrite" })) === "granted") start(l);
      else {
        link.current = null;
        setName(l.dir.name);
        setState("ask");
      }
    }, () => {});
    return () => {
      live = false;
      link.current = null;
    };
  }, [id, start]);

  useEffect(() => {
    const t = setInterval(() => link.current && void sync(), 2000);
    return () => clearInterval(t);
  }, [sync]);

  /** Chọn thư mục lần đầu. `extra` là file cấu hình VS Code, chỉ ghi khi thư mục chưa có. */
  const connect = async (extra: () => Promise<Files>) => {
    const dir = await window.showDirectoryPicker!({ id: "netsuite", mode: "readwrite" });
    for (const [f, text] of Object.entries(await extra())) {
      const parts = f.split("/");
      let d: DirHandle | null = dir;
      for (const p of parts.slice(0, -1)) d = d && (await d.getDirectoryHandle(p).catch(() => null));
      if (!(d && (await d.getFileHandle(parts.at(-1)!).catch(() => null)))) await write(dir, f, text);
    }
    start({ dir, base: {} });
  };
  /** Trình duyệt bắt xin lại quyền sau khi mở lại trang */
  const resume = async () => {
    const l = await store<Saved | undefined>("readonly", (s) => s.get(id));
    if (l && (await l.dir.requestPermission({ mode: "readwrite" })) === "granted") start(l);
  };
  const disconnect = async () => {
    link.current = null;
    setState("none");
    setConflicts([]);
    await store("readwrite", (s) => s.delete(id));
  };
  const resolve = async (keep: "app" | "disk") => {
    const l = link.current;
    if (!l) return;
    const disk = await readAll(l.dir);
    if (keep === "disk") latest.current.onFiles(Object.fromEntries(conflicts.map((f) => [f, disk[f]])));
    // Lấy bản kia làm mốc: vòng đồng bộ sau sẽ chép bản được giữ sang
    for (const f of conflicts) l.base[f] = keep === "app" ? disk[f] : latest.current.files[f];
    setConflicts([]);
  };
  return { state, name, error, conflicts, connect, resume, disconnect, resolve };
}
