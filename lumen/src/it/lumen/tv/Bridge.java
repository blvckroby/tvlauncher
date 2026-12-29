package it.lumen.tv;

import android.app.usage.UsageStats;
import android.app.usage.UsageStatsManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.media.tv.TvContract;
import android.media.tv.TvInputInfo;
import android.media.tv.TvInputManager;
import android.net.Uri;
import android.provider.Settings;
import android.util.Base64;
import android.webkit.JavascriptInterface;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Quello che la pagina può chiedere ad Android. */
final class Bridge {
    private final MainActivity activity;
    private final SharedPreferences launches;
    private Pairing pairing;

    Bridge(MainActivity a) {
        activity = a;
        launches = a.getSharedPreferences("launches", Context.MODE_PRIVATE);
    }

    private static final class App {
        String pkg, label;
        ComponentName component;
        ResolveInfo info;
        long used;
        int opened;
    }

    private List<App> installed() {
        PackageManager pm = activity.getPackageManager();
        Map<String, App> found = new LinkedHashMap<String, App>();
        String[] categories = {Intent.CATEGORY_LEANBACK_LAUNCHER, Intent.CATEGORY_LAUNCHER};
        for (String category : categories) {
            Intent q = new Intent(Intent.ACTION_MAIN).addCategory(category);
            for (ResolveInfo r : pm.queryIntentActivities(q, 0)) {
                String pkg = r.activityInfo.packageName;
                if (pkg.equals(activity.getPackageName()) || found.containsKey(pkg)) continue;
                App a = new App();
                a.pkg = pkg;
                a.label = String.valueOf(r.loadLabel(pm));
                a.component = new ComponentName(pkg, r.activityInfo.name);
                a.info = r;
                a.opened = launches.getInt(pkg, 0);
                found.put(pkg, a);
            }
        }
        return new ArrayList<App>(found.values());
    }

    private Map<String, UsageStats> usage() {
        UsageStatsManager m = (UsageStatsManager) activity.getSystemService(Context.USAGE_STATS_SERVICE);
        long now = System.currentTimeMillis();
        return m.queryAndAggregateUsageStats(now - 14L * 86400000L, now);
    }

    /** Le app installate, le più usate per prime. */
    @JavascriptInterface
    public String apps() {
        PackageManager pm = activity.getPackageManager();
        List<App> list = installed();
        Map<String, UsageStats> stats = usage();
        for (App a : list) {
            UsageStats s = stats.get(a.pkg);
            if (s != null) a.used = s.getTotalTimeInForeground();
        }
        Collections.sort(list, new Comparator<App>() {
            @Override public int compare(App x, App y) {
                if (x.used != y.used) return x.used > y.used ? -1 : 1;
                if (x.opened != y.opened) return y.opened - x.opened;
                if (rank(x.label) != rank(y.label)) return rank(x.label) - rank(y.label);
                return x.label.compareToIgnoreCase(y.label);
            }
        });
        JSONArray out = new JSONArray();
        for (App a : list) {
            try {
                JSONObject o = new JSONObject().put("pkg", a.pkg).put("label", a.label).put("icon", png(a.info.loadIcon(pm), 160, 160));
                Drawable banner = a.info.activityInfo.loadBanner(pm);      // l'immagine 16:9 delle app per TV
                if (banner != null) o.put("banner", png(banner, 320, 180));
                int system = ApplicationInfo.FLAG_SYSTEM | ApplicationInfo.FLAG_UPDATED_SYSTEM_APP;
                o.put("system", (a.info.activityInfo.applicationInfo.flags & system) != 0);
                out.put(o);
            } catch (JSONException ignored) {
            }
        }
        return out.toString();
    }

    /** Ordine iniziale, finché non ci sono dati d'uso. */
    private static int rank(String label) {
        String[] first = {"netflix", "youtube", "prime", "dazn", "disney", "now", "raiplay", "infinity", "spotify"};
        String l = label.toLowerCase();
        for (int i = 0; i < first.length; i++) if (l.contains(first[i])) return i;
        return first.length;
    }

    private static String png(Drawable d, int w, int h) {
        Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        d.setBounds(0, 0, w, h);
        d.draw(new Canvas(b));
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        b.compress(Bitmap.CompressFormat.PNG, 100, o);
        b.recycle();
        return "data:image/png;base64," + Base64.encodeToString(o.toByteArray(), Base64.NO_WRAP);
    }

