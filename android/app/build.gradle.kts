import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
}

// Version comes from the environment in CI (see .github/workflows) and falls back to
// development defaults for local builds.
val appVersionName: String = providers.environmentVariable("NILE_VERSION_NAME").orNull ?: "0.0.0-dev"
val appVersionCode: Int = providers.environmentVariable("NILE_VERSION_CODE").orNull?.toIntOrNull() ?: 1

// Optional release signing. Nothing secret lives in the repository: the keystore path and
// passwords are read from environment variables (GitHub Actions secrets) or from an
// untracked android/keystore.properties file. Without them, release builds are signed
// with the debug key so that CI can still produce an installable APK.
val keystoreProps = Properties().apply {
    val f = rootProject.file("keystore.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}
fun signingValue(name: String): String? =
    providers.environmentVariable(name).orNull ?: keystoreProps.getProperty(name)

val releaseStoreFile = signingValue("NILE_KEYSTORE_FILE")
val hasReleaseSigning = releaseStoreFile != null && file(releaseStoreFile).exists()

android {
    namespace = "io.github.anindastudio.civilizationofthenile"
    compileSdk = 37

    defaultConfig {
        applicationId = "io.github.anindastudio.civilizationofthenile"
        minSdk = 26
        targetSdk = 37
        versionCode = appVersionCode
        versionName = appVersionName
    }

    signingConfigs {
        if (hasReleaseSigning) {
            create("release") {
                storeFile = file(releaseStoreFile!!)
                storePassword = signingValue("NILE_KEYSTORE_PASSWORD")
                keyAlias = signingValue("NILE_KEY_ALIAS")
                keyPassword = signingValue("NILE_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        debug {
            applicationIdSuffix = ".debug"
            versionNameSuffix = "-debug"
        }
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = if (hasReleaseSigning) signingConfigs.getByName("release") else signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    packaging {
        resources {
            excludes += setOf("META-INF/*.kotlin_module", "META-INF/*.version", "kotlin/**", "DebugProbesKt.bin")
        }
    }

    dependenciesInfo {
        // Do not embed the Google-signed dependency metadata block (keeps the APK reproducible
        // and acceptable to F-Droid).
        includeInApk = false
        includeInBundle = false
    }

    lint {
        abortOnError = true
        warningsAsErrors = false
        checkReleaseBuilds = true
    }
}

dependencies {
    implementation(libs.androidx.activity)
    implementation(libs.androidx.core)
    implementation(libs.androidx.webkit)
}
