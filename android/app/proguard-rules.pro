# Keep the JavaScript bridge: its methods are called by name from the web layer.
-keepclassmembers class io.github.anindastudio.civilizationofthenile.MainActivity$Bridge {
    @android.webkit.JavascriptInterface <methods>;
}
-keepattributes JavascriptInterface
