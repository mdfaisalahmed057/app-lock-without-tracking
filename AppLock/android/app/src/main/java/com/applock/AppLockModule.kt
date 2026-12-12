package com.applock

import android.app.AppOpsManager
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.drawable.Drawable
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.os.Process
import android.provider.Settings
import android.util.Base64
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.io.ByteArrayOutputStream

class AppLockModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    private val storage by lazy { AppLockStorage(reactContext) }

    override fun getName(): String = "AppLockModule"

    @ReactMethod
    fun hasMasterPin(promise: Promise) {
        promise.resolve(storage.hasMasterPin())
    }

    @ReactMethod
    fun setMasterPin(pin: String, promise: Promise) {
        if (pin.length < 4 || pin.length > 6) {
            promise.reject("INVALID_PIN", "PIN must be 4 to 6 digits.")
            return
        }
        storage.setMasterPin(pin)
        syncMonitorService()
        promise.resolve(true)
    }

    @ReactMethod
    fun verifyMasterPin(pin: String, promise: Promise) {
        promise.resolve(storage.verifyMasterPin(pin))
    }

    @ReactMethod
    fun getSettings(promise: Promise) {
        val map = Arguments.createMap().apply {
            putBoolean("masterEnabled", storage.isMasterEnabled())
            putBoolean("protectSettings", storage.isProtectSettingsEnabled())
            putInt("masterPinLength", storage.getMasterPinLength())
        }
        promise.resolve(map)
    }

    @ReactMethod
    fun setMasterEnabled(enabled: Boolean, promise: Promise) {
        storage.setMasterEnabled(enabled)
        syncMonitorService()
        promise.resolve(true)
    }

    @ReactMethod
    fun setProtectSettings(enabled: Boolean, promise: Promise) {
        storage.setProtectSettingsEnabled(enabled)
        promise.resolve(true)
    }

    @ReactMethod
    fun setAppLockConfig(
        packageName: String,
        enabled: Boolean,
        customPin: String?,
        clearCustomPin: Boolean,
        theme: String,
        promise: Promise
    ) {
        if (!customPin.isNullOrEmpty() && (customPin.length < 4 || customPin.length > 6)) {
            promise.reject("INVALID_PIN", "Custom PIN must be 4 to 6 digits.")
            return
        }
        storage.setAppConfig(packageName, enabled, customPin, clearCustomPin, theme)
        syncMonitorService()
        promise.resolve(true)
    }

    @ReactMethod
    fun getInstalledApps(promise: Promise) {
        try {
            val pm = reactContext.packageManager
            val mainIntent = Intent(Intent.ACTION_MAIN, null).apply {
                addCategory(Intent.CATEGORY_LAUNCHER)
            }
            val resolveInfos = pm.queryIntentActivities(mainIntent, 0)
            val configs = storage.getAllLockedConfigs()
            val seen = HashSet<String>()
            val items = mutableListOf<InstalledAppEntry>()

            for (ri in resolveInfos) {
                val pkg = ri.activityInfo?.packageName ?: continue
                if (pkg == reactContext.packageName || !seen.add(pkg)) continue

                val label = ri.loadLabel(pm)?.toString() ?: pkg
                val iconBase64 = drawableToBase64(ri.loadIcon(pm))
                val cfg = configs[pkg]

                items.add(
                    InstalledAppEntry(
                        packageName = pkg,
                        appName = label,
                        iconBase64 = iconBase64,
                        locked = cfg?.enabled ?: false,
                        hasCustomPin = !cfg?.customPinHash.isNullOrEmpty(),
                        theme = cfg?.theme ?: AppLockStorage.THEME_DEFAULT_DARK
                    )
                )
            }

            items.sortBy { it.appName.lowercase() }

            val result = Arguments.createArray()
            for (item in items) {
                val map = Arguments.createMap().apply {
                    putString("packageName", item.packageName)
                    putString("appName", item.appName)
                    putString("icon", item.iconBase64)
                    putBoolean("locked", item.locked)
                    putBoolean("hasCustomPin", item.hasCustomPin)
                    putString("theme", item.theme)
                }
                result.pushMap(map)
            }
            promise.resolve(result)
        } catch (e: Exception) {
            promise.reject("APP_LIST_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun getPermissionStatus(promise: Promise) {
        val usageGranted = isUsageAccessGranted()
        val overlayGranted = Settings.canDrawOverlays(reactContext)
        syncMonitorService()
        val map = Arguments.createMap().apply {
            putBoolean("usageAccessGranted", usageGranted)
            putBoolean("overlayEnabled", overlayGranted)
            putBoolean("batteryOptimizationIgnored", isBatteryOptimizationIgnored())
        }
        promise.resolve(map)
    }

    @ReactMethod
    fun openUsageAccessSettings() {
        val intent = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK
        }
        reactContext.startActivity(intent)
    }

    @ReactMethod
    fun openOverlaySettings() {
        val intent = Intent(
            Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
            Uri.parse("package:${reactContext.packageName}")
        ).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK
        }
        reactContext.startActivity(intent)
    }

    @ReactMethod
    fun requestIgnoreBatteryOptimizations() {
        val intent = Intent(
            Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
            Uri.parse("package:${reactContext.packageName}")
        ).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK
        }
        reactContext.startActivity(intent)
    }

    @ReactMethod
    fun resetAll(promise: Promise) {
        storage.clearAll()
        AppLockMonitorService.stop(reactContext)
        promise.resolve(true)
    }

    @ReactMethod
    fun requestUninstall(promise: Promise) {
        try {
            AppLockSession.allowUninstallUntil = System.currentTimeMillis() + 30_000L
            val intent = Intent(
                Intent.ACTION_DELETE,
                Uri.parse("package:${reactContext.packageName}")
            ).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK
            }
            reactContext.startActivity(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("UNINSTALL_ERROR", e.message, e)
        }
    }

    private fun syncMonitorService() {
        val shouldRun = storage.isMasterEnabled() &&
            storage.hasMasterPin() &&
            isUsageAccessGranted() &&
            Settings.canDrawOverlays(reactContext)
        if (shouldRun) {
            AppLockMonitorService.start(reactContext)
        } else {
            AppLockMonitorService.stop(reactContext)
        }
    }

    private fun isUsageAccessGranted(): Boolean {
        val appOps = reactContext.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
        val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            appOps.unsafeCheckOpNoThrow(
                AppOpsManager.OPSTR_GET_USAGE_STATS,
                Process.myUid(),
                reactContext.packageName
            )
        } else {
            @Suppress("DEPRECATION")
            appOps.checkOpNoThrow(
                AppOpsManager.OPSTR_GET_USAGE_STATS,
                Process.myUid(),
                reactContext.packageName
            )
        }
        return mode == AppOpsManager.MODE_ALLOWED
    }

    private fun isBatteryOptimizationIgnored(): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return true
        val pm = reactContext.getSystemService(Context.POWER_SERVICE) as PowerManager
        return pm.isIgnoringBatteryOptimizations(reactContext.packageName)
    }

    private fun drawableToBase64(drawable: Drawable): String {
        val size = 64
        val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        drawable.setBounds(0, 0, size, size)
        drawable.draw(canvas)
        val output = ByteArrayOutputStream()
        bitmap.compress(Bitmap.CompressFormat.PNG, 90, output)
        return Base64.encodeToString(output.toByteArray(), Base64.NO_WRAP)
    }

    private data class InstalledAppEntry(
        val packageName: String,
        val appName: String,
        val iconBase64: String,
        val locked: Boolean,
        val hasCustomPin: Boolean,
        val theme: String
    )
}
