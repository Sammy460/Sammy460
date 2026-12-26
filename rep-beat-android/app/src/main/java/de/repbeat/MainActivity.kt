package de.repbeat

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Bundle
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import java.io.ByteArrayInputStream
import java.io.IOException

/** Zeigt die eingepackte Web-App unter einer sicheren Adresse, damit Kamera und Speicher funktionieren. */
class MainActivity : Activity() {
    private lateinit var web: WebView
    private var files: ValueCallback<Array<Uri>>? = null
    private var camera: PermissionRequest? = null
    private var export: String? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        web = WebView(this)
        web.setBackgroundColor(0xFF070C1B.toInt())
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = false
            allowContentAccess = false
        }
        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                if (request.url.host == HOST) asset(request.url.path.orEmpty()) else null

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (request.url.host == HOST) return false
                try {
                    startActivity(Intent(Intent.ACTION_VIEW, request.url))
                } catch (_: ActivityNotFoundException) {
                }
                return true
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest) = runOnUiThread {
                val video = PermissionRequest.RESOURCE_VIDEO_CAPTURE in request.resources
                if (request.origin.host != HOST || !video) {
                    request.deny()
                } else if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                    request.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE))
                } else {
                    camera = request
                    requestPermissions(arrayOf(Manifest.permission.CAMERA), 1)
                }
            }

            override fun onShowFileChooser(
                view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams
            ): Boolean {
                files?.onReceiveValue(null)
                files = callback
                val pick = Intent(Intent.ACTION_GET_CONTENT).setType(if (params.acceptTypes.any { "json" in it }) "*/*" else "audio/*")
                    .addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
                return try {
                    startActivityForResult(pick, 2)
                    true
                } catch (_: ActivityNotFoundException) {
                    files = null
                    false
                }
            }
        }
        web.addJavascriptInterface(this, "RepBeatApp")
        setContentView(web)
        web.loadUrl("https://$HOST/index.html")
    }

    /** Song-Pack speichern: Der Nutzer wählt den Ort selbst. */
    @JavascriptInterface
    fun save(name: String, text: String) = runOnUiThread {
        export = text
        try {
            startActivityForResult(
                Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("application/json").putExtra(Intent.EXTRA_TITLE, name), 3
            )
        } catch (_: ActivityNotFoundException) {
            export = null
        }
    }

    private fun asset(path: String): WebResourceResponse {
        val name = path.trimStart('/').ifEmpty { "index.html" }
        val type = when (name.substringAfterLast('.')) {
            "html" -> "text/html"
            "js", "mjs" -> "text/javascript"
            "wasm" -> "application/wasm"
            "png" -> "image/png"
            "webmanifest" -> "application/manifest+json"
            else -> "application/octet-stream"
        }
        return try {
            WebResourceResponse(type, if (type.startsWith("text")) "utf-8" else null, assets.open(name))
        } catch (_: IOException) {
            WebResourceResponse("text/plain", "utf-8", 404, "Not Found", emptyMap(), ByteArrayInputStream(ByteArray(0)))
        }
    }

    override fun onRequestPermissionsResult(code: Int, names: Array<out String>, results: IntArray) {
        val request = camera ?: return
        camera = null
        if (results.firstOrNull() == PackageManager.PERMISSION_GRANTED) {
            request.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE))
        } else {
            request.deny()
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(code: Int, result: Int, data: Intent?) {
        if (code == 3) {
            val text = export
            val target = data?.data
            export = null
            if (result == RESULT_OK && text != null && target != null) {
                try {
                    contentResolver.openOutputStream(target)?.use { it.write(text.toByteArray()) }
                } catch (_: IOException) {
                    Toast.makeText(this, "Speichern ging nicht", Toast.LENGTH_LONG).show()
                }
            }
            return
        }
        if (code != 2) return
        val clip = data?.clipData
        val uris = when {
            result != RESULT_OK || data == null -> null
            clip != null -> Array(clip.itemCount) { clip.getItemAt(it).uri }
            else -> data.data?.let { arrayOf(it) }
        }
        files?.onReceiveValue(uris)
        files = null
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        web.evaluateJavascript("self.repBack?.()") { if (it != "true") finish() }
    }

    // Nicht in onPause: Die Kamera-Abfrage pausiert die App und würde sonst die Runde abbrechen
    override fun onStop() {
        super.onStop()
        web.evaluateJavascript("self.repBack?.(1)", null)
    }

    override fun onDestroy() {
        web.destroy()
        super.onDestroy()
    }

    private companion object {
        const val HOST = "appassets.androidplatform.net"
    }
}
