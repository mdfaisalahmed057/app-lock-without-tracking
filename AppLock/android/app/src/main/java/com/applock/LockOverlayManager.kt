package com.applock

import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.FrameLayout
import android.widget.GridLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView

class LockOverlayManager(
    private val context: Context,
    private val storage: AppLockStorage,
    private val useAccessibilityOverlay: Boolean
) {
    private val mainHandler = Handler(Looper.getMainLooper())
    private val windowManager = context.getSystemService(Context.WINDOW_SERVICE) as WindowManager

    private var overlayView: View? = null
    private var currentPackage: String? = null

    fun show(packageName: String, config: AppLockConfig) {
        mainHandler.post {
            if (overlayView != null && currentPackage == packageName) {
                return@post
            }
            dismissImmediate()
            currentPackage = packageName

            val root = buildOverlayView(packageName, config)
            val windowType = resolveWindowType()

            val params = WindowManager.LayoutParams(
                WindowManager.LayoutParams.MATCH_PARENT,
                WindowManager.LayoutParams.MATCH_PARENT,
                windowType,
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
                    WindowManager.LayoutParams.FLAG_ALT_FOCUSABLE_IM,
                PixelFormat.TRANSLUCENT
            ).apply {
                gravity = Gravity.CENTER
            }

            try {
                windowManager.addView(root, params)
                overlayView = root
                root.requestFocus()
            } catch (e: Exception) {
                android.util.Log.e("fuckOFF", "Failed to add lock overlay", e)
                overlayView = null
                currentPackage = null
            }
        }
    }

    fun dismiss() {
        mainHandler.post {
            dismissImmediate()
        }
    }

    private fun dismissImmediate() {
        val view = overlayView ?: return
        try {
            windowManager.removeViewImmediate(view)
        } catch (_: Exception) {
            try {
                windowManager.removeView(view)
            } catch (_: Exception) {
            }
        }
        overlayView = null
        currentPackage = null
    }

    private fun resolveWindowType(): Int {
        if (useAccessibilityOverlay) {
            return WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY
        }
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && Settings.canDrawOverlays(context)) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY
        }
    }

    private fun goHomeAndDismiss() {
        val homeIntent = Intent(Intent.ACTION_MAIN).apply {
            addCategory(Intent.CATEGORY_HOME)
            flags = Intent.FLAG_ACTIVITY_NEW_TASK
        }
        context.startActivity(homeIntent)
        dismissImmediate()
    }

    private fun buildOverlayView(packageName: String, config: AppLockConfig): View {
        val root = FrameLayout(context).apply {
            isFocusableInTouchMode = true
            setOnKeyListener { _, keyCode, event ->
                if (keyCode == KeyEvent.KEYCODE_BACK && event.action == KeyEvent.ACTION_UP) {
                    goHomeAndDismiss()
                    true
                } else {
                    false
                }
            }
        }

        val appLabel = resolveAppLabel(packageName)

        if (config.theme == AppLockStorage.THEME_FAKE_CRASH) {
            val crashView = buildFakeCrashView(appLabel) {
                root.removeAllViews()
                root.addView(buildPinPadView(packageName, appLabel, AppLockStorage.THEME_DEFAULT_DARK))
            }
            root.addView(crashView)
        } else {
            root.addView(buildPinPadView(packageName, appLabel, config.theme))
        }

        return root
    }

    private fun buildFakeCrashView(appLabel: String, onRevealPin: () -> Unit): View {
        val backdrop = FrameLayout(context).apply {
            setBackgroundColor(Color.parseColor("#B3000000"))
        }

        val card = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(24), dp(22), dp(24), dp(18))
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#1E293B"))
                cornerRadius = dp(16).toFloat()
            }
        }

        val title = TextView(context).apply {
            text = "$appLabel keeps stopping"
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 18f)
            typeface = Typeface.DEFAULT_BOLD
            setOnLongClickListener {
                onRevealPin()
                true
            }
        }

        val subtitle = TextView(context).apply {
            text = "Close the app and try again. (Long-press title to unlock)"
            setTextColor(Color.parseColor("#94A3B8"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            setPadding(0, dp(10), 0, dp(18))
        }

        val closeBtn = Button(context).apply {
            text = "Close app"
            isAllCaps = false
            setTextColor(Color.WHITE)
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#334155"))
                cornerRadius = dp(10).toFloat()
            }
            setOnClickListener { goHomeAndDismiss() }
            setOnLongClickListener {
                onRevealPin()
                true
            }
        }

        card.addView(title)
        card.addView(subtitle)
        card.addView(closeBtn)

        val cardParams = FrameLayout.LayoutParams(
            dp(310),
            FrameLayout.LayoutParams.WRAP_CONTENT,
            Gravity.CENTER
        )
        backdrop.addView(card, cardParams)
        return backdrop
    }

    private fun buildPinPadView(packageName: String, appLabel: String, theme: String): View {
        val isLight = theme == AppLockStorage.THEME_MINIMAL_LIGHT
        val isStealth = theme == AppLockStorage.THEME_STEALTH_BLUR

        val bgColor = when {
            isLight -> Color.parseColor("#FFFFFF")
            isStealth -> Color.parseColor("#EB000000")
            else -> Color.parseColor("#000000")
        }
        val textPrimary = if (isLight) Color.parseColor("#000000") else Color.WHITE
        val textSecondary = if (isLight) Color.parseColor("#52525B") else Color.parseColor("#71717A")
        val keyBg = if (isLight) Color.parseColor("#F4F4F5") else Color.parseColor("#141414")
        val accentColor = if (isLight) Color.parseColor("#000000") else Color.WHITE

        val container = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setBackgroundColor(bgColor)
            setPadding(dp(24), dp(32), dp(24), dp(32))
        }

        // App icon
        val iconView = ImageView(context).apply {
            try {
                setImageDrawable(context.packageManager.getApplicationIcon(packageName))
            } catch (_: Exception) {
            }
        }
        container.addView(iconView, LinearLayout.LayoutParams(dp(56), dp(56)).apply {
            bottomMargin = dp(12)
        })

        // App title
        val titleView = TextView(context).apply {
            text = appLabel
            setTextColor(textPrimary)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 20f)
            typeface = Typeface.DEFAULT_BOLD
            gravity = Gravity.CENTER
        }
        container.addView(titleView)

        val subtitleView = TextView(context).apply {
            text = "Enter PIN to unlock"
            setTextColor(textSecondary)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            gravity = Gravity.CENTER
            setPadding(0, dp(4), 0, dp(20))
        }
        container.addView(subtitleView)

        val expectedLength = storage.getExpectedPinLength(packageName).coerceAtLeast(4)
        val enteredPin = StringBuilder()

        val dotsRow = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
        }
        val dots = (0 until expectedLength).map {
            View(context).apply {
                background = GradientDrawable().apply {
                    shape = GradientDrawable.OVAL
                    setColor(Color.TRANSPARENT)
                    setStroke(dp(2), textSecondary)
                }
            }.also { dot ->
                dotsRow.addView(dot, LinearLayout.LayoutParams(dp(14), dp(14)).apply {
                    setMargins(dp(8), 0, dp(8), 0)
                })
            }
        }
        container.addView(dotsRow, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply {
            bottomMargin = dp(12)
        })

        val errorView = TextView(context).apply {
            text = ""
            setTextColor(Color.parseColor("#EF4444"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            gravity = Gravity.CENTER
            setPadding(0, 0, 0, dp(16))
        }
        container.addView(errorView)

        fun refreshDots() {
            dots.forEachIndexed { index, dot ->
                val filled = index < enteredPin.length
                dot.background = GradientDrawable().apply {
                    shape = GradientDrawable.OVAL
                    setColor(if (filled) accentColor else Color.TRANSPARENT)
                    setStroke(dp(2), if (filled) accentColor else textSecondary)
                }
            }
        }

        fun attemptUnlock() {
            val pin = enteredPin.toString()
            if (storage.verifyPinForPackage(packageName, pin)) {
                AppLockSession.unlockedPackage = packageName
                dismissImmediate()
            } else {
                enteredPin.clear()
                refreshDots()
                errorView.text = "Incorrect PIN. Try again."
            }
        }

        // Numeric Keypad Grid
        val grid = GridLayout(context).apply {
            columnCount = 3
            rowCount = 4
        }

        val keys = listOf("1", "2", "3", "4", "5", "6", "7", "8", "9", "Home", "0", "⌫")
        keys.forEach { label ->
            val btn = Button(context).apply {
                text = label
                isAllCaps = false
                setTextColor(if (label == "Home") textSecondary else textPrimary)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, if (label == "Home") 13f else 20f)
                background = GradientDrawable().apply {
                    shape = GradientDrawable.OVAL
                    setColor(if (label == "Home") Color.TRANSPARENT else keyBg)
                }
                setOnClickListener {
                    errorView.text = ""
                    when (label) {
                        "Home" -> goHomeAndDismiss()
                        "⌫" -> {
                            if (enteredPin.isNotEmpty()) {
                                enteredPin.deleteCharAt(enteredPin.length - 1)
                                refreshDots()
                            }
                        }
                        else -> {
                            if (enteredPin.length < expectedLength) {
                                enteredPin.append(label)
                                refreshDots()
                                if (enteredPin.length == expectedLength) {
                                    attemptUnlock()
                                }
                            }
                        }
                    }
                }
            }
            val lp = GridLayout.LayoutParams().apply {
                width = dp(72)
                height = dp(72)
                setMargins(dp(10), dp(8), dp(10), dp(8))
            }
            grid.addView(btn, lp)
        }

        container.addView(
            grid,
            LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                gravity = Gravity.CENTER_HORIZONTAL
            }
        )
        return container
    }

    private fun resolveAppLabel(packageName: String): String {
        return try {
            val info = context.packageManager.getApplicationInfo(packageName, 0)
            context.packageManager.getApplicationLabel(info).toString()
        } catch (_: Exception) {
            packageName
        }
    }

    private fun dp(value: Int): Int {
        return TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value.toFloat(),
            context.resources.displayMetrics
        ).toInt()
    }
}
