plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "cz.cosorirecepty.kucharka"
    compileSdk = 35

    defaultConfig {
        applicationId = "cz.cosorirecepty.kucharka"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"
    }

    signingConfigs {
        // Pro snadnou instalaci na vlastní telefon/tablet i v GitHub Actions podepisujeme release standardním debug klíčem,
        // pokud uživatel nedodá vlastní keystore.
        getByName("debug")
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            isShrinkResources = false
            signingConfig = signingConfigs.getByName("debug")
        }
        debug {
            applicationIdSuffix = ""
        }
    }

    sourceSets {
        getByName("main") {
            // Přibalí přímo celou webovou aplikaci ../../app (včetně recipes_cs.json a WebP fotek) do APK!
            assets.srcDirs("src/main/assets", "../../app")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
}