    @JavascriptInterface
    public boolean launch(String pkg) {
        for (App a : installed()) {
            if (!a.pkg.equals(pkg)) continue;
            boolean ok = start(new Intent(Intent.ACTION_MAIN).setComponent(a.component)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED));
            if (ok) launches.edit().putInt(pkg, a.opened + 1).apply();
            return ok;
        }
        return false;
    }

    /** Apre l'app di una piattaforma o di un canale cercandone il nome ("DAZN", "Sky Sport"...). */
    @JavascriptInterface
    public boolean openByName(String name) {
        String n = name.toLowerCase();
        String[] wanted = n.contains("sky") ? new String[] {"sky go", "sky", "now"}
                : n.contains("prime") || n.contains("amazon") ? new String[] {"prime video", "amazon"}
                : n.contains("disney") ? new String[] {"disney"}
                : n.contains("canale 5") || n.contains("mediaset") ? new String[] {"infinity"}
                : n.startsWith("rai") ? new String[] {"raiplay"}
                : new String[] {n.replace(" plus", "")};
        List<App> list = installed();
        for (String w : wanted)
            for (App a : list)
                if ((" " + a.label.toLowerCase().replaceAll("[^a-z0-9]+", " ") + " ").contains(" " + w.replaceAll("[^a-z0-9]+", " ").trim() + " "))
                    return launch(a.pkg);
        return false;
    }

    /** HDMI e sintonizzatore. */
    @JavascriptInterface
    public String inputs() {
        JSONArray out = new JSONArray();
        TvInputManager m = (TvInputManager) activity.getSystemService(Context.TV_INPUT_SERVICE);
        if (m == null) return out.toString();
        int hdmi = 0;
        boolean tv = false;      // terrestre, cavo e satellite aprono la stessa app: una voce sola
        // il nome del dispositivo collegato (CEC) arriva come ingresso "figlio" della porta: si unisce alla porta
        Map<String, String> devices = new LinkedHashMap<String, String>();
        for (TvInputInfo i : m.getTvInputList())
            if (i.getParentId() != null) devices.put(i.getParentId(), String.valueOf(i.loadLabel(activity)));
        for (TvInputInfo i : m.getTvInputList()) {
            if (i.getParentId() != null) continue;
            boolean tuner = i.getType() == TvInputInfo.TYPE_TUNER;
            if (!tuner && i.getType() != TvInputInfo.TYPE_HDMI) continue;
            if (tuner && tv) continue;
            try {
                int state = m.getInputState(i.getId());
                String label = String.valueOf(i.loadLabel(activity));
                String custom = customLabel(i);      // il nome dato nelle impostazioni della TV vince
                if (custom != null) label = custom;
                else if (devices.containsKey(i.getId())) label = devices.get(i.getId());
                out.put(new JSONObject().put("id", i.getId()).put("tuner", tuner)
                        .put("name", tuner ? "TV" : "HDMI " + (++hdmi)).put("label", label)
                        .put("on", state != TvInputManager.INPUT_STATE_DISCONNECTED));
                tv |= tuner;
            } catch (Exception ignored) {      // ingresso sparito nel frattempo
            }
        }
        return out.toString();
    }

    private String customLabel(TvInputInfo i) {
        try {      // c'è da Android 7: l'SDK con cui si compila è più vecchio
            Object c = TvInputInfo.class.getMethod("loadCustomLabel", Context.class).invoke(i, activity);
            return c == null || c.toString().trim().isEmpty() ? null : c.toString();
        } catch (Exception e) {
            return null;
        }
    }

    @JavascriptInterface
    public boolean openInput(String id) {
        TvInputManager m = (TvInputManager) activity.getSystemService(Context.TV_INPUT_SERVICE);
        TvInputInfo i = m == null ? null : m.getTvInputInfo(id);
        if (i == null) return false;
        Uri uri = i.getType() == TvInputInfo.TYPE_TUNER
                ? TvContract.buildChannelsUriForInput(id) : TvContract.buildChannelUriForPassthroughInput(id);
        return start(new Intent(Intent.ACTION_VIEW, uri).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    }

    @JavascriptInterface
    public boolean hasUsage() {
        return !usage().isEmpty();
    }

    @JavascriptInterface
    public boolean openSettings(String which) {
        String action = "usage".equals(which) ? Settings.ACTION_USAGE_ACCESS_SETTINGS
                : "home".equals(which) ? Settings.ACTION_HOME_SETTINGS : Settings.ACTION_SETTINGS;
        return start(new Intent(action).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    }

    @JavascriptInterface
    public String backgrounds() {
        JSONArray out = new JSONArray();
        try {
            for (String f : activity.getAssets().list("sfondi")) out.put(f);
        } catch (IOException ignored) {
        }
        return out.toString();
    }

    @JavascriptInterface
    public void keyboard() {
        activity.keyboard();
    }

    @JavascriptInterface
    public synchronized String startPairing() {
        stopPairing();
        try {
            pairing = new Pairing(activity);
            return pairing.describe();
        } catch (IOException e) {
            return "";
        }
    }

    @JavascriptInterface
    public synchronized void stopPairing() {
        if (pairing != null) pairing.close();
        pairing = null;
    }

    /** Apre la richiesta di Android: l'app si toglie solo se si conferma lì. */
    @JavascriptInterface
    public boolean uninstall(String pkg) {
        return start(new Intent(Intent.ACTION_DELETE, Uri.parse("package:" + pkg)));
    }

    @JavascriptInterface
    public boolean appInfo(String pkg) {
        return start(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + pkg)));
    }

    private boolean start(Intent i) {
        try {
            activity.startActivity(i);
            return true;
        } catch (Exception e) {
            return false;
        }
    }
}
