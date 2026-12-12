package com.applock

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONObject
import java.security.MessageDigest
import java.security.SecureRandom

data class AppLockConfig(
    val packageName: String,
    val enabled: Boolean,
    val customPinHash: String?,
    val customPinLength: Int,
    val theme: String
)

object AppLockSession {
    @Volatile
    var unlockedPackage: String? = null

    @Volatile
    var allowUninstallUntil: Long = 0L

    fun clear() {
        unlockedPackage = null
    }

    fun isUninstallAllowed(): Boolean = System.currentTimeMillis() < allowUninstallUntil
}

class AppLockStorage(context: Context) {

    private val prefs: SharedPreferences =
        context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun hasMasterPin(): Boolean = !prefs.getString(KEY_MASTER_PIN_HASH, null).isNullOrEmpty()

    fun getMasterPinLength(): Int = prefs.getInt(KEY_MASTER_PIN_LENGTH, 4)

    fun setMasterPin(pin: String) {
        val hash = hashPin(pin)
        prefs.edit()
            .putString(KEY_MASTER_PIN_HASH, hash)
            .putInt(KEY_MASTER_PIN_LENGTH, pin.length)
            .apply()
    }

    fun verifyMasterPin(pin: String): Boolean {
        val stored = prefs.getString(KEY_MASTER_PIN_HASH, null) ?: return false
        return verifyHash(pin, stored)
    }

    fun isMasterEnabled(): Boolean = prefs.getBoolean(KEY_MASTER_ENABLED, true)

    fun setMasterEnabled(enabled: Boolean) {
        prefs.edit().putBoolean(KEY_MASTER_ENABLED, enabled).apply()
        if (!enabled) {
            AppLockSession.clear()
        }
    }

    fun isProtectSettingsEnabled(): Boolean = prefs.getBoolean(KEY_PROTECT_SETTINGS, true)

    fun setProtectSettingsEnabled(enabled: Boolean) {
        prefs.edit().putBoolean(KEY_PROTECT_SETTINGS, enabled).apply()
    }

    fun clearAll() {
        prefs.edit().clear().apply()
        AppLockSession.clear()
        AppLockSession.allowUninstallUntil = 0L
    }

    fun getAllLockedConfigs(): Map<String, AppLockConfig> {
        val raw = prefs.getString(KEY_LOCKED_APPS, null) ?: return emptyMap()
        val result = mutableMapOf<String, AppLockConfig>()
        try {
            val json = JSONObject(raw)
            val keys = json.keys()
            while (keys.hasNext()) {
                val pkg = keys.next()
                val obj = json.optJSONObject(pkg) ?: continue
                result[pkg] = AppLockConfig(
                    packageName = pkg,
                    enabled = obj.optBoolean("enabled", false),
                    customPinHash = obj.optString("customPinHash", "").ifEmpty { null },
                    customPinLength = obj.optInt("customPinLength", 0),
                    theme = obj.optString("theme", THEME_DEFAULT_DARK)
                )
            }
        } catch (_: Exception) {
            return emptyMap()
        }
        return result
    }

    fun getAppConfig(packageName: String): AppLockConfig? = getAllLockedConfigs()[packageName]

    fun setAppConfig(
        packageName: String,
        enabled: Boolean,
        customPin: String?,
        clearCustomPin: Boolean,
        theme: String
    ) {
        val raw = prefs.getString(KEY_LOCKED_APPS, null)
        val root = if (raw.isNullOrEmpty()) JSONObject() else JSONObject(raw)
        val existing = root.optJSONObject(packageName)

        val nextObj = JSONObject()
        nextObj.put("enabled", enabled)
        nextObj.put("theme", theme.ifEmpty { THEME_DEFAULT_DARK })

        when {
            clearCustomPin -> {
                nextObj.put("customPinHash", "")
                nextObj.put("customPinLength", 0)
            }
            !customPin.isNullOrEmpty() -> {
                nextObj.put("customPinHash", hashPin(customPin))
                nextObj.put("customPinLength", customPin.length)
            }
            existing != null -> {
                nextObj.put("customPinHash", existing.optString("customPinHash", ""))
                nextObj.put("customPinLength", existing.optInt("customPinLength", 0))
            }
            else -> {
                nextObj.put("customPinHash", "")
                nextObj.put("customPinLength", 0)
            }
        }

        root.put(packageName, nextObj)
        prefs.edit().putString(KEY_LOCKED_APPS, root.toString()).apply()
    }

