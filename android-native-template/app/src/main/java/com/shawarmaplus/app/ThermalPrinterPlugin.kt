package com.shawarmaplus.app

import android.util.Base64
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.net.InetSocketAddress
import java.net.Socket
import java.util.concurrent.Executors

/** Raw ESC/POS TCP bridge for LAN thermal printers. */
@CapacitorPlugin(name = "ThermalPrinter")
class ThermalPrinterPlugin : Plugin() {
    private val executor = Executors.newCachedThreadPool()

    @PluginMethod
    fun testConnection(call: PluginCall) {
        val ip = call.getString("ip")?.trim()
        val port = call.getInt("port", 9100)
        val timeoutMs = call.getInt("timeoutMs", 4000).coerceIn(500, 15000)
        if (ip.isNullOrBlank() || port !in 1..65535) {
            call.reject("عنوان IP أو المنفذ غير صالح")
            return
        }
        executor.execute {
            try {
                Socket().use { socket ->
                    socket.connect(InetSocketAddress(ip, port), timeoutMs)
                }
                call.resolve(JSObject().put("ok", true))
            } catch (e: Exception) {
                call.resolve(JSObject().put("ok", false).put("error", readableError(e)))
            }
        }
    }

    @PluginMethod
    fun printRaw(call: PluginCall) {
        val ip = call.getString("ip")?.trim()
        val port = call.getInt("port", 9100)
        val encoded = call.getString("dataBase64")
        if (ip.isNullOrBlank() || port !in 1..65535 || encoded.isNullOrBlank()) {
            call.reject("بيانات الطباعة غير مكتملة")
            return
        }
        executor.execute {
            try {
                val bytes = Base64.decode(encoded, Base64.DEFAULT)
                if (bytes.isEmpty() || bytes.size > 8 * 1024 * 1024) {
                    throw IllegalArgumentException("حجم بيانات الطباعة غير صالح")
                }
                Socket().use { socket ->
                    socket.tcpNoDelay = true
                    socket.connect(InetSocketAddress(ip, port), 5000)
                    socket.soTimeout = 5000
                    socket.getOutputStream().use { output ->
                        output.write(bytes)
                        output.flush()
                    }
                }
                call.resolve(JSObject().put("ok", true))
            } catch (e: Exception) {
                call.resolve(JSObject().put("ok", false).put("error", readableError(e)))
            }
        }
    }

    @PluginMethod
    fun discover(call: PluginCall) {
        // Discovery is intentionally not guessed from a browser subnet. The printer
        // can always be configured reliably by entering its printed LAN IP manually.
        call.resolve(JSObject().put("printers", JSArray()))
    }

    private fun readableError(error: Exception): String = when (error) {
        is java.net.ConnectException -> "تعذر الاتصال بالطابعة. تحقق من IP والمنفذ 9100 واتصالها بالراوتر."
        is java.net.SocketTimeoutException -> "انتهت مهلة الاتصال بالطابعة."
        is java.net.UnknownHostException -> "تعذر العثور على عنوان الطابعة."
        else -> error.localizedMessage ?: "حدث خطأ أثناء الاتصال بالطابعة."
    }
}
