package it.lumen.tv;

import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URLDecoder;
import java.security.SecureRandom;
import java.util.Collections;

/**
 * Per non scrivere le chiavi col telecomando: finché il pannello è aperto, il telefono (stessa rete Wi-Fi)
 * apre una piccola pagina sulla TV e le incolla. Serve il codice mostrato sullo schermo; si chiude dopo
 * l'invio, dopo 5 codici sbagliati o dopo 10 minuti.
 */
final class Pairing implements Runnable {
    private static final int PORT = 8766;
    private final MainActivity activity;
    private final ServerSocket server;
    private final String code = String.valueOf(100000 + new SecureRandom().nextInt(900000));
    private final long until = System.currentTimeMillis() + 10 * 60000;
    private int wrong;

    Pairing(MainActivity a) throws IOException {
        activity = a;
        server = new ServerSocket(PORT);
        server.setSoTimeout(10 * 60000);
        new Thread(this, "pairing").start();
    }

    /** Indirizzo e codice per la TV, in JSON; vuoto se non c'è rete. */
    String describe() throws IOException {
        for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces()))
            for (InetAddress a : Collections.list(n.getInetAddresses()))
                if (a instanceof Inet4Address && a.isSiteLocalAddress())
                    return "{\"url\":\"http://" + a.getHostAddress() + ":" + PORT + "/\",\"code\":\"" + code + "\"}";
        return "";
    }

    void close() {
        try { server.close(); } catch (IOException ignored) { }
    }

    @Override
    public void run() {
        while (!server.isClosed() && System.currentTimeMillis() < until) {
            try (Socket s = server.accept()) {
                s.setSoTimeout(5000);
                serve(s);
            } catch (Exception e) {
                if (server.isClosed()) return;
            }
        }
        close();
    }

    private static String line(InputStream in) throws IOException {
        StringBuilder b = new StringBuilder();
        for (int c; (c = in.read()) != -1 && c != '\n' && b.length() < 2000; ) if (c != '\r') b.append((char) c);
        return b.toString();
    }

    private void serve(Socket s) throws Exception {
        InputStream in = new BufferedInputStream(s.getInputStream());
        String first = line(in);
        boolean post = first.startsWith("POST ");
        // il QR porta il codice nell'indirizzo, così il telefono lo trova già scritto
        String given = first.matches("GET /\\?c=\\d{6} .*") ? first.substring(8, 14) : "";
        int length = 0;
        for (String h; !(h = line(in)).isEmpty(); )
            if (h.toLowerCase().startsWith("content-length:")) length = Integer.parseInt(h.substring(15).trim());
        String message = "", state = "", sent = "";
        boolean done = false;
        if (post && length > 0 && length < 300000) {      // c'è posto per la foto del profilo
            byte[] body = new byte[length];
            for (int n = 0; n < length; ) {
                int r = in.read(body, n, length - n);
                if (r < 0) return;
                n += r;
            }
            JSONObject form = new JSONObject();
            for (String pair : new String(body, "UTF-8").split("&")) {
                String[] kv = pair.split("=", 2);
                if (kv.length == 2) form.put(kv[0], URLDecoder.decode(kv[1], "UTF-8").trim());
            }
            if (code.equals(form.optString("code"))) {
                form.remove("code");
                activity.js("window.paired && paired(" + form.toString() + ")");
                message = "Fatto. Guarda la TV.";
                state = "ok";
                sent = "sent";
                done = true;
            } else {
                message = "Codice sbagliato: controllalo sulla TV.";
                done = ++wrong >= 5;
            }
        }
        String page = template().replace("{{body}}", sent).replace("{{state}}", state)
                .replace("{{msg}}", message).replace("{{code}}", given);
        byte[] out = page.getBytes("UTF-8");
        OutputStream o = s.getOutputStream();
        o.write(("HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\nContent-Length: "
                + out.length + "\r\nConnection: close\r\n\r\n").getBytes("UTF-8"));
        o.write(out);
        o.flush();
        if (done) close();
    }

    /** La pagina per il telefono sta in assets/phone.html. */
    private String template() throws IOException {
        try (InputStream in = activity.getAssets().open("phone.html")) {
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] chunk = new byte[8192];
            for (int n; (n = in.read(chunk)) > 0; ) b.write(chunk, 0, n);
            return b.toString("UTF-8");
        }
    }
}
