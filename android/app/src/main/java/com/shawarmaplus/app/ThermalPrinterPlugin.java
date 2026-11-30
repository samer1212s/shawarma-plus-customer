package com.shawarmaplus.app;

import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Raw ESC/POS TCP bridge for LAN thermal printers. */
@CapacitorPlugin(name = "ThermalPrinter")
public class ThermalPrinterPlugin extends Plugin {
    private final ExecutorService executor = Executors.newCachedThreadPool();

    @PluginMethod
    public void testConnection(PluginCall call) {
        final String ip = call.getString("ip");
        final int port = call.getInt("port", 9100);
        final int timeoutMs = Math.max(500, Math.min(15000, call.getInt("timeoutMs", 4000)));
        if (ip == null || ip.trim().isEmpty() || port < 1 || port > 65535) {
            call.reject("عنوان IP أو المنفذ غير صالح");
            return;
        }
        executor.execute(() -> {
            try (Socket socket = new Socket()) {
                socket.connect(new InetSocketAddress(ip.trim(), port), timeoutMs);
                call.resolve(new JSObject().put("ok", true));
            } catch (Exception e) {
                call.resolve(new JSObject().put("ok", false).put("error", readableError(e)));
            }
        });
    }

    @PluginMethod
    public void printRaw(PluginCall call) {
        final String ip = call.getString("ip");
        final int port = call.getInt("port", 9100);
        final String encoded = call.getString("dataBase64");
        if (ip == null || ip.trim().isEmpty() || port < 1 || port > 65535 || encoded == null || encoded.isEmpty()) {
            call.reject("بيانات الطباعة غير مكتملة");
            return;
        }
        executor.execute(() -> {
            try {
                byte[] bytes = Base64.decode(encoded, Base64.DEFAULT);
                if (bytes.length == 0 || bytes.length > 8 * 1024 * 1024) {
                    throw new IllegalArgumentException("حجم بيانات الطباعة غير صالح");
                }
                try (Socket socket = new Socket()) {
                    socket.setTcpNoDelay(true);
                    socket.setSoLinger(true, 2);
                    socket.connect(new InetSocketAddress(ip.trim(), port), 5000);
                    socket.setSoTimeout(5000);
                    java.io.OutputStream output = socket.getOutputStream();
                    output.write(bytes);
                    output.flush();
                    // Buzzer bytes are embedded in the ESC/POS job before the cut command.
                    output.flush();
                    socket.shutdownOutput();
                }
                call.resolve(new JSObject().put("ok", true).put("bytesSent", bytes.length).put("jobSent", true));
            } catch (Exception e) {
                call.resolve(new JSObject().put("ok", false).put("error", readableError(e)));
            }
        });
    }

    @PluginMethod
    public void discover(PluginCall call) {
        call.resolve(new JSObject().put("printers", new JSArray()));
    }

    private String readableError(Exception error) {
        if (error instanceof java.net.ConnectException)
            return "تعذر الاتصال بالطابعة. تحقق من IP والمنفذ 9100 واتصالها بالراوتر.";
        if (error instanceof java.net.SocketTimeoutException)
            return "انتهت مهلة الاتصال بالطابعة.";
        if (error instanceof java.net.UnknownHostException)
            return "تعذر العثور على عنوان الطابعة.";
        return error.getLocalizedMessage() != null ? error.getLocalizedMessage() : "حدث خطأ أثناء الاتصال بالطابعة.";
    }
}
