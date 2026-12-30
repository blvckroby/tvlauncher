package it.lumen.tv;

/** Dal nome di una piattaforma (come lo dà TMDB) al nome dell'app sulla TV. Senza Android, si prova con java. */
final class Canali {
    /** I nomi da cercare, il preferito per primo. Con "=" davanti l'etichetta deve coincidere tutta. */
    static String[] wanted(String name) {
        String n = name.toLowerCase().trim();
        // i canali venduti dentro Prime Video ("Paramount+ Amazon Channel") si aprono da lì
        if (n.contains("amazon channel") || n.contains("prime") || n.startsWith("amazon")) return new String[] {"prime video"};
        if (n.contains("netflix")) return new String[] {"netflix"};
        if (n.contains("disney")) return new String[] {"disney"};
        if (n.contains("paramount")) return new String[] {"paramount"};
        if (n.startsWith("apple tv")) return new String[] {"apple tv"};
        if (n.startsWith("sky")) return new String[] {"sky go", "sky", "now", "now tv"};
        if (n.equals("now") || n.equals("now tv") || n.startsWith("now tv ")) return new String[] {"=now", "now tv", "sky go"};
        if (n.startsWith("hbo") || n.equals("max")) return new String[] {"hbo max", "=max"};
        if (n.contains("canale 5") || n.contains("mediaset") || n.contains("infinity")) return new String[] {"infinity"};
        if (n.startsWith("rai")) return new String[] {"raiplay", "rai play"};
        return new String[] {n.replaceAll("( plus|\\+)$", "")};
    }

    static boolean matches(String label, String wanted) {
        boolean whole = wanted.startsWith("=");
        String l = " " + clean(label) + " ", w = " " + clean(wanted) + " ";
        return whole ? l.equals(w) : l.contains(w);
    }

    private static String clean(String s) {
        return s.toLowerCase().replaceAll("[^a-z0-9]+", " ").trim();
    }
}
