// SPDX-License-Identifier: GPL-3.0-or-later
// Civilization of the Nile — Android shell.
//
// The whole game is a web bundle (HTML, CSS and JavaScript built from the TypeScript sources
// in the repository) packaged inside the APK. This activity hosts it in a WebView and gives
// it the few things a web page cannot do on its own: an immersive window, the back button,
// haptics, and saving or opening files through the system file picker.
//
// The app requests no permissions and never talks to the network.
package io.github.anindastudio.civilizationofthenile

import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.util.Log
import android.view.HapticFeedbackConstants
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.ConsoleMessage
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.net.toUri
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader
import java.io.ByteArrayInputStream
import kotlin.math.ceil
import kotlin.math.max

class MainActivity : ComponentActivity() {

    private lateinit var container: FrameLayout
    private var webView: WebView? = null
    private val mainHandler = Handler(Looper.getMainLooper())

    /** Text waiting to be written once the user has picked a destination file. */
    private var pendingExport: String? = null

    /** Safe-area insets in CSS pixels, as JSON, kept so a reloaded page can ask for them. */
    @Volatile
    private var insetsJson: String = """{"top":0,"right":0,"bottom":0,"left":0}"""

    private var rendererCrashes = 0

    private val isDebuggable: Boolean by lazy {
        (applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE) != 0
    }

    private val assetLoader: WebViewAssetLoader by lazy {
        WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()
    }

