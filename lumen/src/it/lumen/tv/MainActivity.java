package it.lumen.tv;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.graphics.Color;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.view.inputmethod.InputMethodManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashMap;
import java.util.Map;

/** La home: una WebView a schermo intero con l'interfaccia, più un ponte verso Android. */
public class MainActivity extends Activity {
    private static final String HOST = "lumen.local";
    private WebView web;
    private Bridge bridge;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        // nella build di debug la pagina si ispeziona da chrome://inspect sul computer
        WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0);
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setTextZoom(100);
        bridge = new Bridge(this);
        web.addJavascriptInterface(bridge, "Native");
        web.setWebViewClient(new Client());
        setContentView(web);
        web.loadUrl("https://" + HOST + "/index.html");
        web.requestFocus();
    }

    /** La pagina e i file locali arrivano dall'APK; /fd/ e /mdb/ inoltrano a football-data.org e MDBList, senza i blocchi del browser. */
    private class Client extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView v, String url) {
            return !url.startsWith("https://" + HOST + "/");      // nessuna altra pagina nella home
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            String host = r.getUrl().getHost();
            // gli stemmi delle squadre restano salvati sulla TV: compaiono subito e anche se il servizio non risponde
            if (host != null && "GET".equals(r.getMethod()) && (host.equals("crests.football-data.org")
                    || host.endsWith("thesportsdb.com") && String.valueOf(r.getUrl().getPath()).contains("/images/")))
                return crest(r.getUrl().toString());
            if (!HOST.equals(host)) return null;
            String path = r.getUrl().getPath();
            if (path.startsWith("/fd/matches"))
                return forward(r, "https://api.football-data.org/v4/matches?" + r.getUrl().getEncodedQuery());
            if (path.matches("/mdb/(movie|show)/\\d+"))
                return forward(r, "https://api.mdblist.com/tmdb/" + path.substring(5) + "?" + r.getUrl().getEncodedQuery());
            String name = path.substring(1);
            String type = name.endsWith(".svg") ? "image/svg+xml" : name.endsWith(".html") ? "text/html" : name.endsWith(".js") ? "application/javascript"
                    : name.endsWith(".png") ? "image/png" : name.endsWith(".webp") ? "image/webp" : "image/jpeg";
            try {
                return new WebResourceResponse(type, "utf-8", getAssets().open(name));
            } catch (IOException e) {
                return reply(404, new ByteArrayInputStream(new byte[0]));
            }
        }

        /** Dalla cache su disco, scaricando la prima volta. Se qualcosa va storto ci prova la WebView. */
        private WebResourceResponse crest(String address) {
            try {
                File dir = new File(getCacheDir(), "stemmi2");
                dir.mkdirs();
                File file = new File(dir, Integer.toHexString(address.hashCode()) + "-" + address.length());
                if (file.length() == 0) {
                    HttpURLConnection c = (HttpURLConnection) new URL(address).openConnection();
                    c.setConnectTimeout(6000);
                    c.setReadTimeout(8000);
                    if (c.getResponseCode() != 200 || !String.valueOf(c.getContentType()).startsWith("image/")) return null;
                    File part = File.createTempFile("stemma", null, dir);
                    try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(part)) {
                        byte[] b = new byte[8192];
                        for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n);
                    }
                    if (!part.renameTo(file)) return null;
                }
                String path = address.toLowerCase();
                String type = path.contains(".svg") ? "image/svg+xml" : path.contains(".jpg") ? "image/jpeg" : "image/png";
                return new WebResourceResponse(type, null, new FileInputStream(file));
            } catch (Exception e) {      // uno stemma non deve mai chiudere l'app
                return null;
            }
        }

        private WebResourceResponse forward(WebResourceRequest r, String address) {
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(address).openConnection();
                c.setConnectTimeout(10000);
                c.setReadTimeout(10000);
                for (Map.Entry<String, String> h : r.getRequestHeaders().entrySet())
                    if (h.getKey().equalsIgnoreCase("X-Auth-Token")) c.setRequestProperty("X-Auth-Token", h.getValue());
                int code = c.getResponseCode();
                InputStream body = code < 400 ? c.getInputStream() : c.getErrorStream();
                return reply(code, body != null ? body : new ByteArrayInputStream(new byte[0]));
            } catch (IOException e) {
                return reply(502, new ByteArrayInputStream(new byte[0]));
            }
        }

        private WebResourceResponse reply(int code, InputStream body) {
            return new WebResourceResponse("application/json", "utf-8", code, code < 400 ? "OK" : "Error",
                    new HashMap<String, String>(), body);
        }
    }

    void js(final String code) {
        runOnUiThread(new Runnable() {
            @Override public void run() { web.evaluateJavascript(code, null); }
        });
    }

    void keyboard() {
        runOnUiThread(new Runnable() {
            @Override public void run() {
                InputMethodManager m = (InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
                m.showSoftInput(web, 0);
            }
        });
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {      // tasto Sorgenti del telecomando, se la TV lo lascia arrivare
        if (e.getKeyCode() == KeyEvent.KEYCODE_TV_INPUT) {
            if (e.getAction() == KeyEvent.ACTION_UP) js("window.sources && sources()");
            return true;
        }
        return super.dispatchKeyEvent(e);
    }

    @Override
    public void onBackPressed() {      // è la home: Indietro chiude un pannello, non l'app
        js("window.tvBack && tvBack()");
    }

    @Override
    protected void onNewIntent(Intent i) {      // tasto Home mentre siamo già sulla home
        super.onNewIntent(i);
        if (Intent.ACTION_MAIN.equals(i.getAction())) js("window.goHome && goHome(" + away + ")");
    }

    private boolean away;      // vero quando un'altra app copre Lumen

    @Override
    protected void onStop() {
        away = true;
        super.onStop();
    }

    @Override
    protected void onResume() {
        super.onResume();
        away = false;
        web.getRootView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        web.onResume();
        js("window.resumed && resumed()");
    }

    @Override
    protected void onPause() {
        bridge.stopPairing();
        web.onPause();
        super.onPause();
    }
}