    fun removeAppConfig(packageName: String) {
        val raw = prefs.getString(KEY_LOCKED_APPS, null) ?: return
        val root = JSONObject(raw)
        root.remove(packageName)
        prefs.edit().putString(KEY_LOCKED_APPS, root.toString()).apply()
    }

    fun getEffectiveConfig(packageName: String): AppLockConfig? {
        if (!isMasterEnabled() || !hasMasterPin()) return null
        val explicit = getAppConfig(packageName)
        if (explicit != null && explicit.enabled) {
            return explicit
        }
        if (isProtectSettingsEnabled() && PROTECTED_SYSTEM_PACKAGES.contains(packageName)) {
            return AppLockConfig(
                packageName = packageName,
                enabled = true,
                customPinHash = explicit?.customPinHash,
                customPinLength = explicit?.customPinLength ?: 0,
                theme = explicit?.theme ?: THEME_DEFAULT_DARK
            )
        }
        return null
    }

    fun getExpectedPinLength(packageName: String): Int {
        val config = getEffectiveConfig(packageName)
        return if (config != null && !config.customPinHash.isNullOrEmpty() && config.customPinLength > 0) {
            config.customPinLength
        } else {
            getMasterPinLength()
        }
    }

    fun verifyPinForPackage(packageName: String, pin: String): Boolean {
        val config = getEffectiveConfig(packageName)
        if (config != null && !config.customPinHash.isNullOrEmpty()) {
            return verifyHash(pin, config.customPinHash)
        }
        return verifyMasterPin(pin)
    }

    private fun hashPin(pin: String): String {
        val salt = ByteArray(16)
        SecureRandom().nextBytes(salt)
        val saltHex = salt.joinToString("") { "%02x".format(it) }
        val digestHex = sha256("$saltHex:$pin")
        return "$saltHex:$digestHex"
    }

    private fun verifyHash(pin: String, stored: String): Boolean {
        val parts = stored.split(":")
        if (parts.size != 2) return false
        val saltHex = parts[0]
        val expectedHex = parts[1]
        val actualHex = sha256("$saltHex:$pin")
        return MessageDigest.isEqual(actualHex.toByteArray(), expectedHex.toByteArray())
    }

    private fun sha256(input: String): String {
        val digest = MessageDigest.getInstance("SHA-256").digest(input.toByteArray(Charsets.UTF_8))
        return digest.joinToString("") { "%02x".format(it) }
    }

    companion object {
        private const val PREFS_NAME = "app_lock_prefs"
        private const val KEY_MASTER_PIN_HASH = "master_pin_hash"
        private const val KEY_MASTER_PIN_LENGTH = "master_pin_length"
        private const val KEY_MASTER_ENABLED = "master_enabled"
        private const val KEY_PROTECT_SETTINGS = "protect_settings"
        private const val KEY_LOCKED_APPS = "locked_apps"

        const val THEME_DEFAULT_DARK = "default_dark"
        const val THEME_MINIMAL_LIGHT = "minimal_light"
        const val THEME_STEALTH_BLUR = "stealth_blur"
        const val THEME_FAKE_CRASH = "fake_crash"

        val PROTECTED_SYSTEM_PACKAGES = setOf(
            "com.android.settings",
            "com.android.packageinstaller",
            "com.google.android.packageinstaller",
            "com.android.vending"
        )
    }
}
