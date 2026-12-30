package it.lumen.tv;

/** Confronto fra numeri di versione ("v1.0.27" e "1.0.26"). Senza Android, si prova con java. */
final class Versione {
    static boolean piuNuova(String tag, String attuale) {
        int[] a = parti(tag), b = parti(attuale);
        if (a == null || b == null) return false;
        for (int i = 0; i < Math.max(a.length, b.length); i++) {
            int x = i < a.length ? a[i] : 0, y = i < b.length ? b[i] : 0;
            if (x != y) return x > y;
        }
        return false;
    }

    private static int[] parti(String v) {
        if (v == null || !v.trim().matches("v?\\d{1,6}(\\.\\d{1,6}){0,3}")) return null;
        String[] s = v.trim().replace("v", "").split("\\.");
        int[] n = new int[s.length];
        for (int i = 0; i < s.length; i++) n[i] = Integer.parseInt(s[i]);
        return n;
    }
}
