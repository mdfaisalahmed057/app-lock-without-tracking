package com.applock

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.provider.Settings

class AppLockMonitorService : Service() {

    private lateinit var storage: AppLockStorage
    private lateinit var overlayManager: LockOverlayManager
    private lateinit var usageStatsManager: UsageStatsManager
    private val handler = Handler(Looper.getMainLooper())

    private var isScreenOn = true
    private var lastForegroundPackage: String? = null

    private val screenReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            when (intent?.action) {
                Intent.ACTION_SCREEN_OFF -> {
                    isScreenOn = false
                    handler.removeCallbacks(pollRunnable)
                    lastForegroundPackage = null
                    AppLockSession.clear()
                    overlayManager.dismiss()
                }
                Intent.ACTION_SCREEN_ON, Intent.ACTION_USER_PRESENT -> {
                    isScreenOn = true
                    scheduleNextPoll(0L)
                }
            }
        }
    }

    private val pollRunnable = object : Runnable {
        override fun run() {
            if (!isScreenOn) return
            checkForegroundApp()
            scheduleNextPoll(POLL_INTERVAL_MS)
        }
    }

    override fun onCreate() {
        super.onCreate()
        storage = AppLockStorage(this)
        overlayManager = LockOverlayManager(this, storage, useAccessibilityOverlay = false)
        usageStatsManager = getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager

        val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
        isScreenOn = pm.isInteractive

        val filter = IntentFilter().apply {
            addAction(Intent.ACTION_SCREEN_OFF)
            addAction(Intent.ACTION_SCREEN_ON)
            addAction(Intent.ACTION_USER_PRESENT)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            registerReceiver(screenReceiver, filter, RECEIVER_NOT_EXPORTED)
        } else {
            @Suppress("UnspecifiedRegisterReceiverFlag")
            registerReceiver(screenReceiver, filter)
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        startAsForeground()
        if (isScreenOn) {
            scheduleNextPoll(0L)
        }
        return START_STICKY
    }

    override fun onDestroy() {
        super.onDestroy()
        handler.removeCallbacks(pollRunnable)
        try {
            unregisterReceiver(screenReceiver)
        } catch (_: Exception) {
        }
        if (::overlayManager.isInitialized) {
            overlayManager.dismiss()
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun startAsForeground() {
        val channelId = CHANNEL_ID
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val channel = NotificationChannel(
                channelId,
                "Lock Kar Be Protection",
                NotificationManager.IMPORTANCE_MIN
            ).apply {
                setShowBadge(false)
            }
            nm.createNotificationChannel(channel)
        }

        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Notification.Builder(this, channelId)
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(this)
        }

        val notification = builder
            .setContentTitle("Lock Kar Be is active")
            .setContentText("Protecting your selected apps locally")
            .setSmallIcon(R.mipmap.ic_launcher)
            .setOngoing(true)
            .build()

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
            )
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }
    }

    private fun scheduleNextPoll(delayMs: Long) {
        handler.removeCallbacks(pollRunnable)
        handler.postDelayed(pollRunnable, delayMs)
    }

    private fun checkForegroundApp() {
        if (!storage.isMasterEnabled() || !storage.hasMasterPin()) {
            overlayManager.dismiss()
            return
        }
        if (!Settings.canDrawOverlays(this)) return

        val pkg = queryLatestForegroundPackage() ?: return
        if (pkg == packageName || pkg == "com.android.systemui" || isCurrentInputMethod(pkg)) {
            return
        }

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
            AppLockSession.clear()
            overlayManager.dismiss()
        }
    }

    private fun queryLatestForegroundPackage(): String? {
        val now = System.currentTimeMillis()
        val events = usageStatsManager.queryEvents(now - EVENT_WINDOW_MS, now)
        val event = UsageEvents.Event()
        var latestPkg: String? = null
        var latestTime = 0L

        if (events != null) {
            while (events.hasNextEvent()) {
                events.getNextEvent(event)
                val isResumed = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    event.eventType == UsageEvents.Event.ACTIVITY_RESUMED
                } else {
                    @Suppress("DEPRECATION")
                    event.eventType == UsageEvents.Event.MOVE_TO_FOREGROUND
                }
                if (isResumed && event.timeStamp >= latestTime) {
                    latestTime = event.timeStamp
                    latestPkg = event.packageName
                }
            }
        }

        if (latestPkg == null && lastForegroundPackage == null) {
            val stats = usageStatsManager.queryUsageStats(
                UsageStatsManager.INTERVAL_DAILY,
                now - 10_000L,
                now
            )
            latestPkg = stats?.maxByOrNull { it.lastTimeUsed }?.packageName
        }

        if (latestPkg != null) {
            lastForegroundPackage = latestPkg
        }
        return lastForegroundPackage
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

    companion object {
        private const val CHANNEL_ID = "lockkar_monitor_channel"
        private const val NOTIFICATION_ID = 1001
        private const val POLL_INTERVAL_MS = 250L
        private const val EVENT_WINDOW_MS = 2000L

        fun start(context: Context) {
            val intent = Intent(context, AppLockMonitorService::class.java)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent)
            } else {
                context.startService(intent)
            }
        }

        fun stop(context: Context) {
            context.stopService(Intent(context, AppLockMonitorService::class.java))
        }
    }
}
