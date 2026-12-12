package com.applock

import android.accessibilityservice.AccessibilityService
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Build
import android.provider.Settings
import android.view.accessibility.AccessibilityEvent

class AppLockAccessibilityService : AccessibilityService() {

    private lateinit var storage: AppLockStorage
    private lateinit var overlayManager: LockOverlayManager

    private val screenOffReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            if (intent?.action == Intent.ACTION_SCREEN_OFF) {
                AppLockSession.clear()
                if (::overlayManager.isInitialized) {
                    overlayManager.dismiss()
                }
            }
        }
    }

    override fun onServiceConnected() {
        super.onServiceConnected()
        storage = AppLockStorage(this)
        overlayManager = LockOverlayManager(this, storage, useAccessibilityOverlay = true)

        val filter = IntentFilter(Intent.ACTION_SCREEN_OFF)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            registerReceiver(screenOffReceiver, filter, RECEIVER_NOT_EXPORTED)
        } else {
            @Suppress("UnspecifiedRegisterReceiverFlag")
            registerReceiver(screenOffReceiver, filter)
        }
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event == null || event.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return
        if (!::storage.isInitialized || !::overlayManager.isInitialized) return

        val pkg = event.packageName?.toString() ?: return
        if (pkg == packageName || pkg == "com.android.systemui") return
        if (isCurrentInputMethod(pkg)) return

        if (pkg == AppLockSession.unlockedPackage) {
            return
        }

        if (AppLockSession.isUninstallAllowed() &&
            (pkg == "com.android.packageinstaller" || pkg == "com.google.android.packageinstaller")
        ) {
            return
        }

        val config = storage.getEffectiveConfig(pkg)
        if (config != null) {
            overlayManager.show(pkg, config)
        } else {
            // Re-lock previous app once the user navigates to another app or launcher.
            AppLockSession.clear()
            overlayManager.dismiss()
        }
    }

    override fun onInterrupt() {
        if (::overlayManager.isInitialized) {
            overlayManager.dismiss()
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        try {
            unregisterReceiver(screenOffReceiver)
        } catch (_: Exception) {
        }
        if (::overlayManager.isInitialized) {
            overlayManager.dismiss()
        }
    }

    private fun isCurrentInputMethod(pkg: String): Boolean {
        return try {
            val imeId = Settings.Secure.getString(
                contentResolver,
                Settings.Secure.DEFAULT_INPUT_METHOD
            ) ?: return false
            imeId.startsWith("$pkg/")
        } catch (_: Exception) {
            false
        }
    }
}
