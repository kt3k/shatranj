// gawa's own Android build uses AGP 8.7.3; 8.10 is the first with
// official support for compileSdk 36 (Google Play's target from 2026-08-31).
plugins {
    id("com.android.application") version "8.10.1" apply false
    id("com.android.library") version "8.10.1" apply false
    id("org.jetbrains.kotlin.android") version "2.1.0" apply false
    id("org.jetbrains.kotlin.plugin.serialization") version "2.1.0" apply false
}
