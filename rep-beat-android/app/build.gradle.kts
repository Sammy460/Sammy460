plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "de.repbeat"
    compileSdk = 34

    defaultConfig {
        applicationId = "de.repbeat"
        minSdk = 26
        targetSdk = 34
        versionCode = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
        versionName = "1.$versionCode"
    }

    // Die Web-App liegt im Nachbarordner und wird unverändert eingepackt
    sourceSets["main"].assets.srcDir("../../rep-beat")

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}
