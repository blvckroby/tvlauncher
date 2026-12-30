package it.lumen.tv;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** Aggiornamenti dalle release di GitHub. L'installazione la conferma l'utente, e Android accetta solo la stessa firma. */
final class Aggiorna {
    private static final String LATEST = "https://api.github.com/repos/blvckroby/tvlauncher/releases/latest";
    private static final String DONE = "it.lumen.tv.INSTALLATO";

    private final MainActivity activity;
    private volatile String url;          // l'APK dell'ultima release: lo decide solo questa classe, non la pagina
    private volatile boolean busy;
    private boolean listening;

    Aggiorna(MainActivity activity) {
        this.activity = activity;
    }

    private String current() {
        try {
            return activity.getPackageManager().getPackageInfo(activity.getPackageName(), 0).versionName;
        } catch (Exception e) {
            return "";
        }
    }

    void check(final boolean asked) {
        new Thread() {
            @Override public void run() {
                JSONObject out = new JSONObject();
                try {
                    out.put("asked", asked).put("current", current());
                    HttpURLConnection c = open(LATEST);
                    if (c.getResponseCode() != 200) throw new IOException("GitHub " + c.getResponseCode());
                    ByteArrayOutputStream text = new ByteArrayOutputStream();
                    try (InputStream in = c.getInputStream()) { copy(in, text); }
                    JSONObject release = new JSONObject(text.toString("UTF-8"));
                    String tag = release.getString("tag_name");
                    JSONArray assets = release.getJSONArray("assets");
                    for (int i = 0; i < assets.length(); i++) {
                        JSONObject a = assets.getJSONObject(i);
                        if ("Lumen.apk".equals(a.optString("name")) && Versione.piuNuova(tag, current())) {
                            url = a.getString("browser_download_url");
                            out.put("version", tag.replace("v", "")).put("notes", release.optString("body"));
                        }
                    }
                } catch (Exception e) {
                    try { out.put("error", true); } catch (Exception ignored) { }
                }
                activity.js("window.updateInfo && updateInfo(" + out + ")");
            }
        }.start();
    }

    void install() {
        if (url == null || busy) return;
        if (!allowed()) {
            say("permesso");
            Intent i = new Intent("android.settings.MANAGE_UNKNOWN_APP_SOURCES", Uri.parse("package:" + activity.getPackageName()));
            try {
                activity.startActivity(i);
            } catch (Exception e) {      // alcune TV non hanno la schermata dedicata
                try { activity.startActivity(new Intent(android.provider.Settings.ACTION_SECURITY_SETTINGS)); } catch (Exception ignored) { }
            }
            return;
        }
        busy = true;
        say("scarico");
        new Thread() {
            @Override public void run() {
                File apk = new File(activity.getCacheDir(), "aggiornamento.apk");
                try {
                    HttpURLConnection c = open(url);
                    if (c.getResponseCode() != 200) throw new IOException("download " + c.getResponseCode());
                    try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(apk)) { copy(in, out); }
                    PackageInfo found = activity.getPackageManager().getPackageArchiveInfo(apk.getPath(), 0);
                    if (found == null || !activity.getPackageName().equals(found.packageName)) throw new IOException("file non valido");
                    say("installo");
                    commit(apk);
                } catch (Exception e) {
                    say("errore");
                } finally {
                    apk.delete();
                    busy = false;
                }
            }
        }.start();
    }

    private boolean allowed() {
        try {      // c'è da Android 8: l'SDK con cui si compila è più vecchio
            return (Boolean) android.content.pm.PackageManager.class.getMethod("canRequestPackageInstalls").invoke(activity.getPackageManager());
        } catch (Exception e) {
            return true;
        }
    }

    private void commit(File apk) throws Exception {
        PackageInstaller installer = activity.getPackageManager().getPackageInstaller();
        int id = installer.createSession(new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL));
        try (PackageInstaller.Session session = installer.openSession(id)) {
            try (InputStream in = new FileInputStream(apk); OutputStream out = session.openWrite("lumen", 0, apk.length())) {
                copy(in, out);
                session.fsync(out);
            }
            listen();
            int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? 0x02000000 /* FLAG_MUTABLE */ : 0);
            session.commit(PendingIntent.getBroadcast(activity, id, new Intent(DONE).setPackage(activity.getPackageName()), flags).getIntentSender());
        }
    }

    private synchronized void listen() throws Exception {
        if (listening) return;
        BroadcastReceiver receiver = new BroadcastReceiver() {
            @Override public void onReceive(Context context, Intent intent) {
                int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
                if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                    try {
                        Intent confirm = intent.getParcelableExtra(Intent.EXTRA_INTENT);
                        activity.startActivity(confirm);
                    } catch (Exception e) {
                        say("errore");
                    }
                } else if (status != PackageInstaller.STATUS_SUCCESS) {
                    say(status == PackageInstaller.STATUS_FAILURE_ABORTED ? "annullato" : "errore");
                }
            }
        };
        IntentFilter filter = new IntentFilter(DONE);
        if (Build.VERSION.SDK_INT >= 33)      // RECEIVER_NOT_EXPORTED: solo Lumen può mandare questo messaggio
            Context.class.getMethod("registerReceiver", BroadcastReceiver.class, IntentFilter.class, int.class)
                    .invoke(activity.getApplicationContext(), receiver, filter, 4);
        else activity.getApplicationContext().registerReceiver(receiver, filter);
        listening = true;
    }

    private void say(String state) {
        activity.js("window.updateState && updateState('" + state + "')");
    }

    private static HttpURLConnection open(String address) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(address).openConnection();
        c.setConnectTimeout(10000);
        c.setReadTimeout(20000);
        c.setRequestProperty("User-Agent", "Lumen");
        return c;
    }

    private static void copy(InputStream in, OutputStream out) throws IOException {
        byte[] b = new byte[16384];
        for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n);
    }
}