    private val exportLauncher =
        registerForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri ->
            val text = pendingExport
            pendingExport = null
            var ok = false
            if (uri != null && text != null) {
                ok = try {
                    contentResolver.openOutputStream(uri, "wt")?.use { it.write(text.toByteArray(Charsets.UTF_8)) }
                    true
                } catch (e: Exception) {
                    Log.w(TAG, "export failed", e)
                    Toast.makeText(this, R.string.export_failed, Toast.LENGTH_LONG).show()
                    false
                }
            }
            callGame("onExportResult", if (ok) "true" else "false")
        }

    private val importLauncher =
        registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
            if (uri == null) {
                callGame("onImportResult", "null")
                return@registerForActivityResult
            }
            try {
                val bytes = contentResolver.openInputStream(uri)?.use { input ->
                    // Saved games are small; refuse anything implausibly large.
                    val buffer = java.io.ByteArrayOutputStream()
                    val chunk = ByteArray(64 * 1024)
                    var total = 0
                    while (true) {
                        val n = input.read(chunk)
                        if (n < 0) break
                        total += n
                        if (total > MAX_IMPORT_BYTES) throw IllegalStateException("file too large")
                        buffer.write(chunk, 0, n)
                    }
                    buffer.toByteArray()
                } ?: throw IllegalStateException("no stream")
                val b64 = Base64.encodeToString(bytes, Base64.NO_WRAP)
                // Base64 only contains characters that are safe inside a JS string literal.
                callGame("onImportResult", "\"$b64\"")
            } catch (e: Exception) {
                Log.w(TAG, "import failed", e)
                Toast.makeText(this, R.string.import_failed, Toast.LENGTH_LONG).show()
                callGame("onImportResult", "null")
            }
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            window.attributes = window.attributes.apply {
                layoutInDisplayCutoutMode =
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                        WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                    } else {
                        WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
                    }
            }
        }

        container = FrameLayout(this).apply { setBackgroundColor(BACKGROUND) }
        setContentView(
            container,
            ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT),
        )

        ViewCompat.setOnApplyWindowInsetsListener(container) { _, insets ->
            val safe = insets.getInsets(
                WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.systemBars(),
            )
            val density = resources.displayMetrics.density
            fun css(px: Int) = ceil(max(0, px) / density).toInt()
            insetsJson =
                """{"top":${css(safe.top)},"right":${css(safe.right)},"bottom":${css(safe.bottom)},"left":${css(safe.left)}}"""
            callGame("setInsets", insetsJson)
            insets
        }

        WebView.setWebContentsDebuggingEnabled(isDebuggable)
        createWebView()

        onBackPressedDispatcher.addCallback(
            this,
            object : OnBackPressedCallback(true) {
                override fun handleOnBackPressed() {
                    val view = webView
                    if (view == null) {
                        moveTaskToBack(true)
                        return
                    }
                    // Let the game close a panel or open its menu; if it does not handle the
                    // press, behave like the Home button so no progress is lost.
                    view.evaluateJavascript(
                        "(function(){try{return !!(window.__nile&&window.__nile.onBack&&window.__nile.onBack());}catch(e){return false;}})()",
                    ) { result ->
                        if (result != "true") moveTaskToBack(true)
                    }
                }
            },
        )
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) hideSystemBars()
    }

    override fun onResume() {
        super.onResume()
        mainHandler.removeCallbacks(pauseTimersRunnable)
        webView?.let {
            it.resumeTimers()
            it.onResume()
        }
        hideSystemBars()
        callGame("onResume", "")
    }

    override fun onPause() {
        // Ask the game to save and to silence audio, then let the WebView go quiet. Timers are
        // paused a moment later so the save has time to finish.
        callGame("onPause", "")
        webView?.onPause()
        mainHandler.postDelayed(pauseTimersRunnable, 1500)
        super.onPause()
    }

    override fun onDestroy() {
        mainHandler.removeCallbacks(pauseTimersRunnable)
        destroyWebView()
        super.onDestroy()
    }

    private val pauseTimersRunnable = Runnable { webView?.pauseTimers() }

    private fun hideSystemBars() {
        val controller = WindowCompat.getInsetsController(window, window.decorView)
        controller.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        controller.hide(WindowInsetsCompat.Type.systemBars())
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun createWebView() {
        val view = WebView(this)
        view.setBackgroundColor(BACKGROUND)
        view.overScrollMode = WebView.OVER_SCROLL_NEVER
        view.isVerticalScrollBarEnabled = false
        view.isHorizontalScrollBarEnabled = false
        view.isHapticFeedbackEnabled = true
        view.isLongClickable = false
        view.setOnLongClickListener { true } // no text-selection or context menus over the game

        view.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = false
            allowContentAccess = false
            setSupportZoom(false)
            builtInZoomControls = false
            displayZoomControls = false
            textZoom = 100
            setGeolocationEnabled(false)
            safeBrowsingEnabled = false
        }

        view.addJavascriptInterface(Bridge(), "NileNative")

        view.webChromeClient = object : WebChromeClient() {
            override fun onConsoleMessage(message: ConsoleMessage): Boolean {
                val line = "${message.message()} (${message.sourceId()?.substringAfterLast('/')}:${message.lineNumber()})"
                when (message.messageLevel()) {
                    ConsoleMessage.MessageLevel.ERROR -> Log.e(JS_TAG, line)
                    ConsoleMessage.MessageLevel.WARNING -> Log.w(JS_TAG, line)
                    else -> Log.i(JS_TAG, line)
                }
                return true
            }
        }

        view.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                val url = request.url
                if (url.host == APP_HOST) {
                    return assetLoader.shouldInterceptRequest(url)
                        ?: WebResourceResponse("text/plain", "utf-8", 404, "Not Found", emptyMap(), ByteArrayInputStream(ByteArray(0)))
                }
                // The game is offline by design: refuse everything that is not a bundled asset.
                return WebResourceResponse("text/plain", "utf-8", 403, "Blocked", emptyMap(), ByteArrayInputStream(ByteArray(0)))
            }

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val url = request.url
                if (url.host == APP_HOST) return false
                openExternal(url.toString())
                return true
            }

            override fun onPageFinished(view: WebView, url: String) {
                callGame("setInsets", insetsJson)
            }

            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                // The renderer was killed (usually low memory). The game saves continuously, so
                // rebuild the WebView and carry on rather than crash the app.
                Log.w(TAG, "WebView renderer gone (crashed=${detail.didCrash()})")
                rendererCrashes++
                destroyWebView()
                if (rendererCrashes <= MAX_RENDERER_RESTARTS) createWebView() else finish()
                return true
            }
        }

        container.addView(
            view,
            FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT),
        )
        webView = view
        view.loadUrl(startUrl())
    }

    private fun startUrl(): String {
        // Test builds may pass arguments to the game (for example "selftest=1"); release
        // builds ignore them.
        val args = if (isDebuggable) intent?.getStringExtra(EXTRA_ARGS) else null
        val safeArgs = args?.takeIf { it.matches(Regex("[A-Za-z0-9_=&.,-]{1,200}")) }
        return if (safeArgs != null) "$START_URL?$safeArgs" else START_URL
    }

    private fun destroyWebView() {
        webView?.let { view ->
            container.removeView(view)
            view.removeJavascriptInterface("NileNative")
            view.stopLoading()
            view.destroy()
        }
        webView = null
    }

    /** Calls `window.__nile.<name>(<jsonArg>)` if the game has registered that hook. */
    private fun callGame(name: String, jsonArg: String) {
        val view = webView ?: return
        val script = "(function(){try{var n=window.__nile;if(n&&typeof n.$name==='function'){n.$name($jsonArg);}}catch(e){console.error('native->game $name failed: '+e);}})()"
        if (Looper.myLooper() == Looper.getMainLooper()) {
            view.evaluateJavascript(script, null)
        } else {
            mainHandler.post { webView?.evaluateJavascript(script, null) }
        }
    }

    private fun openExternal(url: String) {
        val uri = url.toUri()
        if (uri.scheme != "https") return
        try {
            startActivity(Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE))
        } catch (e: ActivityNotFoundException) {
            Toast.makeText(this, R.string.no_browser, Toast.LENGTH_SHORT).show()
        }
    }

    /** Methods callable from the game as `NileNative.<method>(...)`. All run off the UI thread. */
    private inner class Bridge {

        @JavascriptInterface
        fun platform(): String = "android"

        @JavascriptInterface
        fun appVersion(): String = try {
            packageManager.getPackageInfo(packageName, 0).versionName ?: ""
        } catch (e: Exception) {
            ""
        }

        @JavascriptInterface
        fun insets(): String = insetsJson

        /** kind: "tap", "tick", "confirm", "reject" or "heavy". */
        @JavascriptInterface
        fun haptic(kind: String) {
            val constant = when (kind) {
                "tick" -> HapticFeedbackConstants.CLOCK_TICK
                "confirm" ->
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) HapticFeedbackConstants.CONFIRM
                    else HapticFeedbackConstants.VIRTUAL_KEY
                "reject" ->
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) HapticFeedbackConstants.REJECT
                    else HapticFeedbackConstants.LONG_PRESS
                "heavy" -> HapticFeedbackConstants.LONG_PRESS
                else -> HapticFeedbackConstants.VIRTUAL_KEY
            }
            mainHandler.post { webView?.performHapticFeedback(constant) }
        }

        @JavascriptInterface
        fun keepScreenOn(on: Boolean) {
            mainHandler.post {
                if (on) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            }
        }

        /** Opens the system "save as" dialog and writes [text] to the chosen file. */
        @JavascriptInterface
        fun exportFile(suggestedName: String, text: String) {
            val name = suggestedName.replace(Regex("[^A-Za-z0-9._ -]"), "_").take(80).ifBlank { "nile-save.json" }
            mainHandler.post {
                pendingExport = text
                try {
                    exportLauncher.launch(name)
                } catch (e: ActivityNotFoundException) {
                    pendingExport = null
                    callGame("onExportResult", "false")
                }
            }
        }

        /** Opens the system file picker; the result arrives in `window.__nile.onImportResult`. */
        @JavascriptInterface
        fun importFile() {
            mainHandler.post {
                try {
                    importLauncher.launch(arrayOf("application/json", "text/plain", "application/octet-stream", "*/*"))
                } catch (e: ActivityNotFoundException) {
                    callGame("onImportResult", "null")
                }
            }
        }

        @JavascriptInterface
        fun openExternal(url: String) {
            mainHandler.post { this@MainActivity.openExternal(url) }
        }

        /** Leaves the game the way the Home button does; nothing is lost. */
        @JavascriptInterface
        fun exit() {
            mainHandler.post { moveTaskToBack(true) }
        }
    }

    private companion object {
        const val TAG = "Nile"
        const val JS_TAG = "NileJS"
        const val APP_HOST = "appassets.androidplatform.net"
        const val START_URL = "https://appassets.androidplatform.net/assets/www/index.html"
        const val EXTRA_ARGS = "nile_args"
        const val MAX_IMPORT_BYTES = 16 * 1024 * 1024
        const val MAX_RENDERER_RESTARTS = 3
        val BACKGROUND: Int = Color.rgb(0x0F, 0x22, 0x33)
    }
}
