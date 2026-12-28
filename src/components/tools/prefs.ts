"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { CODE_THEMES } from "@/lib/ns/code-theme";
import { nsRpc } from "./shared";

/** Cài đặt lưu theo tài khoản: không mất khi app cập nhật, đóng mở lại hay đổi máy */
export interface Prefs {
  theme: string;
  font: number;
  formatOnSave: boolean;
  tab: number;
  single: boolean;
  semi: boolean;
  width: number;
}
const DEFAULTS: Prefs = { theme: "leoedu", font: 14, formatOnSave: true, tab: 2, single: true, semi: true, width: 120 };

export function usePrefs(): [Prefs, (patch: Partial<Prefs>) => void] {
  const { user } = useAuth();
  const [prefs, setPrefs] = useState(DEFAULTS);
  useEffect(() => {
    if (!user) return;
    nsRpc<Partial<Prefs> | null>("ns_my_prefs").then(
      (p) => setPrefs({ ...DEFAULTS, ...p, theme: p?.theme && Object.hasOwn(CODE_THEMES, p.theme) ? p.theme : DEFAULTS.theme }),
      () => {}
    );
  }, [user]);
  const update = useCallback((patch: Partial<Prefs>) => {
    setPrefs((p) => ({ ...p, ...patch }));
    nsRpc("ns_set_prefs", { p: patch }).catch(() => {});
  }, []);
  return [prefs, update];
}
