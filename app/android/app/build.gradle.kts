plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.serialization")
}

android {
    namespace = "io.github.kt3k.shatranj"
    compileSdk = 36

    defaultConfig {
        applicationId = "io.github.kt3k.shatranj"
        minSdk = 24
        // Google Play requires API 36 for new apps and updates (from 2026-08-31).
        targetSdk = 36
        // Release builds pass -PversionCode=<n> -PversionName=<x.y> (see
        // .github/workflows/android-release.yml); every Play upload needs a
        // higher versionCode than the last.
        versionCode = (findProperty("versionCode") as String?)?.toInt() ?: 1
        versionName = (findProperty("versionName") as String?) ?: "1.0"
    }

    // The Play upload key. Google re-signs what reaches users (Play App
    // Signing); this key only proves an upload is ours. Read from the
    // environment so it never lives in the repository; without it the
    // release build is left unsigned.
    val keystore = System.getenv("ANDROID_KEYSTORE_FILE")
    signingConfigs {
        if (keystore != null) {
            create("upload") {
                storeFile = file(keystore)
                storePassword = System.getenv("ANDROID_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("ANDROID_KEY_ALIAS")
                keyPassword = System.getenv("ANDROID_KEY_PASSWORD")
            }
        }
    }

    buildFeatures {
        buildConfig = true
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            if (keystore != null) signingConfig = signingConfigs.getByName("upload")
        }
    }

    // The web build, copied to assets/www (see copyWebBuild).
    sourceSets["main"].assets.srcDir(layout.buildDirectory.dir("generated/web"))

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

kotlin {
    jvmToolchain(17)
}

// ../../dist → assets/www. Run `deno task build` at the repository root first.
val webBuild = rootDir.resolve("../../dist")
val copyWebBuild by tasks.registering(Copy::class) {
    doFirst {
        check(webBuild.resolve("index.html").exists()) {
            "No web build at $webBuild: run `deno task build` at the repository root first."
        }
    }
    from(webBuild)
    into(layout.buildDirectory.dir("generated/web/www"))
}
tasks.named("preBuild") { dependsOn(copyWebBuild) }

dependencies {
    implementation(project(":gawa"))
    implementation("androidx.activity:activity-ktx:1.9.3")
}
